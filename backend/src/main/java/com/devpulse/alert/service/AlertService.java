package com.devpulse.alert.service;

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
import com.devpulse.auth.model.User;
import com.devpulse.auth.model.UserRole;
import com.devpulse.auth.repository.UserRepository;
import com.devpulse.auth.security.UserPrincipal;
import com.devpulse.common.response.PageResponse;
import com.devpulse.common.exception.BusinessRuleException;
import com.devpulse.common.exception.ErrorCode;
import com.devpulse.common.exception.ResourceNotFoundException;
import com.devpulse.incident.model.ResolutionType;
import com.devpulse.monitor.model.Monitor;
import com.devpulse.monitor.repository.MonitorRepository;
import com.devpulse.realtime.model.AlertUpdatedPayload;
import com.devpulse.realtime.model.RealtimeEvent;
import com.devpulse.realtime.model.RealtimeEventType;
import com.devpulse.realtime.publisher.RealtimePublisher;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.Instant;
import java.util.List;
import java.util.UUID;

@Service
@Transactional
public class AlertService {

    private final AlertRepository alertRepository;
    private final AlertRuleRepository alertRuleRepository;
    private final MonitorRepository monitorRepository;
    private final UserRepository userRepository;
    private final RealtimePublisher realtimePublisher;

    public AlertService(AlertRepository alertRepository,
                        AlertRuleRepository alertRuleRepository,
                        MonitorRepository monitorRepository,
                        UserRepository userRepository,
                        RealtimePublisher realtimePublisher) {
        this.alertRepository = alertRepository;
        this.alertRuleRepository = alertRuleRepository;
        this.monitorRepository = monitorRepository;
        this.userRepository = userRepository;
        this.realtimePublisher = realtimePublisher;
    }

    @Transactional(readOnly = true)
    public PageResponse<AlertDto> listAlerts(List<AlertStatus> statuses, Severity severity, UUID monitorId,
                                            Instant from, Instant to, Pageable pageable,
                                            UserPrincipal currentUser, String scope) {
        boolean isAdmin = "all".equalsIgnoreCase(scope) && currentUser.getRole() == UserRole.ADMIN;
        List<AlertStatus> filterStatuses = (statuses != null && !statuses.isEmpty()) ? statuses : null;

        Page<Alert> page = alertRepository.findFiltered(isAdmin, currentUser.getId(), filterStatuses,
                severity, monitorId, from, to, pageable);
        return PageResponse.from(page.map(AlertDto::from));
    }

    @Transactional(readOnly = true)
    public AlertDto getAlert(UUID id, UserPrincipal currentUser) {
        boolean isAdmin = currentUser.getRole() == UserRole.ADMIN;
        Alert alert = alertRepository.findByIdAndOwner(id, currentUser.getId(), isAdmin)
                .orElseThrow(() -> new ResourceNotFoundException("Alert not found"));
        return AlertDto.from(alert);
    }

    public AlertDto acknowledgeAlert(UUID id, UserPrincipal currentUser) {
        // Mutations are owner-only: ADMIN read access never extends to modifying another user's alert.
        Alert alert = alertRepository.findByIdAndOwner(id, currentUser.getId(), false)
                .orElseThrow(() -> new ResourceNotFoundException("Alert not found"));

        if (alert.getStatus() != AlertStatus.OPEN) {
            throw new BusinessRuleException(ErrorCode.INVALID_STATE_TRANSITION,
                    "Only OPEN alerts can be acknowledged");
        }

        User user = userRepository.getReferenceById(currentUser.getId());
        alert.setStatus(AlertStatus.ACKNOWLEDGED);
        alert.setAcknowledgedAt(Instant.now());
        alert.setAcknowledgedBy(user);
        alert.setUpdatedAt(Instant.now());

        Alert saved = alertRepository.save(alert);
        realtimePublisher.publishAlertEvent(
                saved.getMonitor().getOwner().getId(),
                RealtimeEvent.of(RealtimeEventType.ALERT_UPDATED, new AlertUpdatedPayload(
                        saved.getId(),
                        saved.getMonitor().getId(),
                        saved.getStatus(),
                        saved.getAcknowledgedAt(),
                        saved.getResolvedAt(),
                        saved.getResolutionType()
                ))
        );
        return AlertDto.from(saved);
    }

