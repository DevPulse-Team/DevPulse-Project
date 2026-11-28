package com.devpulse.alert;

import com.devpulse.alert.model.Alert;
import com.devpulse.alert.model.AlertRule;
import com.devpulse.alert.model.AlertRuleType;
import com.devpulse.alert.model.AlertStatus;
import com.devpulse.alert.model.Severity;
import com.devpulse.alert.repository.AlertRepository;
import com.devpulse.alert.repository.AlertRuleRepository;
import com.devpulse.alert.service.AlertEvaluator;
import com.devpulse.auth.model.User;
import com.devpulse.check.engine.CheckBatchPersistedEvent;
import com.devpulse.check.engine.CheckOutcome;
import com.devpulse.check.model.CheckStatus;
import com.devpulse.check.model.ErrorType;
import com.devpulse.check.repository.CheckResultRepository;
import com.devpulse.incident.model.Incident;
import com.devpulse.incident.model.IncidentCause;
import com.devpulse.incident.model.IncidentStatus;
import com.devpulse.incident.repository.IncidentEventRepository;
import com.devpulse.incident.repository.IncidentRecommendationRepository;
import com.devpulse.incident.repository.IncidentRepository;
import com.devpulse.monitor.model.Monitor;
import com.devpulse.monitor.repository.MonitorRepository;
import com.devpulse.notification.service.NotificationService;
import com.devpulse.recommendation.repository.RecommendationRepository;
import com.devpulse.settings.repository.UserSettingsRepository;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;

import java.math.BigDecimal;
import java.time.Instant;
import java.util.List;
import java.util.Optional;
import java.util.UUID;

import static org.mockito.ArgumentMatchers.any;
import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.mockito.Mockito.*;

@ExtendWith(MockitoExtension.class)
class AlertEvaluatorTest {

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
    private RecommendationRepository recommendationRepository;

    @Mock
    private NotificationService notificationService;

    @Mock
    private MonitorRepository monitorRepository;

    @Mock
    private CheckResultRepository checkResultRepository;

    @Mock
    private UserSettingsRepository userSettingsRepository;

    @Mock
    private com.devpulse.realtime.publisher.RealtimePublisher realtimePublisher;

    private AlertEvaluator alertEvaluator;

    private User owner;
    private Monitor monitor;
    private AlertRule rule;

    @BeforeEach
    void setUp() {
        alertEvaluator = new AlertEvaluator(alertRepository, alertRuleRepository, incidentRepository,
                incidentEventRepository, incidentRecommendationRepository, recommendationRepository,
                notificationService, monitorRepository, checkResultRepository, userSettingsRepository, realtimePublisher);

        owner = new User();
        owner.setId(UUID.randomUUID());
        owner.setEmail("eval@devpulse.io");
        owner.setDisplayName("Eval User");

        monitor = new Monitor();
        monitor.setId(UUID.randomUUID());
        monitor.setName("Auth Service");
        monitor.setOwner(owner);
        monitor.setEnabled(true);
        monitor.setFailureThreshold(3);
        monitor.setConsecutiveFailures(3);

        rule = new AlertRule(monitor, AlertRuleType.CONSECUTIVE_FAILURES, null, null, null, Severity.CRITICAL, 900);
        rule.setId(UUID.randomUUID());
    }

    @Test
    void consecutiveFailures_triggersAlertAndIncident() {
        CheckOutcome outcome = new CheckOutcome(
                monitor.getId(),
                Instant.now(),
                CheckStatus.DOWN,
                500,
                250,
                ErrorType.UNEXPECTED_STATUS,
                "HTTP 500 Internal Server Error",
                0
        );

        when(monitorRepository.findByIdAndDeletedAtIsNull(monitor.getId())).thenReturn(Optional.of(monitor));
        when(alertRuleRepository.findByMonitorId(monitor.getId())).thenReturn(List.of(rule));
        when(alertRepository.findByRuleIdAndStatusNot(rule.getId(), AlertStatus.RESOLVED)).thenReturn(Optional.empty());
        when(alertRepository.findTopByRuleIdAndStatusOrderByResolvedAtDesc(rule.getId(), AlertStatus.RESOLVED)).thenReturn(Optional.empty());
        when(incidentRepository.findByMonitorIdAndStatusNot(monitor.getId(), IncidentStatus.RESOLVED)).thenReturn(Optional.empty());

        Incident incident = new Incident(monitor, "Service incident", "desc", Severity.CRITICAL, IncidentCause.HTTP_500, Instant.now());
        incident.setId(UUID.randomUUID());
        when(incidentRepository.save(any(Incident.class))).thenReturn(incident);
        when(alertRepository.save(any(Alert.class))).thenAnswer(inv -> inv.getArgument(0));

        alertEvaluator.onCheckBatchPersisted(new CheckBatchPersistedEvent(List.of(outcome)));

        verify(alertRepository).save(any(Alert.class));
        verify(incidentRepository).save(any(Incident.class));
        verify(notificationService, atLeastOnce()).createNotification(any(), any(), any(), any(), any(), any(), any(), any());
    }

    @Test
    void consecutiveFailures_activeAlertExists_deduplicatesWithoutNewIncident() {
        CheckOutcome outcome = new CheckOutcome(
                monitor.getId(),
                Instant.now(),
                CheckStatus.DOWN,
                500,
                250,
                ErrorType.UNEXPECTED_STATUS,
                "HTTP 500 Internal Server Error",
                0
        );

        Alert existingAlert = new Alert(monitor, rule, AlertRuleType.CONSECUTIVE_FAILURES, Severity.CRITICAL,
                "Alert", "desc", BigDecimal.valueOf(3), BigDecimal.valueOf(3), Instant.now());
        existingAlert.setId(UUID.randomUUID());
        existingAlert.setOccurrences(1);

        when(monitorRepository.findByIdAndDeletedAtIsNull(monitor.getId())).thenReturn(Optional.of(monitor));
        when(alertRuleRepository.findByMonitorId(monitor.getId())).thenReturn(List.of(rule));
        when(alertRepository.findByRuleIdAndStatusNot(rule.getId(), AlertStatus.RESOLVED)).thenReturn(Optional.of(existingAlert));

        alertEvaluator.onCheckBatchPersisted(new CheckBatchPersistedEvent(List.of(outcome)));

        assertEquals(2, existingAlert.getOccurrences());
        verify(alertRepository).save(existingAlert);
        verify(incidentRepository, never()).save(any(Incident.class));
    }
}
