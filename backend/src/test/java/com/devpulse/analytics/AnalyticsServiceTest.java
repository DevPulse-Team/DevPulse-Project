package com.devpulse.analytics;

import com.devpulse.analytics.dto.AnalyticsSummaryDto;
import com.devpulse.analytics.service.AnalyticsService;
import com.devpulse.auth.model.User;
import com.devpulse.auth.model.UserRole;
import com.devpulse.auth.repository.UserRepository;
import com.devpulse.auth.security.UserPrincipal;
import com.devpulse.incident.service.IncidentService;
import com.devpulse.check.model.CheckResult;
import com.devpulse.check.model.CheckStatus;
import com.devpulse.check.repository.CheckResultRepository;
import com.devpulse.monitor.model.Monitor;
import com.devpulse.monitor.model.MonitorStatus;
import com.devpulse.monitor.repository.MonitorRepository;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.data.domain.PageImpl;
import org.springframework.data.domain.Pageable;

import java.math.BigDecimal;
import java.time.Instant;
import java.util.List;
import java.util.Optional;
import java.util.UUID;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.when;

@ExtendWith(MockitoExtension.class)
class AnalyticsServiceTest {

    @Mock
    private MonitorRepository monitorRepository;

    @Mock
    private CheckResultRepository checkResultRepository;

    @Mock
    private UserRepository userRepository;

    @Mock
    private IncidentService incidentService;

    private AnalyticsService analyticsService;

    private User user;
    private UserPrincipal userPrincipal;
    private Monitor monitor1;
    private Monitor monitor2;

    @BeforeEach
    void setUp() {
        analyticsService = new AnalyticsService(
                monitorRepository,
                checkResultRepository,
                userRepository,
                incidentService
        );

        user = new User();
        user.setId(UUID.randomUUID());
        user.setEmail("analyst@devpulse.io");
        user.setRole(UserRole.USER);

        userPrincipal = new UserPrincipal(user);

        monitor1 = new Monitor(user, "API Gateway", "https://api.example.com");
        monitor1.setId(UUID.randomUUID());
        monitor1.setStatus(MonitorStatus.UP);

        monitor2 = new Monitor(user, "Auth Service", "https://auth.example.com");
        monitor2.setId(UUID.randomUUID());
        monitor2.setStatus(MonitorStatus.DOWN);
    }

    @Test
    void shouldReturnZeroCountersWhenNoMonitorsExist() {
        when(userRepository.findById(user.getId())).thenReturn(Optional.of(user));
        when(monitorRepository.findAllByOwner(eq(user), any(), any(), any(Pageable.class)))
                .thenReturn(new PageImpl<>(List.of()));

        AnalyticsSummaryDto summary = analyticsService.getSummary("24h", null, null, userPrincipal);

        assertNotNull(summary);
        assertEquals(0, summary.totalMonitors());
        assertEquals(0, summary.up());
        assertEquals(0, summary.down());
        assertNull(summary.globalUptimePct(), "no data must not be reported as 100% uptime");
        assertEquals(0, summary.checksCount());
    }

    @Test
    void shouldCalculateGlobalUptimeAndPercentilesFromChecks() {
        when(userRepository.findById(user.getId())).thenReturn(Optional.of(user));
        when(monitorRepository.findAllByOwner(eq(user), any(), any(), any(Pageable.class)))
                .thenReturn(new PageImpl<>(List.of(monitor1, monitor2)));
        when(incidentService.countActiveForMonitors(List.of(monitor1.getId(), monitor2.getId()))).thenReturn(1L);

        Instant now = Instant.now();
        CheckResult c1 = new CheckResult(monitor1, now.minusSeconds(100), CheckStatus.UP, 200, 100, null, null, 0);
        CheckResult c2 = new CheckResult(monitor1, now.minusSeconds(50), CheckStatus.UP, 200, 200, null, null, 0);
        CheckResult c3 = new CheckResult(monitor2, now.minusSeconds(20), CheckStatus.DOWN, 500, null, null, "500", 0);

        when(checkResultRepository.findRecentChecks(eq(monitor1.getId()), any(Instant.class)))
                .thenReturn(List.of(c1, c2));
        when(checkResultRepository.findRecentChecks(eq(monitor2.getId()), any(Instant.class)))
                .thenReturn(List.of(c3));

        AnalyticsSummaryDto summary = analyticsService.getSummary("24h", null, null, userPrincipal);

        assertNotNull(summary);
        assertEquals(2, summary.totalMonitors());
        assertEquals(1, summary.up());
        assertEquals(1, summary.down());
        assertEquals(3, summary.checksCount());
        assertEquals(1, summary.activeIncidents());
        // 2 successful out of 3 checks -> 66.67%
        assertEquals(new BigDecimal("66.67"), summary.globalUptimePct());
        // 1 failed out of 3 checks -> 33.33%
        assertEquals(new BigDecimal("33.33"), summary.errorRatePct());
        assertNotNull(summary.avgLatencyMs());
    }
}
