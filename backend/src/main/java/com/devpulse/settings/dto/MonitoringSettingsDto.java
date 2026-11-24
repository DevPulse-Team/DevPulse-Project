package com.devpulse.settings.dto;

import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;

public record MonitoringSettingsDto(
        @Min(value = 10, message = "Interval must be at least 10 seconds")
        @Max(value = 86400, message = "Interval must not exceed 86400 seconds")
        int defaultIntervalSeconds,

        @Min(value = 1000, message = "Timeout must be at least 1000 ms")
        @Max(value = 30000, message = "Timeout must not exceed 30000 ms")
        int requestTimeoutMs,

        @Min(value = 1, message = "Failure threshold must be at least 1")
        @Max(value = 10, message = "Failure threshold must not exceed 10")
        int failureThreshold,

        @Min(value = 100, message = "Latency threshold must be at least 100 ms")
        @Max(value = 60000, message = "Latency threshold must not exceed 60000 ms")
        int latencyThresholdMs,

        boolean automaticMonitoringEnabled
) {}
