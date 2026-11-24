package com.devpulse.security;

import com.devpulse.alert.model.Alert;
import com.devpulse.alert.model.AlertRule;
import com.devpulse.alert.model.AlertRuleType;
import com.devpulse.alert.model.AlertStatus;
import com.devpulse.alert.model.Severity;
import com.devpulse.alert.repository.AlertRepository;
import com.devpulse.alert.repository.AlertRuleRepository;
import com.devpulse.alert.service.AlertService;
import com.devpulse.auth.model.User;
import com.devpulse.auth.model.UserRole;
import com.devpulse.auth.repository.UserRepository;
import com.devpulse.auth.security.UserPrincipal;
import com.devpulse.common.exception.ResourceNotFoundException;
import com.devpulse.incident.model.Incident;
import com.devpulse.incident.model.IncidentCause;
import com.devpulse.incident.model.IncidentStatus;
import com.devpulse.incident.repository.IncidentEventRepository;
import com.devpulse.incident.repository.IncidentRecommendationRepository;
import com.devpulse.incident.repository.IncidentRepository;
import com.devpulse.incident.service.IncidentService;
import com.devpulse.monitor.dto.CreateMonitorRequest;
import com.devpulse.monitor.model.HttpMethod;
import com.devpulse.monitor.model.Monitor;
import com.devpulse.monitor.repository.MonitorRepository;
import com.devpulse.monitor.service.MonitorService;
import com.devpulse.monitor.service.UrlValidator;
import com.devpulse.realtime.publisher.RealtimePublisher;
import com.devpulse.settings.repository.SystemSettingsRepository;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;

import java.math.BigDecimal;
import java.time.Instant;
import java.util.Optional;
import java.util.UUID;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.*;

@ExtendWith(MockitoExtension.class)
class AuthorizationMatrixTest {

    @Mock
    private MonitorRepository monitorRepository;

    @Mock
    private AlertRepository alertRepository;

    @Mock
    private AlertRuleRepository alertRuleRepository;

    @Mock
    private IncidentRepository incidentRepository;

    @Mock
    private IncidentEventRepository incidentEventRepository;

    @Mock
    private IncidentRecommendationRepository incidentRecommendationRepository;

    @Mock
    private UserRepository userRepository;

    @Mock
    private SystemSettingsRepository systemSettingsRepository;

    @Mock
    private UrlValidator urlValidator;

    @Mock
    private RealtimePublisher realtimePublisher;

    private MonitorService monitorService;
    private AlertService alertService;
    private IncidentService incidentService;

    private User userA;
    private UserPrincipal principalA;

    private User userB;
    private UserPrincipal principalB;

    private User admin;
    private UserPrincipal principalAdmin;

    @BeforeEach
    void setUp() {
        monitorService = new MonitorService(monitorRepository, systemSettingsRepository, urlValidator, userRepository, alertRuleRepository);
        alertService = new AlertService(alertRepository, alertRuleRepository, monitorRepository, userRepository, realtimePublisher);
        incidentService = new IncidentService(incidentRepository, incidentEventRepository, incidentRecommendationRepository, alertRepository, userRepository, realtimePublisher);

        userA = new User();
        userA.setId(UUID.randomUUID());
        userA.setEmail("user.a@devpulse.io");
        userA.setDisplayName("User A");
        userA.setRole(UserRole.USER);
        userA.setEnabled(true);
        principalA = new UserPrincipal(userA.getId(), userA.getEmail(), userA.getRole(), 1L, true);

        userB = new User();
        userB.setId(UUID.randomUUID());
        userB.setEmail("user.b@devpulse.io");
        userB.setDisplayName("User B");
        userB.setRole(UserRole.USER);
        userB.setEnabled(true);
        principalB = new UserPrincipal(userB.getId(), userB.getEmail(), userB.getRole(), 1L, true);

        admin = new User();
        admin.setId(UUID.randomUUID());
        admin.setEmail("admin@devpulse.io");
        admin.setDisplayName("Admin");
        admin.setRole(UserRole.ADMIN);
        admin.setEnabled(true);
        principalAdmin = new UserPrincipal(admin.getId(), admin.getEmail(), admin.getRole(), 1L, true);
    }

    @Test
    void crossTenant_userCannotAccessOtherUsersMonitor_returns404() {
        UUID targetMonitorId = UUID.randomUUID();
        when(monitorRepository.findByIdAndOwner(eq(targetMonitorId), eq(userA.getId()), eq(false)))
                .thenReturn(Optional.empty());

        assertThrows(ResourceNotFoundException.class, () ->
                monitorService.getMonitor(targetMonitorId, principalA)
        );
    }

    @Test
    void crossTenant_userCannotAccessOtherUsersAlert_returns404() {
        UUID alertId = UUID.randomUUID();
        when(alertRepository.findByIdAndOwner(eq(alertId), eq(userA.getId()), eq(false)))
                .thenReturn(Optional.empty());

        assertThrows(ResourceNotFoundException.class, () ->
                alertService.getAlert(alertId, principalA)
        );
    }

    @Test
    void crossTenant_userCannotAccessOtherUsersIncident_returns404() {
        UUID incidentId = UUID.randomUUID();
        when(incidentRepository.findByIdAndOwner(eq(incidentId), eq(userA.getId()), eq(false)))
                .thenReturn(Optional.empty());

        assertThrows(ResourceNotFoundException.class, () ->
                incidentService.getIncident(incidentId, principalA)
        );
    }

    @Test
    void adminUser_canReadOtherUsersMonitor_whenAllowed() {
        UUID monitorId = UUID.randomUUID();
        Monitor monitor = new Monitor();
        monitor.setId(monitorId);
        monitor.setName("User B Monitor");
        monitor.setOwner(userB);

        when(monitorRepository.findByIdAndOwner(eq(monitorId), eq(admin.getId()), eq(true)))
                .thenReturn(Optional.of(monitor));

        var result = monitorService.getMonitor(monitorId, principalAdmin);
        assertNotNull(result);
        assertEquals("User B Monitor", result.name());
    }
}
