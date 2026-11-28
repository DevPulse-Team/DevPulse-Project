package com.devpulse.security;

import com.devpulse.alert.repository.AlertRepository;
import com.devpulse.alert.repository.AlertRuleRepository;
import com.devpulse.alert.service.AlertService;
import com.devpulse.auth.model.User;
import com.devpulse.auth.model.UserRole;
import com.devpulse.auth.repository.UserRepository;
import com.devpulse.auth.security.UserPrincipal;
import com.devpulse.common.exception.ResourceNotFoundException;
import com.devpulse.incident.repository.IncidentEventRepository;
import com.devpulse.incident.repository.IncidentRecommendationRepository;
import com.devpulse.incident.repository.IncidentRepository;
import com.devpulse.incident.service.IncidentService;
import com.devpulse.monitor.model.Monitor;
import com.devpulse.monitor.repository.MonitorRepository;
import com.devpulse.monitor.service.MonitorService;
import com.devpulse.monitor.validation.UrlValidator;
import com.devpulse.realtime.publisher.RealtimePublisher;
import com.devpulse.settings.repository.UserSettingsRepository;
import com.devpulse.settings.service.SettingsService;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;

import java.util.Optional;
import java.util.UUID;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyBoolean;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

/**
 * Cross-tenant authorization matrix (B-17): a user never reads or modifies another user's resources (404, never 403),
 * and ADMIN read access never extends to modifying another user's monitor, alert or incident.
 */
@ExtendWith(MockitoExtension.class)
class AuthorizationMatrixTest {

    @Mock private MonitorRepository monitorRepository;
    @Mock private AlertRepository alertRepository;
    @Mock private AlertRuleRepository alertRuleRepository;
    @Mock private IncidentRepository incidentRepository;
    @Mock private IncidentEventRepository incidentEventRepository;
    @Mock private IncidentRecommendationRepository incidentRecommendationRepository;
    @Mock private UserRepository userRepository;
    @Mock private UserSettingsRepository userSettingsRepository;
    @Mock private SettingsService settingsService;
    @Mock private UrlValidator urlValidator;
    @Mock private RealtimePublisher realtimePublisher;
    @Mock private com.devpulse.check.service.CheckHistoryService checkHistoryService;

    private MonitorService monitorService;
    private AlertService alertService;
    private IncidentService incidentService;

    private User userA;
    private User userB;
    private User admin;
    private UserPrincipal principalA;
    private UserPrincipal principalAdmin;

    @BeforeEach
    void setUp() {
        monitorService = new MonitorService(monitorRepository, userRepository, userSettingsRepository,
                settingsService, urlValidator, alertRuleRepository, checkHistoryService, 50);
        alertService = new AlertService(alertRepository, alertRuleRepository, monitorRepository, userRepository, realtimePublisher);
        incidentService = new IncidentService(incidentRepository, incidentEventRepository, incidentRecommendationRepository,
                alertRepository, userRepository, realtimePublisher);

        userA = user("user.a@devpulse.test", UserRole.USER);
        userB = user("user.b@devpulse.test", UserRole.USER);
        admin = user("admin@devpulse.test", UserRole.ADMIN);
        principalA = new UserPrincipal(userA);
        principalAdmin = new UserPrincipal(admin);
    }

    private static User user(String email, UserRole role) {
        User user = new User(email, email, "hash", role);
        user.setId(UUID.randomUUID());
        user.setEnabled(true);
        return user;
    }

    private Monitor monitorOwnedBy(User owner) {
        Monitor monitor = new Monitor(owner, "B monitor", "https://example.com");
        monitor.setId(UUID.randomUUID());
        return monitor;
    }

    @Test
    void userCannotReadAnotherUsersMonitor() {
        UUID foreignMonitorId = UUID.randomUUID();
        when(userRepository.findById(userA.getId())).thenReturn(Optional.of(userA));
        when(monitorRepository.findByIdAndOwnerAndDeletedAtIsNull(foreignMonitorId, userA)).thenReturn(Optional.empty());

        assertThatThrownBy(() -> monitorService.getMonitor(foreignMonitorId, principalA))
                .isInstanceOf(ResourceNotFoundException.class);
    }