    public AlertDto resolveAlert(UUID id, UserPrincipal currentUser) {
        // Mutations are owner-only: ADMIN read access never extends to modifying another user's alert.
        Alert alert = alertRepository.findByIdAndOwner(id, currentUser.getId(), false)
                .orElseThrow(() -> new ResourceNotFoundException("Alert not found"));

        if (alert.getStatus() == AlertStatus.RESOLVED) {
            throw new BusinessRuleException(ErrorCode.INVALID_STATE_TRANSITION,
                    "Alert is already resolved");
        }

        User user = userRepository.getReferenceById(currentUser.getId());
        alert.setStatus(AlertStatus.RESOLVED);
        alert.setResolvedAt(Instant.now());
        alert.setResolvedBy(user);
        alert.setResolutionType(ResolutionType.MANUAL);
        alert.setUpdatedAt(Instant.now());

        Alert saved = alertRepository.save(alert);
        realtimePublisher.publishAlertEvent(
                saved.getMonitor().getOwner().getId(),
                RealtimeEvent.of(RealtimeEventType.ALERT_UPDATED, new AlertUpdatedPayload(
                        saved.getId(),
                        saved.getMonitor().getId(),
                        saved.getStatus(),
                        saved.getAcknowledgedAt(),
                        saved.getResolvedAt(),
                        saved.getResolutionType()
                ))
        );
        return AlertDto.from(saved);
    }

    @Transactional(readOnly = true)
    public List<AlertRuleDto> getAlertRules(UUID monitorId, UserPrincipal currentUser) {
        findMonitorOrThrow(monitorId, currentUser, true);
        return alertRuleRepository.findByMonitorId(monitorId).stream()
                .map(AlertRuleDto::from)
                .toList();
    }

    public AlertRuleDto updateAlertRule(UUID monitorId, UUID ruleId, UpdateAlertRuleRequest request,
                                        UserPrincipal currentUser) {
        findMonitorOrThrow(monitorId, currentUser, false);

        AlertRule rule = alertRuleRepository.findByIdAndMonitorId(ruleId, monitorId)
                .orElseThrow(() -> new ResourceNotFoundException("Alert rule not found"));

        if (rule.getRuleType() == AlertRuleType.CONSECUTIVE_FAILURES) {
            if (request.thresholdValue() != null) {
                throw new BusinessRuleException(ErrorCode.VALIDATION_FAILED,
                        "thresholdValue must be null for CONSECUTIVE_FAILURES");
            }
        } else {
            if (request.thresholdValue() == null || request.windowMinutes() == null || request.minSamples() == null) {
                throw new BusinessRuleException(ErrorCode.VALIDATION_FAILED,
                        "thresholdValue, windowMinutes, and minSamples are required for this rule type");
            }
            rule.setThresholdValue(request.thresholdValue());
            rule.setWindowMinutes(request.windowMinutes());
            rule.setMinSamples(request.minSamples());
        }

        rule.setSeverity(request.severity());
        rule.setCooldownSeconds(request.cooldownSeconds());
        rule.setEnabled(request.enabled());
        rule.setUpdatedAt(Instant.now());

        return AlertRuleDto.from(alertRuleRepository.save(rule));
    }

    private Monitor findMonitorOrThrow(UUID monitorId, UserPrincipal currentUser, boolean allowAdminRead) {
        Monitor monitor = monitorRepository.findByIdAndDeletedAtIsNull(monitorId)
                .orElseThrow(() -> new ResourceNotFoundException("Monitor not found"));

        boolean isOwner = monitor.getOwner().getId().equals(currentUser.getId());
        boolean adminRead = allowAdminRead && currentUser.getRole() == UserRole.ADMIN;
        if (!isOwner && !adminRead) {
            throw new ResourceNotFoundException("Monitor not found");
        }
        return monitor;
    }
}
