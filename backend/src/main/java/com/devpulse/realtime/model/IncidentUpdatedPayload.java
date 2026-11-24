package com.devpulse.realtime.model;

import com.devpulse.incident.model.IncidentStatus;

import java.time.Instant;
import java.util.UUID;

public record IncidentUpdatedPayload(
        UUID incidentId,
        UUID monitorId,
        IncidentStatus status,
        Instant acknowledgedAt
) {}