    @Test
    void userCannotDeleteAnotherUsersMonitor() {
        UUID foreignMonitorId = UUID.randomUUID();
        when(userRepository.findById(userA.getId())).thenReturn(Optional.of(userA));
        when(monitorRepository.findByIdAndOwnerAndDeletedAtIsNull(foreignMonitorId, userA)).thenReturn(Optional.empty());

        assertThatThrownBy(() -> monitorService.deleteMonitor(foreignMonitorId, principalA))
                .isInstanceOf(ResourceNotFoundException.class);
        verify(monitorRepository, never()).save(any());
    }

    @Test
    void adminCanReadAnotherUsersMonitor() {
        Monitor monitor = monitorOwnedBy(userB);
        when(monitorRepository.findByIdAndDeletedAtIsNull(monitor.getId())).thenReturn(Optional.of(monitor));

        var result = monitorService.getMonitor(monitor.getId(), principalAdmin);

        assertThat(result.name()).isEqualTo("B monitor");
        assertThat(result.ownerId()).isEqualTo(userB.getId());
    }

    @Test
    void adminCannotPauseAnotherUsersMonitor() {
        Monitor monitor = monitorOwnedBy(userB);
        when(userRepository.findById(admin.getId())).thenReturn(Optional.of(admin));
        when(monitorRepository.findByIdAndOwnerAndDeletedAtIsNull(monitor.getId(), admin)).thenReturn(Optional.empty());

        assertThatThrownBy(() -> monitorService.pauseMonitor(monitor.getId(), principalAdmin))
                .isInstanceOf(ResourceNotFoundException.class);
        verify(monitorRepository, never()).save(any());
    }

    @Test
    void userCannotReadAnotherUsersAlert() {
        UUID alertId = UUID.randomUUID();
        when(alertRepository.findByIdAndOwner(alertId, userA.getId(), false)).thenReturn(Optional.empty());

        assertThatThrownBy(() -> alertService.getAlert(alertId, principalA))
                .isInstanceOf(ResourceNotFoundException.class);
    }

    @Test
    void adminCannotAcknowledgeOrResolveAnotherUsersAlert() {
        UUID alertId = UUID.randomUUID();
        when(alertRepository.findByIdAndOwner(eq(alertId), eq(admin.getId()), anyBoolean())).thenReturn(Optional.empty());

        assertThatThrownBy(() -> alertService.acknowledgeAlert(alertId, principalAdmin))
                .isInstanceOf(ResourceNotFoundException.class);
        assertThatThrownBy(() -> alertService.resolveAlert(alertId, principalAdmin))
                .isInstanceOf(ResourceNotFoundException.class);
        verify(alertRepository, never()).findByIdAndOwner(alertId, admin.getId(), true);
    }

    @Test
    void adminCannotUpdateAnotherUsersAlertRule() {
        Monitor monitor = monitorOwnedBy(userB);
        when(monitorRepository.findByIdAndDeletedAtIsNull(monitor.getId())).thenReturn(Optional.of(monitor));

        assertThatThrownBy(() -> alertService.updateAlertRule(monitor.getId(), UUID.randomUUID(), null, principalAdmin))
                .isInstanceOf(ResourceNotFoundException.class);
        verify(alertRuleRepository, never()).save(any());
    }

    @Test
    void userCannotReadAnotherUsersIncident() {
        UUID incidentId = UUID.randomUUID();
        when(incidentRepository.findByIdAndOwner(incidentId, userA.getId(), false)).thenReturn(Optional.empty());

        assertThatThrownBy(() -> incidentService.getIncident(incidentId, principalA))
                .isInstanceOf(ResourceNotFoundException.class);
    }

    @Test
    void adminCannotAcknowledgeOrResolveAnotherUsersIncident() {
        UUID incidentId = UUID.randomUUID();
        when(incidentRepository.findByIdAndOwner(eq(incidentId), eq(admin.getId()), anyBoolean())).thenReturn(Optional.empty());

        assertThatThrownBy(() -> incidentService.acknowledgeIncident(incidentId, principalAdmin))
                .isInstanceOf(ResourceNotFoundException.class);
        assertThatThrownBy(() -> incidentService.resolveIncident(incidentId, principalAdmin))
                .isInstanceOf(ResourceNotFoundException.class);
        verify(incidentRepository, never()).findByIdAndOwner(incidentId, admin.getId(), true);
    }
}
