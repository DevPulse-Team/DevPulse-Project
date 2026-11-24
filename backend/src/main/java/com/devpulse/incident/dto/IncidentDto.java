package com.devpulse.incident.dto;

import com.devpulse.alert.model.Severity;
import com.devpulse.incident.model.Incident;
import com.devpulse.incident.model.IncidentCause;
import com.devpulse.incident.model.IncidentStatus;
import com.devpulse.incident.model.ResolutionType;

import java.time.Duration;
import java.time.Instant;
import java.util.UUID;

public record IncidentDto(
        UUID id,
        UUID monitorId,
        String monitorName,
        String title,
        String description,
        Severity severity,
        IncidentStatus status,
        IncidentCause cause,
        Instant startedAt,
        Instant acknowledgedAt,
        UUID acknowledgedBy,
        Instant resolvedAt,
        ResolutionType resolutionType,
        Long durationSeconds
) {
    public static IncidentDto from(Incident incident) {
        Long duration = null;
        if (incident.getStartedAt() != null) {
            Instant end = incident.getResolvedAt() != null ? incident.getResolvedAt() : Instant.now();
            duration = Duration.between(incident.getStartedAt(), end).getSeconds();
        }

        return new IncidentDto(
                incident.getId(),
                incident.getMonitor().getId(),
                incident.getMonitor().getName(),
                incident.getTitle(),
                incident.getDescription(),
                incident.getSeverity(),
                incident.getStatus(),
                incident.getCause(),
                incident.getStartedAt(),
                incident.getAcknowledgedAt(),
                incident.getAcknowledgedBy() != null ? incident.getAcknowledgedBy().getId() : null,
                incident.getResolvedAt(),
                incident.getResolutionType(),
                duration
        );
    }
}
