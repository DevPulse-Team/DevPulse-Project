package com.devpulse.check.engine;

import io.micrometer.core.instrument.Counter;
import io.micrometer.core.instrument.MeterRegistry;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Component;

import java.util.concurrent.LinkedBlockingQueue;
import java.util.concurrent.TimeUnit;

@Component
public class CheckResultQueue {

    private static final Logger log = LoggerFactory.getLogger(CheckResultQueue.class);

    private final LinkedBlockingQueue<CheckOutcome> queue;
    private final Counter overflowCounter;

    public CheckResultQueue(
            MeterRegistry meterRegistry,
            @Value("${devpulse.monitoring.result-queue-capacity:10000}") int capacity
    ) {
        this.queue = new LinkedBlockingQueue<>(capacity);
        this.overflowCounter = meterRegistry.counter("devpulse.queue.overflow");
    }

    /**
     * Enqueues a check outcome with a 2-second offer timeout.
     * Returns true if queued, false if queue was full.
     */
    public boolean offer(CheckOutcome outcome) {
        try {
            boolean success = queue.offer(outcome, 2, TimeUnit.SECONDS);
            if (!success) {
                overflowCounter.increment();
                log.error("CheckResultQueue overflow: queue is at maximum capacity");
            }
            return success;
        } catch (InterruptedException e) {
            Thread.currentThread().interrupt();
            overflowCounter.increment();
            return false;
        }
    }

    public CheckOutcome poll(long timeout, TimeUnit unit) throws InterruptedException {
        return queue.poll(timeout, unit);
    }

    public int drainTo(java.util.Collection<? super CheckOutcome> c, int maxElements) {
        return queue.drainTo(c, maxElements);
    }

    public int size() {
        return queue.size();
    }

    public boolean isEmpty() {
        return queue.isEmpty();
    }
}
