package com.devpulse.incident.dto;

import com.devpulse.alert.dto.AlertDto;
import com.devpulse.alert.model.Severity;
import com.devpulse.incident.model.IncidentCause;
import com.devpulse.incident.model.IncidentStatus;
import com.devpulse.incident.model.ResolutionType;
import com.devpulse.recommendation.dto.RecommendationDto;

import java.time.Instant;
import java.util.List;
import java.util.UUID;

public record IncidentDetailDto(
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
        Long durationSeconds,
        List<AlertDto> alerts,
        List<RecommendationDto> recommendations,
        List<IncidentEventDto> timeline
) {}
