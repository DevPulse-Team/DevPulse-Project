package com.devpulse.check.engine;

import com.devpulse.check.model.CheckResult;
import com.devpulse.check.repository.CheckResultRepository;
import com.devpulse.monitor.model.Monitor;
import com.devpulse.monitor.repository.MonitorRepository;
import io.micrometer.core.instrument.Counter;
import io.micrometer.core.instrument.MeterRegistry;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.context.ApplicationEventPublisher;
import org.springframework.context.SmartLifecycle;
import org.springframework.stereotype.Component;
import org.springframework.transaction.PlatformTransactionManager;
import org.springframework.transaction.support.TransactionSynchronization;
import org.springframework.transaction.support.TransactionSynchronizationManager;
import org.springframework.transaction.support.TransactionTemplate;

import java.time.Duration;
import java.util.*;
import java.util.concurrent.TimeUnit;
import java.util.stream.Collectors;

@Component
public class CheckResultBatchWriter implements SmartLifecycle {

    private static final Logger log = LoggerFactory.getLogger(CheckResultBatchWriter.class);

    private final CheckResultQueue queue;
    private final CheckResultRepository checkResultRepository;
    private final MonitorRepository monitorRepository;
    private final MonitorStateService monitorStateService;
    private final ApplicationEventPublisher eventPublisher;
    private final TransactionTemplate transactionTemplate;
    private final Counter executedCounter;
    private final Counter failedCounter;

    private final int batchSize;
    private final long flushIntervalMs;

    private volatile boolean running = false;
    private Thread consumerThread;

    public CheckResultBatchWriter(
            CheckResultQueue queue,
            CheckResultRepository checkResultRepository,
            MonitorRepository monitorRepository,
            MonitorStateService monitorStateService,
            ApplicationEventPublisher eventPublisher,
            PlatformTransactionManager transactionManager,
            MeterRegistry meterRegistry,
            @Value("${devpulse.monitoring.batch-size:100}") int batchSize,
            @Value("${devpulse.monitoring.flush-interval:PT1S}") Duration flushInterval
    ) {
        this.queue = queue;
        this.checkResultRepository = checkResultRepository;
        this.monitorRepository = monitorRepository;
        this.monitorStateService = monitorStateService;
        this.eventPublisher = eventPublisher;
        this.transactionTemplate = new TransactionTemplate(transactionManager);
        this.executedCounter = meterRegistry.counter("devpulse.checks.executed");
        this.failedCounter = meterRegistry.counter("devpulse.checks.failed");
        this.batchSize = batchSize;
        this.flushIntervalMs = flushInterval.toMillis();
    }

    @Override
    public void start() {
        running = true;
        consumerThread = new Thread(this::consumerLoop, "CheckResultBatchWriter");
        consumerThread.setDaemon(true);
        consumerThread.start();
        log.info("CheckResultBatchWriter consumer loop started");
    }

    @Override
    public void stop() {
        running = false;
        if (consumerThread != null) {
            consumerThread.interrupt();
            try {
                consumerThread.join(5000);
            } catch (InterruptedException ignored) {
                Thread.currentThread().interrupt();
            }
        }
        // Drain any remaining outcomes
        flushRemaining();
        log.info("CheckResultBatchWriter stopped");
    }

    @Override
    public boolean isRunning() {
        return running;
    }

    private void consumerLoop() {
        List<CheckOutcome> batch = new ArrayList<>(batchSize);
        long lastFlushTime = System.currentTimeMillis();

        while (running || !queue.isEmpty()) {
            try {
                CheckOutcome item = queue.poll(100, TimeUnit.MILLISECONDS);
                if (item != null) {
                    batch.add(item);
                    queue.drainTo(batch, batchSize - batch.size());
                }

                long now = System.currentTimeMillis();
                boolean sizeTrigger = batch.size() >= batchSize;
                boolean timeTrigger = !batch.isEmpty() && (now - lastFlushTime >= flushIntervalMs);

                if (sizeTrigger || timeTrigger) {
                    processBatch(new ArrayList<>(batch));
                    batch.clear();
                    lastFlushTime = now;
                }
            } catch (InterruptedException e) {
                if (!running) {
                    break;
                }
            } catch (Exception e) {
                log.error("Unexpected error in check batch writer loop", e);
            }
        }

        if (!batch.isEmpty()) {
            processBatch(batch);
        }
    }

    private void flushRemaining() {
        List<CheckOutcome> remaining = new ArrayList<>();
        queue.drainTo(remaining, 10000);
        if (!remaining.isEmpty()) {
            processBatch(remaining);
        }
    }

    public void processBatch(List<CheckOutcome> outcomes) {
        if (outcomes.isEmpty()) return;

        try {
            transactionTemplate.executeWithoutResult(status -> {
                // Group outcomes by monitorId
                Map<UUID, List<CheckOutcome>> byMonitor = outcomes.stream()
                        .collect(Collectors.groupingBy(CheckOutcome::monitorId));

                List<Monitor> monitors = monitorRepository.findAllById(byMonitor.keySet());
                Map<UUID, Monitor> monitorMap = monitors.stream()
                        .collect(Collectors.toMap(Monitor::getId, m -> m));

                List<CheckResult> checkResultsToInsert = new ArrayList<>(outcomes.size());
                List<MonitorStatusChange> statusChanges = new ArrayList<>();

                for (CheckOutcome outcome : outcomes) {
                    Monitor monitor = monitorMap.get(outcome.monitorId());
                    if (monitor == null || monitor.getDeletedAt() != null) {
                        continue;
                    }

                    // Build check_results record
                    CheckResult result = new CheckResult(
                            monitor,
                            outcome.checkedAt(),
                            outcome.status(),
                            outcome.httpStatus(),
                            outcome.latencyMs(),
                            outcome.errorType(),
                            outcome.errorMessage(),
                            outcome.redirectCount()
                    );
                    checkResultsToInsert.add(result);

                    // Update state machine
                    var prevStatus = monitor.getStatus();
                    boolean changed = monitorStateService.applyOutcome(monitor, outcome);
                    if (changed) {
                        statusChanges.add(new MonitorStatusChange(
                                monitor.getId(),
                                monitor.getOwner().getId(),
                                monitor.getName(),
                                prevStatus,
                                monitor.getStatus(),
                                outcome.latencyMs(),
                                outcome.httpStatus(),
                                outcome.checkedAt()
                        ));
                    }

                    executedCounter.increment();
                    if (outcome.status() == com.devpulse.check.model.CheckStatus.DOWN) {
                        failedCounter.increment();
                    }
                }

                // Batch insert check results
                checkResultRepository.saveAll(checkResultsToInsert);

                // Update monitors
                monitorRepository.saveAll(monitors);

                // Register post-commit event for alerting and real-time distribution
                if (TransactionSynchronizationManager.isSynchronizationActive()) {
                    TransactionSynchronizationManager.registerSynchronization(new TransactionSynchronization() {
                        @Override
                        public void afterCommit() {
                            eventPublisher.publishEvent(new CheckBatchPersistedEvent(outcomes, statusChanges));
                        }
                    });
                } else {
                    eventPublisher.publishEvent(new CheckBatchPersistedEvent(outcomes, statusChanges));
                }
            });
        } catch (Exception e) {
            log.error("Failed to commit check batch of {} records", outcomes.size(), e);
        }
    }
}
