package com.devpulse.check.engine;

import com.devpulse.monitor.model.MonitorStatus;

import java.time.Instant;
import java.util.UUID;

public record MonitorStatusChange(
        UUID monitorId,
        UUID ownerId,
        String name,
        MonitorStatus previousStatus,
        MonitorStatus currentStatus,
        Integer latencyMs,
        Integer httpStatus,
        Instant changedAt
) {}
