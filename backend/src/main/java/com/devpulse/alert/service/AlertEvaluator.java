package com.devpulse.alert.service;
import org.springframework.transaction.annotation.Propagation;
import com.devpulse.alert.model.Alert;
import com.devpulse.alert.model.AlertRule;
import com.devpulse.alert.model.AlertRuleType;
import com.devpulse.alert.model.AlertStatus;
import com.devpulse.alert.model.Severity;
import com.devpulse.alert.repository.AlertRepository;
import com.devpulse.alert.repository.AlertRuleRepository;
import com.devpulse.check.engine.CheckBatchPersistedEvent;
import com.devpulse.check.engine.CheckOutcome;
import com.devpulse.check.model.CheckResult;
import com.devpulse.check.model.CheckStatus;
import com.devpulse.check.model.ErrorType;
import com.devpulse.check.repository.CheckResultRepository;
import com.devpulse.incident.model.Incident;
import com.devpulse.incident.model.IncidentCause;
import com.devpulse.incident.model.IncidentEvent;
import com.devpulse.incident.model.IncidentEventType;
import com.devpulse.incident.model.IncidentRecommendation;
import com.devpulse.incident.model.IncidentStatus;
import com.devpulse.incident.model.ResolutionType;
import com.devpulse.incident.repository.IncidentEventRepository;
import com.devpulse.incident.repository.IncidentRecommendationRepository;
import com.devpulse.incident.repository.IncidentRepository;
import com.devpulse.monitor.model.Monitor;
import com.devpulse.monitor.repository.MonitorRepository;
import com.devpulse.notification.model.NotificationType;
import com.devpulse.notification.service.NotificationService;
import com.devpulse.recommendation.model.Recommendation;
import com.devpulse.recommendation.model.RecommendationCause;
import com.devpulse.recommendation.repository.RecommendationRepository;
import com.devpulse.realtime.model.AlertCreatedPayload;
import com.devpulse.realtime.model.AlertUpdatedPayload;
import com.devpulse.realtime.model.IncidentCreatedPayload;
import com.devpulse.realtime.model.IncidentResolvedPayload;
import com.devpulse.realtime.model.RealtimeEvent;
import com.devpulse.realtime.model.RealtimeEventType;
import com.devpulse.realtime.publisher.RealtimePublisher;
import com.devpulse.settings.model.UserSettings;
import com.devpulse.settings.repository.UserSettingsRepository;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.context.event.EventListener;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.time.Duration;
import java.time.Instant;
import java.util.*;
import java.util.stream.Collectors;

@Component
public class AlertEvaluator {

    private static final Logger log = LoggerFactory.getLogger(AlertEvaluator.class);

    private final AlertRepository alertRepository;
    private final AlertRuleRepository alertRuleRepository;
    private final IncidentRepository incidentRepository;
    private final IncidentEventRepository incidentEventRepository;
    private final IncidentRecommendationRepository incidentRecommendationRepository;
    private final RecommendationRepository recommendationRepository;
    private final NotificationService notificationService;
    private final MonitorRepository monitorRepository;
    private final CheckResultRepository checkResultRepository;
    private final UserSettingsRepository userSettingsRepository;
    private final RealtimePublisher realtimePublisher;

    public AlertEvaluator(AlertRepository alertRepository,
                          AlertRuleRepository alertRuleRepository,
                          IncidentRepository incidentRepository,
                          IncidentEventRepository incidentEventRepository,
                          IncidentRecommendationRepository incidentRecommendationRepository,
                          RecommendationRepository recommendationRepository,
                          NotificationService notificationService,
                          MonitorRepository monitorRepository,
                          CheckResultRepository checkResultRepository,
                          UserSettingsRepository userSettingsRepository,
                          RealtimePublisher realtimePublisher) {
        this.alertRepository = alertRepository;
        this.alertRuleRepository = alertRuleRepository;
        this.incidentRepository = incidentRepository;
        this.incidentEventRepository = incidentEventRepository;
        this.incidentRecommendationRepository = incidentRecommendationRepository;
        this.recommendationRepository = recommendationRepository;
        this.notificationService = notificationService;
        this.monitorRepository = monitorRepository;
        this.checkResultRepository = checkResultRepository;
        this.userSettingsRepository = userSettingsRepository;
        this.realtimePublisher = realtimePublisher;
    }

