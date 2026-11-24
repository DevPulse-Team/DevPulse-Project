package com.devpulse.realtime.publisher;

import com.devpulse.check.engine.CheckBatchPersistedEvent;
import com.devpulse.check.engine.CheckOutcome;
import com.devpulse.check.engine.MonitorStatusChange;
import com.devpulse.monitor.model.Monitor;
import com.devpulse.monitor.repository.MonitorRepository;
import com.devpulse.realtime.model.MetricUpdatedPayload;
import com.devpulse.realtime.model.MonitorStatusChangedPayload;
import com.devpulse.realtime.model.RealtimeEvent;
import com.devpulse.realtime.model.RealtimeEventType;
import org.springframework.context.event.EventListener;
import org.springframework.stereotype.Component;

import java.util.Map;
import java.util.UUID;
import java.util.stream.Collectors;

@Component
public class RealtimeEventListener {

    private final RealtimePublisher realtimePublisher;
    private final MonitorRepository monitorRepository;

    public RealtimeEventListener(RealtimePublisher realtimePublisher, MonitorRepository monitorRepository) {
        this.realtimePublisher = realtimePublisher;
        this.monitorRepository = monitorRepository;
    }

    @EventListener
    public void onCheckBatchPersisted(CheckBatchPersistedEvent event) {
        if (event.outcomes() != null && !event.outcomes().isEmpty()) {
            var monitorIds = event.outcomes().stream().map(CheckOutcome::monitorId).collect(Collectors.toSet());
            Map<UUID, Monitor> monitors = monitorRepository.findAllById(monitorIds).stream()
                    .collect(Collectors.toMap(Monitor::getId, m -> m));

            for (CheckOutcome outcome : event.outcomes()) {
                Monitor monitor = monitors.get(outcome.monitorId());
                if (monitor == null || monitor.getDeletedAt() != null) {
                    continue;
                }

                UUID ownerId = monitor.getOwner().getId();

                // Emit METRIC_UPDATED event
                MetricUpdatedPayload metricPayload = new MetricUpdatedPayload(
                        monitor.getId(),
                        outcome.checkedAt(),
                        outcome.status(),
                        outcome.latencyMs(),
                        outcome.httpStatus(),
                        outcome.errorType()
                );
                realtimePublisher.publishMonitorEvent(
                        ownerId,
                        RealtimeEvent.of(RealtimeEventType.METRIC_UPDATED, metricPayload)
                );
            }
        }

        if (event.statusChanges() != null && !event.statusChanges().isEmpty()) {
            for (MonitorStatusChange change : event.statusChanges()) {
                MonitorStatusChangedPayload statusPayload = new MonitorStatusChangedPayload(
                        change.monitorId(),
                        change.name(),
                        change.previousStatus(),
                        change.currentStatus(),
                        change.latencyMs(),
                        change.httpStatus(),
                        change.changedAt()
                );
                realtimePublisher.publishMonitorEvent(
                        change.ownerId(),
                        RealtimeEvent.of(RealtimeEventType.MONITOR_STATUS_CHANGED, statusPayload)
                );
            }
        }
    }
}
