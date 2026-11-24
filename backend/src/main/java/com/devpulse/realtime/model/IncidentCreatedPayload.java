package com.devpulse.realtime.model;

import com.devpulse.alert.model.Severity;
import com.devpulse.incident.model.IncidentCause;

import java.time.Instant;
import java.util.UUID;

public record IncidentCreatedPayload(
        UUID incidentId,
        UUID monitorId,
        String monitorName,
        Severity severity,
        IncidentCause cause,
        String title,
        Instant startedAt
) {}