    @EventListener
    @Transactional(propagation = Propagation.REQUIRES_NEW)
    public void onCheckBatchPersisted(CheckBatchPersistedEvent event) {
        if (event.outcomes() == null || event.outcomes().isEmpty()) {
            return;
        }

        // Group by monitor, keeping latest outcome per monitor in the batch
        Map<UUID, CheckOutcome> latestByMonitor = new HashMap<>();
        for (CheckOutcome outcome : event.outcomes()) {
            latestByMonitor.put(outcome.monitorId(), outcome);
        }

        for (CheckOutcome outcome : latestByMonitor.values()) {
            try {
                processOutcome(outcome);
            } catch (Exception e) {
                log.error("Error evaluating alerts for monitor {}: {}", outcome.monitorId(), e.getMessage(), e);
            }
        }
    }

    private void processOutcome(CheckOutcome outcome) {
        Monitor monitor = monitorRepository.findByIdAndDeletedAtIsNull(outcome.monitorId())
                .orElse(null);
        if (monitor == null || !monitor.isEnabled()) {
            return;
        }

        // Auto-recovery handling when monitor status is UP and consecutive failures reset to 0
        if (outcome.status() == CheckStatus.UP && monitor.getConsecutiveFailures() == 0) {
            handleAutoRecovery(monitor, outcome.checkedAt());
        }

        List<AlertRule> rules = alertRuleRepository.findByMonitorId(monitor.getId());
        for (AlertRule rule : rules) {
            if (!rule.isEnabled()) {
                continue;
            }

            switch (rule.getRuleType()) {
                case CONSECUTIVE_FAILURES -> evaluateConsecutiveFailures(monitor, rule, outcome);
                case HIGH_LATENCY_P95 -> evaluateHighLatency(monitor, rule, outcome);
                case HIGH_ERROR_RATE -> evaluateHighErrorRate(monitor, rule, outcome);
            }
        }
    }

    private void handleAutoRecovery(Monitor monitor, Instant now) {
        List<Alert> unresolvedAlerts = alertRepository.findByMonitorIdAndStatusNot(monitor.getId(), AlertStatus.RESOLVED);
        for (Alert alert : unresolvedAlerts) {
            alert.setStatus(AlertStatus.RESOLVED);
            alert.setResolvedAt(now);
            alert.setResolutionType(ResolutionType.AUTO);
            alert.setUpdatedAt(now);
            alertRepository.save(alert);

            realtimePublisher.publishAlertEvent(
                    monitor.getOwner().getId(),
                    RealtimeEvent.of(RealtimeEventType.ALERT_UPDATED, new AlertUpdatedPayload(
                            alert.getId(),
                            monitor.getId(),
                            alert.getStatus(),
                            alert.getAcknowledgedAt(),
                            alert.getResolvedAt(),
                            alert.getResolutionType()
                    ))
            );
        }

        Optional<Incident> unresolvedIncident = incidentRepository.findByMonitorIdAndStatusNot(monitor.getId(), IncidentStatus.RESOLVED);
        if (unresolvedIncident.isPresent()) {
            Incident incident = unresolvedIncident.get();
            incident.setStatus(IncidentStatus.RESOLVED);
            incident.setResolvedAt(now);
            incident.setResolutionType(ResolutionType.AUTO);
            incident.setUpdatedAt(now);
            incidentRepository.save(incident);

            long durationSeconds = incident.getStartedAt() != null ? Duration.between(incident.getStartedAt(), now).getSeconds() : 0L;
            realtimePublisher.publishIncidentEvent(
                    monitor.getOwner().getId(),
                    RealtimeEvent.of(RealtimeEventType.INCIDENT_RESOLVED, new IncidentResolvedPayload(
                            incident.getId(),
                            monitor.getId(),
                            monitor.getName(),
                            now,
                            ResolutionType.AUTO,
                            durationSeconds
                    ))
            );

            incidentEventRepository.save(new IncidentEvent(
                    incident,
                    IncidentEventType.RESOLVED,
                    null,
                    "Incident automatically resolved after monitor recovered to UP"
            ));

            notificationService.createNotification(
                    monitor.getOwner(),
                    NotificationType.INCIDENT_RESOLVED,
                    Severity.WARNING,
                    "Incident Resolved: " + monitor.getName(),
                    "The incident for monitor '" + monitor.getName() + "' was automatically resolved.",
                    monitor,
                    null,
                    incident
            );

            notificationService.createNotification(
                    monitor.getOwner(),
                    NotificationType.MONITOR_RECOVERED,
                    Severity.WARNING,
                    "Monitor Recovered: " + monitor.getName(),
                    "Monitor '" + monitor.getName() + "' has successfully recovered and returned to UP.",
                    monitor,
                    null,
                    incident
            );
        }
    }

