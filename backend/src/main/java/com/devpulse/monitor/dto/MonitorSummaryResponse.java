package com.devpulse.monitor.dto;

import com.devpulse.monitor.model.Monitor;
import com.devpulse.monitor.model.MonitorStatus;

import java.time.Instant;
import java.util.UUID;

public record MonitorSummaryResponse(
        UUID id,
        UUID ownerId,
        String name,
        String url,
        MonitorStatus status,
        boolean enabled,
        int intervalSeconds,
        Instant lastCheckedAt,
        Integer lastLatencyMs,
        Integer lastHttpStatus,
        Double uptime24hPct
) {
    public static MonitorSummaryResponse from(Monitor m) {
        return new MonitorSummaryResponse(
                m.getId(),
                m.getOwner().getId(),
                m.getName(),
                m.getUrl(),
                m.getStatus(),
                m.isEnabled(),
                m.getIntervalSeconds(),
                m.getLastCheckedAt(),
                m.getLastLatencyMs(),
                m.getLastHttpStatus(),
                null // Populated when aggregates are calculated in Phase 5
        );
    }
}
