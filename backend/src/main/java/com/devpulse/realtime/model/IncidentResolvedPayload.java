package com.devpulse.realtime.model;

import com.devpulse.incident.model.ResolutionType;

import java.time.Instant;
import java.util.UUID;

public record IncidentResolvedPayload(
        UUID incidentId,
        UUID monitorId,
        String monitorName,
        Instant resolvedAt,
        ResolutionType resolutionType,
        Long durationSeconds
) {}