    private void evaluateConsecutiveFailures(Monitor monitor, AlertRule rule, CheckOutcome outcome) {
        if (outcome.status() != CheckStatus.DOWN || monitor.getConsecutiveFailures() < monitor.getFailureThreshold()) {
            return;
        }

        String title = "Consecutive failures on " + monitor.getName();
        String message = "Monitor failed " + monitor.getConsecutiveFailures() + " consecutive checks. Last error: "
                + (outcome.errorMessage() != null ? outcome.errorMessage() : "Service unreachable");

        BigDecimal metricValue = BigDecimal.valueOf(monitor.getConsecutiveFailures());
        BigDecimal thresholdValue = BigDecimal.valueOf(monitor.getFailureThreshold());

        triggerOrUpdateAlert(monitor, rule, title, message, metricValue, thresholdValue, outcome);
    }

    private void evaluateHighLatency(Monitor monitor, AlertRule rule, CheckOutcome outcome) {
        if (rule.getThresholdValue() == null || rule.getWindowMinutes() == null || rule.getMinSamples() == null) {
            return;
        }

        Instant since = outcome.checkedAt().minus(Duration.ofMinutes(rule.getWindowMinutes()));
        List<CheckResult> checks = checkResultRepository.findRecentChecks(monitor.getId(), since);

        List<Integer> latencies = checks.stream()
                .map(CheckResult::getLatencyMs)
                .filter(Objects::nonNull)
                .sorted()
                .toList();

        if (latencies.size() < rule.getMinSamples()) {
            return;
        }

        int p95Index = (int) Math.ceil(0.95 * latencies.size()) - 1;
        int p95Latency = latencies.get(Math.max(0, p95Index));

        if (p95Latency >= rule.getThresholdValue().doubleValue()) {
            String title = "High latency (P95) on " + monitor.getName();
            String message = "P95 response time is " + p95Latency + "ms, exceeding threshold of "
                    + rule.getThresholdValue().intValue() + "ms";

            BigDecimal metricVal = BigDecimal.valueOf(p95Latency);
            triggerOrUpdateAlert(monitor, rule, title, message, metricVal, rule.getThresholdValue(), outcome);
        }
    }

    private void evaluateHighErrorRate(Monitor monitor, AlertRule rule, CheckOutcome outcome) {
        if (rule.getThresholdValue() == null || rule.getWindowMinutes() == null || rule.getMinSamples() == null) {
            return;
        }

        Instant since = outcome.checkedAt().minus(Duration.ofMinutes(rule.getWindowMinutes()));
        List<CheckResult> checks = checkResultRepository.findRecentChecks(monitor.getId(), since);

        if (checks.size() < rule.getMinSamples()) {
            return;
        }

        long failedCount = checks.stream()
                .filter(c -> c.getStatus() != CheckStatus.UP)
                .count();

        double errorRate = (failedCount * 100.0) / checks.size();
        if (errorRate >= rule.getThresholdValue().doubleValue()) {
            BigDecimal metricVal = BigDecimal.valueOf(errorRate).setScale(2, RoundingMode.HALF_UP);
            String title = "High error rate on " + monitor.getName();
            String message = "Error rate is " + metricVal + "%, exceeding threshold of "
                    + rule.getThresholdValue() + "%";

            triggerOrUpdateAlert(monitor, rule, title, message, metricVal, rule.getThresholdValue(), outcome);
        }
    }

