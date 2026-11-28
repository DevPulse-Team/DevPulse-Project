package com.devpulse.realtime.publisher;

import com.devpulse.realtime.model.RealtimeEvent;
import io.micrometer.core.instrument.Counter;
import io.micrometer.core.instrument.MeterRegistry;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.messaging.simp.SimpMessagingTemplate;
import org.springframework.stereotype.Component;
import org.springframework.transaction.support.TransactionSynchronization;
import org.springframework.transaction.support.TransactionSynchronizationManager;

import java.util.UUID;

@Component
public class RealtimePublisher {

    private static final Logger log = LoggerFactory.getLogger(RealtimePublisher.class);

    private final SimpMessagingTemplate messagingTemplate;
    private final Counter publishFailedCounter;

    public RealtimePublisher(SimpMessagingTemplate messagingTemplate, MeterRegistry meterRegistry) {
        this.messagingTemplate = messagingTemplate;
        this.publishFailedCounter = meterRegistry.counter("devpulse.realtime.publish.failed");
    }

    /**
     * Sends immediately. For callers that already run after the commit (e.g. listeners of
     * {@code CheckBatchPersistedEvent}, fired from an afterCommit callback): registering another
     * synchronization there would never run, because Spring has already snapshotted the list.
     */
    public void sendMonitorEventNow(UUID userId, RealtimeEvent<?> event) {
        doSend(userId, "/queue/monitors", event);
    }

    public void publishAlertEvent(UUID userId, RealtimeEvent<?> event) {
        publishToUser(userId, "/queue/alerts", event);
    }

    public void publishIncidentEvent(UUID userId, RealtimeEvent<?> event) {
        publishToUser(userId, "/queue/incidents", event);
    }

    public void publishNotificationEvent(UUID userId, RealtimeEvent<?> event) {
        publishToUser(userId, "/queue/notifications", event);
    }

    private void publishToUser(UUID userId, String destination, RealtimeEvent<?> event) {
        if (TransactionSynchronizationManager.isActualTransactionActive()) {
            TransactionSynchronizationManager.registerSynchronization(new TransactionSynchronization() {
                @Override
                public void afterCommit() {
                    doSend(userId, destination, event);
                }
            });
        } else {
            doSend(userId, destination, event);
        }
    }

    private void doSend(UUID userId, String destination, RealtimeEvent<?> event) {
        try {
            messagingTemplate.convertAndSendToUser(userId.toString(), destination, event);
            log.debug("Published {} event to user {} on {}", event.type(), userId, destination);
        } catch (Exception e) {
            log.error("Failed to publish {} event to user {} on {}: {}", event.type(), userId, destination, e.getMessage());
            publishFailedCounter.increment();
        }
    }
}
