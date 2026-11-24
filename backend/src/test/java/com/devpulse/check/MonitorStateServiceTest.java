package com.devpulse.check;

import com.devpulse.auth.model.User;
import com.devpulse.check.engine.CheckOutcome;
import com.devpulse.check.engine.MonitorStateService;
import com.devpulse.check.model.CheckStatus;
import com.devpulse.check.model.ErrorType;
import com.devpulse.monitor.model.Monitor;
import com.devpulse.monitor.model.MonitorStatus;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.context.ApplicationEventPublisher;

import java.time.Instant;
import java.util.UUID;

import static org.junit.jupiter.api.Assertions.*;

@ExtendWith(MockitoExtension.class)
class MonitorStateServiceTest {

    @Mock
    private ApplicationEventPublisher eventPublisher;

    private MonitorStateService stateService;
    private Monitor monitor;

    @BeforeEach
    void setUp() {
        stateService = new MonitorStateService(eventPublisher);

        User owner = new User();
        owner.setId(UUID.randomUUID());

        monitor = new Monitor(owner, "Test Monitor", "https://api.example.com");
        monitor.setId(UUID.randomUUID());
        monitor.setFailureThreshold(3);
        monitor.setIntervalSeconds(60);
        monitor.setStatus(MonitorStatus.UNKNOWN);
        monitor.setConsecutiveFailures(0);
    }

    @Test
    void shouldTransitionToDownOnlyAfterReachingFailureThreshold() {
        Instant now = Instant.now();

        // 1st failure: consecutive=1, status remains UNKNOWN
        CheckOutcome failure1 = new CheckOutcome(
                monitor.getId(), now, CheckStatus.DOWN, 500, 200, ErrorType.UNEXPECTED_STATUS, "HTTP 500", 0
        );
        boolean changed1 = stateService.applyOutcome(monitor, failure1);
        assertFalse(changed1);
        assertEquals(1, monitor.getConsecutiveFailures());
        assertEquals(MonitorStatus.UNKNOWN, monitor.getStatus());

        // 2nd failure: consecutive=2, status remains UNKNOWN
        CheckOutcome failure2 = new CheckOutcome(
                monitor.getId(), now.plusSeconds(60), CheckStatus.DOWN, 500, 200, ErrorType.UNEXPECTED_STATUS, "HTTP 500", 0
        );
        boolean changed2 = stateService.applyOutcome(monitor, failure2);
        assertFalse(changed2);
        assertEquals(2, monitor.getConsecutiveFailures());
        assertEquals(MonitorStatus.UNKNOWN, monitor.getStatus());

        // 3rd failure: consecutive=3, reaches threshold (3) -> transitions to DOWN!
        CheckOutcome failure3 = new CheckOutcome(
                monitor.getId(), now.plusSeconds(120), CheckStatus.DOWN, 500, 200, ErrorType.UNEXPECTED_STATUS, "HTTP 500", 0
        );
        boolean changed3 = stateService.applyOutcome(monitor, failure3);
        assertTrue(changed3);
        assertEquals(3, monitor.getConsecutiveFailures());
        assertEquals(MonitorStatus.DOWN, monitor.getStatus());
        assertEquals(now.plusSeconds(120), monitor.getStatusChangedAt());
    }

    @Test
    void shouldRecoverImmediatelyToUpOnSingleSuccess() {
        monitor.setStatus(MonitorStatus.DOWN);
        monitor.setConsecutiveFailures(5);

        Instant now = Instant.now();
        CheckOutcome success = new CheckOutcome(
                monitor.getId(), now, CheckStatus.UP, 200, 150, null, null, 0
        );

        boolean changed = stateService.applyOutcome(monitor, success);
        assertTrue(changed);
        assertEquals(MonitorStatus.UP, monitor.getStatus());
        assertEquals(0, monitor.getConsecutiveFailures());
        assertEquals(now, monitor.getStatusChangedAt());
        assertEquals(200, monitor.getLastHttpStatus());
        assertEquals(150, monitor.getLastLatencyMs());
    }

    @Test
    void shouldTransitionToDegradedWhenLatencyIsHigh() {
        monitor.setStatus(MonitorStatus.UP);
        monitor.setConsecutiveFailures(0);

        Instant now = Instant.now();
        CheckOutcome degraded = new CheckOutcome(
                monitor.getId(), now, CheckStatus.DEGRADED, 200, 3500, null, null, 0
        );

        boolean changed = stateService.applyOutcome(monitor, degraded);
        assertTrue(changed);
        assertEquals(MonitorStatus.DEGRADED, monitor.getStatus());
        assertEquals(0, monitor.getConsecutiveFailures());
        assertEquals(now, monitor.getStatusChangedAt());
    }

    @Test
    void shouldScheduleNextCheckTime() {
        Instant now = Instant.now();
        monitor.setIntervalSeconds(120);

        CheckOutcome outcome = new CheckOutcome(
                monitor.getId(), now, CheckStatus.UP, 200, 100, null, null, 0
        );

        stateService.applyOutcome(monitor, outcome);
        assertEquals(now.plusSeconds(120), monitor.getNextCheckAt());
    }
}
