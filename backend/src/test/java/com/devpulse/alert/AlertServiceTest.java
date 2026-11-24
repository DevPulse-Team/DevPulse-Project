package com.devpulse.alert;

import com.devpulse.alert.dto.AlertDto;
import com.devpulse.alert.dto.AlertRuleDto;
import com.devpulse.alert.dto.UpdateAlertRuleRequest;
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
import com.devpulse.common.exception.BusinessRuleException;
import com.devpulse.common.exception.ResourceNotFoundException;
import com.devpulse.monitor.model.Monitor;
import com.devpulse.monitor.repository.MonitorRepository;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.data.domain.PageImpl;
import org.springframework.data.domain.PageRequest;

import java.math.BigDecimal;
import java.time.Instant;
import java.util.List;
import java.util.Optional;
import java.util.UUID;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.*;

@ExtendWith(MockitoExtension.class)
class AlertServiceTest {

    @Mock
    private AlertRepository alertRepository;

    @Mock
    private AlertRuleRepository alertRuleRepository;

    @Mock
    private MonitorRepository monitorRepository;

    @Mock
    private UserRepository userRepository;

    @Mock
    private com.devpulse.realtime.publisher.RealtimePublisher realtimePublisher;

    private AlertService alertService;

    private User owner;
    private UserPrincipal ownerPrincipal;
    private Monitor monitor;
    private Alert alert;
    private AlertRule rule;

    @BeforeEach
    void setUp() {
        alertService = new AlertService(alertRepository, alertRuleRepository, monitorRepository, userRepository, realtimePublisher);

        owner = new User();
        owner.setId(UUID.randomUUID());
        owner.setEmail("user@devpulse.io");
        owner.setDisplayName("User One");
        owner.setRole(UserRole.USER);

        ownerPrincipal = new UserPrincipal(owner.getId(), owner.getEmail(), owner.getRole(), 1L, true);

        monitor = new Monitor();
        monitor.setId(UUID.randomUUID());
        monitor.setName("API Monitor");
        monitor.setOwner(owner);

        rule = new AlertRule(monitor, AlertRuleType.CONSECUTIVE_FAILURES, null, null, null, Severity.CRITICAL, 900);
        rule.setId(UUID.randomUUID());

        alert = new Alert(monitor, rule, AlertRuleType.CONSECUTIVE_FAILURES, Severity.CRITICAL,
                "Failures on API", "3 consecutive failures", BigDecimal.valueOf(3), BigDecimal.valueOf(3), Instant.now());
        alert.setId(UUID.randomUUID());
    }

    @Test
    void listAlerts_returnsPage() {
        when(alertRepository.findFiltered(eq(false), eq(owner.getId()), isNull(), isNull(), isNull(), isNull(), isNull(), any()))
                .thenReturn(new PageImpl<>(List.of(alert)));

        var result = alertService.listAlerts(null, null, null, null, null, PageRequest.of(0, 20), ownerPrincipal, null);

        assertNotNull(result);
        assertEquals(1, result.items().size());
        assertEquals(alert.getTitle(), result.items().get(0).title());
    }

    @Test
    void getAlert_ownerCanAccess() {
        when(alertRepository.findByIdAndOwner(alert.getId(), owner.getId(), false))
                .thenReturn(Optional.of(alert));

        AlertDto dto = alertService.getAlert(alert.getId(), ownerPrincipal);

        assertNotNull(dto);
        assertEquals(alert.getId(), dto.id());
    }

    @Test
    void getAlert_notFound_throws404() {
        when(alertRepository.findByIdAndOwner(any(), any(), anyBoolean()))
                .thenReturn(Optional.empty());

        assertThrows(ResourceNotFoundException.class, () ->
                alertService.getAlert(UUID.randomUUID(), ownerPrincipal));
    }

    @Test
    void acknowledgeAlert_openToAcknowledged() {
        when(alertRepository.findByIdAndOwner(alert.getId(), owner.getId(), false))
                .thenReturn(Optional.of(alert));
        when(userRepository.getReferenceById(owner.getId())).thenReturn(owner);
        when(alertRepository.save(any(Alert.class))).thenAnswer(inv -> inv.getArgument(0));

        AlertDto result = alertService.acknowledgeAlert(alert.getId(), ownerPrincipal);

        assertEquals(AlertStatus.ACKNOWLEDGED, result.status());
        assertNotNull(result.acknowledgedAt());
    }

    @Test
    void acknowledgeAlert_alreadyAcknowledged_throwsException() {
        alert.setStatus(AlertStatus.ACKNOWLEDGED);
        when(alertRepository.findByIdAndOwner(alert.getId(), owner.getId(), false))
                .thenReturn(Optional.of(alert));

        assertThrows(BusinessRuleException.class, () ->
                alertService.acknowledgeAlert(alert.getId(), ownerPrincipal));
    }

    @Test
    void resolveAlert_openToResolved() {
        when(alertRepository.findByIdAndOwner(alert.getId(), owner.getId(), false))
                .thenReturn(Optional.of(alert));
        when(userRepository.getReferenceById(owner.getId())).thenReturn(owner);
        when(alertRepository.save(any(Alert.class))).thenAnswer(inv -> inv.getArgument(0));

        AlertDto result = alertService.resolveAlert(alert.getId(), ownerPrincipal);

        assertEquals(AlertStatus.RESOLVED, result.status());
        assertNotNull(result.resolvedAt());
    }

    @Test
    void getAlertRules_returnsAllRules() {
        when(monitorRepository.findByIdAndDeletedAtIsNull(monitor.getId())).thenReturn(Optional.of(monitor));
        when(alertRuleRepository.findByMonitorId(monitor.getId())).thenReturn(List.of(rule));

        List<AlertRuleDto> rules = alertService.getAlertRules(monitor.getId(), ownerPrincipal);

        assertEquals(1, rules.size());
        assertEquals(rule.getRuleType(), rules.get(0).ruleType());
    }

    @Test
    void updateAlertRule_consecutiveFailuresWithThreshold_throwsException() {
        when(monitorRepository.findByIdAndDeletedAtIsNull(monitor.getId())).thenReturn(Optional.of(monitor));
        when(alertRuleRepository.findByIdAndMonitorId(rule.getId(), monitor.getId())).thenReturn(Optional.of(rule));

        UpdateAlertRuleRequest request = new UpdateAlertRuleRequest(BigDecimal.valueOf(100), null, null, Severity.CRITICAL, 900, true);

        assertThrows(BusinessRuleException.class, () ->
                alertService.updateAlertRule(monitor.getId(), rule.getId(), request, ownerPrincipal));
    }
}