    private void triggerOrUpdateAlert(Monitor monitor, AlertRule rule, String title, String message,
                                      BigDecimal metricValue, BigDecimal thresholdValue, CheckOutcome outcome) {
        Optional<Alert> existingAlert = alertRepository.findByRuleIdAndStatusNot(rule.getId(), AlertStatus.RESOLVED);
        if (existingAlert.isPresent()) {
            // Deduplication: update active alert
            Alert alert = existingAlert.get();
            alert.setOccurrences(alert.getOccurrences() + 1);
            alert.setLastTriggeredAt(outcome.checkedAt());
            alert.setMetricValue(metricValue);
            alert.setMessage(message);
            alert.setUpdatedAt(Instant.now());
            alertRepository.save(alert);
            return;
        }

        // Check cooldown against latest resolved alert for this rule
        Optional<Alert> lastResolved = alertRepository.findTopByRuleIdAndStatusOrderByResolvedAtDesc(rule.getId(), AlertStatus.RESOLVED);
        if (lastResolved.isPresent() && lastResolved.get().getResolvedAt() != null) {
            Instant cooldownUntil = lastResolved.get().getResolvedAt().plusSeconds(rule.getCooldownSeconds());
            if (cooldownUntil.isAfter(outcome.checkedAt())) {
                log.debug("Alert rule {} is in cooldown until {}", rule.getId(), cooldownUntil);
                return;
            }
        }

        // Create and persist the alert BEFORE creating notifications
Alert alert = new Alert(
        monitor,
        rule,
        rule.getRuleType(),
        rule.getSeverity(),
        title,
        message,
        metricValue,
        thresholdValue,
        outcome.checkedAt()
);

// Persist immediately so Notification can safely reference this Alert
Alert savedAlert = alertRepository.saveAndFlush(alert);

// Attach to open incident or create one
Incident incident = getOrCreateIncident(monitor, rule, savedAlert, outcome);
savedAlert.setIncident(incident);

// Persist the incident association
savedAlert = alertRepository.save(savedAlert);
        realtimePublisher.publishAlertEvent(
                monitor.getOwner().getId(),
                RealtimeEvent.of(RealtimeEventType.ALERT_CREATED, new AlertCreatedPayload(
                        savedAlert.getId(),
                        monitor.getId(),
                        monitor.getName(),
                        rule.getRuleType(),
                        rule.getSeverity(),
                        title,
                        savedAlert.getFirstTriggeredAt(),
                        incident != null ? incident.getId() : null
                ))
        );

        notificationService.createNotification(
                monitor.getOwner(),
                NotificationType.ALERT_CREATED,
                rule.getSeverity(),
                title,
                message,
                monitor,
                savedAlert,
                incident
        );
    }

