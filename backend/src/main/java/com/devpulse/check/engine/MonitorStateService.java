package com.devpulse.check.engine;

import com.devpulse.check.model.CheckStatus;
import com.devpulse.monitor.model.Monitor;
import com.devpulse.monitor.model.MonitorStatus;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.context.ApplicationEventPublisher;
import org.springframework.stereotype.Service;

import java.time.Instant;

@Service
public class MonitorStateService {

    private static final Logger log = LoggerFactory.getLogger(MonitorStateService.class);
    private final ApplicationEventPublisher eventPublisher;

    public MonitorStateService(ApplicationEventPublisher eventPublisher) {
        this.eventPublisher = eventPublisher;
    }

    /**
     * Updates monitor state based on the outcome of a check according to the state machine.
     * Returns true if monitor status changed.
     */
    public boolean applyOutcome(Monitor monitor, CheckOutcome outcome) {
        Instant checkedAt = outcome.checkedAt();
        CheckStatus checkStatus = outcome.status();

        boolean statusChanged = false;
        MonitorStatus previousStatus = monitor.getStatus();

        if (checkStatus == CheckStatus.DOWN) {
            monitor.setConsecutiveFailures(monitor.getConsecutiveFailures() + 1);
            if (monitor.getConsecutiveFailures() >= monitor.getFailureThreshold() && monitor.getStatus() != MonitorStatus.DOWN) {
                monitor.setStatus(MonitorStatus.DOWN);
                monitor.setStatusChangedAt(checkedAt);
                statusChanged = true;
                log.info("Monitor '{}' ({}) transitioned from {} to DOWN ({} consecutive failures)",
                        monitor.getName(), monitor.getId(), previousStatus, monitor.getConsecutiveFailures());
            }
        } else {
            // CheckStatus is UP or DEGRADED
            monitor.setConsecutiveFailures(0);
            MonitorStatus targetStatus = (checkStatus == CheckStatus.DEGRADED)
                    ? MonitorStatus.DEGRADED : MonitorStatus.UP;

            if (monitor.getStatus() != targetStatus) {
                monitor.setStatus(targetStatus);
                monitor.setStatusChangedAt(checkedAt);
                statusChanged = true;
                log.info("Monitor '{}' ({}) transitioned from {} to {}",
                        monitor.getName(), monitor.getId(), previousStatus, targetStatus);
            }
        }

        // Always update telemetry fields
        monitor.setLastCheckedAt(checkedAt);
        monitor.setLastLatencyMs(outcome.latencyMs());
        monitor.setLastHttpStatus(outcome.httpStatus());
        monitor.setLastErrorType(outcome.errorType() != null ? outcome.errorType().name() : null);

        // Schedule next check time
        monitor.setNextCheckAt(checkedAt.plusSeconds(monitor.getIntervalSeconds()));

        return statusChanged;
    }
}
