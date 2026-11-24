package com.devpulse.alert.dto;

import com.devpulse.alert.model.Alert;
import com.devpulse.alert.model.AlertRuleType;
import com.devpulse.alert.model.AlertStatus;
import com.devpulse.alert.model.Severity;
import com.devpulse.incident.model.ResolutionType;

import java.math.BigDecimal;
import java.time.Instant;
import java.util.UUID;

public record AlertDto(
        UUID id,
        UUID monitorId,
        String monitorName,
        AlertRuleType ruleType,
        Severity severity,
        AlertStatus status,
        String title,
        String message,
        BigDecimal metricValue,
        BigDecimal thresholdValue,
        int occurrences,
        Instant firstTriggeredAt,
        Instant lastTriggeredAt,
        Instant acknowledgedAt,
        UUID acknowledgedBy,
        Instant resolvedAt,
        ResolutionType resolutionType,
        UUID incidentId
) {
    public static AlertDto from(Alert alert) {
        return new AlertDto(
                alert.getId(),
                alert.getMonitor().getId(),
                alert.getMonitor().getName(),
                alert.getRuleType(),
                alert.getSeverity(),
                alert.getStatus(),
                alert.getTitle(),
                alert.getMessage(),
                alert.getMetricValue(),
                alert.getThresholdValue(),
                alert.getOccurrences(),
                alert.getFirstTriggeredAt(),
                alert.getLastTriggeredAt(),
                alert.getAcknowledgedAt(),
                alert.getAcknowledgedBy() != null ? alert.getAcknowledgedBy().getId() : null,
                alert.getResolvedAt(),
                alert.getResolutionType(),
                alert.getIncident() != null ? alert.getIncident().getId() : null
        );
    }
}
