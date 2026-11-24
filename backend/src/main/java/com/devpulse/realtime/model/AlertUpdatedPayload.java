package com.devpulse.realtime.model;

import com.devpulse.alert.model.AlertStatus;
import com.devpulse.incident.model.ResolutionType;

import java.time.Instant;
import java.util.UUID;

public record AlertUpdatedPayload(
        UUID alertId,
        UUID monitorId,
        AlertStatus status,
        Instant acknowledgedAt,
        Instant resolvedAt,
        ResolutionType resolutionType
) {}
