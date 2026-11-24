package com.devpulse.realtime.model;

import com.devpulse.monitor.model.MonitorStatus;

import java.time.Instant;
import java.util.UUID;

public record MonitorStatusChangedPayload(
        UUID monitorId,
        String name,
        MonitorStatus previousStatus,
        MonitorStatus status,
        Integer latencyMs,
        Integer httpStatus,
        Instant changedAt
) {}
