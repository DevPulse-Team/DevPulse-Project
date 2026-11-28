package com.devpulse.monitor.dto;

import com.devpulse.monitor.model.HttpMethod;
import com.devpulse.monitor.model.Monitor;
import com.devpulse.monitor.model.MonitorStatus;

import java.time.Instant;
import java.util.UUID;

public record MonitorResponse(
        UUID id,
        UUID ownerId,
        String name,
        String url,
        HttpMethod httpMethod,
        String expectedStatusCodes,
        String expectedKeyword,
        boolean followRedirects,
        int intervalSeconds,
        int timeoutMs,
        int failureThreshold,
        int latencyThresholdMs,
        boolean enabled,
        MonitorStatus status,
        Instant statusChangedAt,
        int consecutiveFailures,
        Instant lastCheckedAt,
        Integer lastLatencyMs,
        Integer lastHttpStatus,
        String lastErrorType,
        Instant nextCheckAt,
        Instant createdAt,
        Instant updatedAt,
        Long version
) {
    public static MonitorResponse from(Monitor m) {
        return new MonitorResponse(
                m.getId(),
                m.getOwner().getId(),
                m.getName(),
                m.getUrl(),
                m.getHttpMethod(),
                m.getExpectedStatusCodes(),
                m.getExpectedKeyword(),
                m.isFollowRedirects(),
                m.getIntervalSeconds(),
                m.getTimeoutMs(),
                m.getFailureThreshold(),
                m.getLatencyThresholdMs(),
                m.isEnabled(),
                m.getStatus(),
                m.getStatusChangedAt(),
                m.getConsecutiveFailures(),
                m.getLastCheckedAt(),
                m.getLastLatencyMs(),
                m.getLastHttpStatus(),
                m.getLastErrorType(),
                m.getNextCheckAt(),
                m.getCreatedAt(),
                m.getUpdatedAt(),
                m.getVersion()
        );
    }
}