    private Incident getOrCreateIncident(Monitor monitor, AlertRule rule, Alert alert, CheckOutcome outcome) {
        Optional<Incident> openIncident = incidentRepository.findByMonitorIdAndStatusNot(monitor.getId(), IncidentStatus.RESOLVED);
        if (openIncident.isPresent()) {
            Incident incident = openIncident.get();
            incidentEventRepository.save(new IncidentEvent(
                    incident,
                    IncidentEventType.ALERT_ATTACHED,
                    null,
                    "Alert attached: " + alert.getTitle()
            ));
            return incident;
        }

        // Determine Incident Cause
        IncidentCause cause = mapCause(rule.getRuleType(), outcome);

        Incident incident = new Incident(
                monitor,
                "Service incident on " + monitor.getName(),
                alert.getMessage(),
                rule.getSeverity(),
                cause,
                outcome.checkedAt()
        );
        Incident savedIncident = incidentRepository.save(incident);

        realtimePublisher.publishIncidentEvent(
                monitor.getOwner().getId(),
                RealtimeEvent.of(RealtimeEventType.INCIDENT_CREATED, new IncidentCreatedPayload(
                        savedIncident.getId(),
                        monitor.getId(),
                        monitor.getName(),
                        rule.getSeverity(),
                        cause,
                        savedIncident.getTitle(),
                        savedIncident.getStartedAt()
                ))
        );

        incidentEventRepository.save(new IncidentEvent(
                savedIncident,
                IncidentEventType.CREATED,
                null,
                "Incident created from alert: " + alert.getTitle()
        ));

        incidentEventRepository.save(new IncidentEvent(
                savedIncident,
                IncidentEventType.ALERT_ATTACHED,
                null,
                "Initial alert attached: " + alert.getTitle()
        ));

        // Attach matching recommendations
        attachRecommendations(savedIncident, cause, monitor.getOwner().getId());

        notificationService.createNotification(
                monitor.getOwner(),
                NotificationType.INCIDENT_CREATED,
                rule.getSeverity(),
                savedIncident.getTitle(),
                savedIncident.getDescription(),
                monitor,
                alert,
                savedIncident
        );

        return savedIncident;
    }

    private void attachRecommendations(Incident incident, IncidentCause cause, UUID ownerId) {
        UserSettings settings = userSettingsRepository.findById(ownerId).orElse(null);
        if (settings != null && !settings.isRecommendationsEnabled()) {
            return;
        }

        RecommendationCause recCause = mapToRecommendationCause(cause);
        if (recCause == null) {
            return;
        }

        List<Recommendation> recommendations = recommendationRepository.findByCauseAndEnabledTrue(recCause);
        for (Recommendation rec : recommendations) {
            incidentRecommendationRepository.save(new IncidentRecommendation(incident, rec));
            incidentEventRepository.save(new IncidentEvent(
                    incident,
                    IncidentEventType.RECOMMENDATION_ATTACHED,
                    null,
                    "Recommendation attached: " + rec.getTitle()
            ));
        }
    }

    private IncidentCause mapCause(AlertRuleType ruleType, CheckOutcome outcome) {
        if (ruleType == AlertRuleType.HIGH_LATENCY_P95) {
            return IncidentCause.HIGH_LATENCY;
        }
        if (ruleType == AlertRuleType.HIGH_ERROR_RATE) {
            return IncidentCause.HIGH_ERROR_RATE;
        }

        if (outcome.httpStatus() != null) {
            if (outcome.httpStatus() == 500) return IncidentCause.HTTP_500;
            if (outcome.httpStatus() == 503) return IncidentCause.HTTP_503;
            if (outcome.httpStatus() >= 400) return IncidentCause.HTTP_ERROR;
        }

        if (outcome.errorType() != null) {
            if (outcome.errorType() == ErrorType.TIMEOUT) return IncidentCause.TIMEOUT;
            if (outcome.errorType() == ErrorType.KEYWORD_MISSING) return IncidentCause.KEYWORD_MISSING;
            if (outcome.errorType() == ErrorType.BLOCKED_TARGET) return IncidentCause.BLOCKED_TARGET;
        }

        return IncidentCause.CONNECTION_ERROR;
    }

    private RecommendationCause mapToRecommendationCause(IncidentCause cause) {
        return switch (cause) {
            case HTTP_500 -> RecommendationCause.HTTP_500;
            case HTTP_503 -> RecommendationCause.HTTP_503;
            case TIMEOUT -> RecommendationCause.TIMEOUT;
            case HIGH_LATENCY -> RecommendationCause.HIGH_LATENCY;
            case HIGH_ERROR_RATE -> RecommendationCause.HIGH_ERROR_RATE;
            case CONNECTION_ERROR, BLOCKED_TARGET, KEYWORD_MISSING, HTTP_ERROR -> RecommendationCause.CONNECTION_ERROR;
        };
    }
}
