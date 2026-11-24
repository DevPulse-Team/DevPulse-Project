package com.devpulse.check.scheduler;

import com.devpulse.check.engine.CheckOutcome;
import com.devpulse.check.engine.CheckResultQueue;
import com.devpulse.check.engine.HttpCheckExecutor;
import com.devpulse.monitor.model.Monitor;
import com.devpulse.monitor.repository.MonitorRepository;
import io.micrometer.core.instrument.MeterRegistry;
import io.micrometer.core.instrument.Timer;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.data.domain.PageRequest;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Component;

import java.time.Instant;
import java.util.List;
import java.util.Set;
import java.util.UUID;
import java.util.concurrent.*;

@Component
public class CheckScheduler {

    private static final Logger log = LoggerFactory.getLogger(CheckScheduler.class);

    private final MonitorRepository monitorRepository;
    private final HttpCheckExecutor checkExecutor;
    private final CheckResultQueue resultQueue;
    private final Timer checkDurationTimer;

    private final boolean monitoringEnabled;
    private final int maxConcurrentChecks;
    private final ExecutorService checkExecutorPool;
    private final Set<UUID> inFlightMonitors = ConcurrentHashMap.newKeySet();

    public CheckScheduler(
            MonitorRepository monitorRepository,
            HttpCheckExecutor checkExecutor,
            CheckResultQueue resultQueue,
            MeterRegistry meterRegistry,
            @Value("${devpulse.monitoring.enabled:true}") boolean monitoringEnabled,
            @Value("${devpulse.monitoring.max-concurrent-checks:20}") int maxConcurrentChecks
    ) {
        this.monitorRepository = monitorRepository;
        this.checkExecutor = checkExecutor;
        this.resultQueue = resultQueue;
        this.monitoringEnabled = monitoringEnabled;
        this.maxConcurrentChecks = maxConcurrentChecks;
        this.checkDurationTimer = meterRegistry.timer("devpulse.check.duration");

        ThreadFactory threadFactory = new ThreadFactory() {
            private int counter = 0;
            @Override
            public Thread newThread(Runnable r) {
                Thread t = new Thread(r, "check-worker-" + (++counter));
                t.setDaemon(true);
                return t;
            }
        };

        this.checkExecutorPool = new ThreadPoolExecutor(
                5,
                maxConcurrentChecks,
                60L,
                TimeUnit.SECONDS,
                new LinkedBlockingQueue<>(100),
                threadFactory,
                new ThreadPoolExecutor.DiscardPolicy()
        );
    }

    @Scheduled(fixedDelayString = "${devpulse.monitoring.tick-interval:PT5S}")
    public void scheduleChecks() {
        if (!monitoringEnabled) {
            return;
        }

        try {
            Instant now = Instant.now();
            List<Monitor> dueMonitors = monitorRepository.findDueForCheck(now, PageRequest.of(0, maxConcurrentChecks));

            for (Monitor monitor : dueMonitors) {
                UUID id = monitor.getId();
                if (inFlightMonitors.add(id)) {
                    checkExecutorPool.submit(() -> {
                        try {
                            checkDurationTimer.record(() -> {
                                CheckOutcome outcome = checkExecutor.execute(monitor);
                                resultQueue.offer(outcome);
                            });
                        } catch (Exception e) {
                            log.error("Error executing check for monitor {}", id, e);
                        } finally {
                            inFlightMonitors.remove(id);
                        }
                    });
                }
            }
        } catch (Exception e) {
            log.error("Error in check scheduler tick", e);
        }
    }
}
