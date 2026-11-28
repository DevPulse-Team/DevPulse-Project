package com.devpulse.monitor.dto;

import com.devpulse.monitor.model.HttpMethod;
import com.devpulse.monitor.validation.SafeUrl;
import jakarta.validation.constraints.*;

public record UpdateMonitorRequest(
        @NotBlank(message = "Name is required")
        @Size(min = 1, max = 120, message = "Name must be between 1 and 120 characters")
        String name,

        @NotBlank(message = "URL is required")
        @Size(max = 2048, message = "URL cannot exceed 2048 characters")
        @SafeUrl
        String url,

        @NotNull(message = "HTTP method is required")
        HttpMethod httpMethod,

        @Pattern(regexp = "^\\d{3}(-\\d{3})?(,\\d{3}(-\\d{3})?)*$", message = "Expected status codes must be a comma-separated list of 3-digit codes or ranges")
        String expectedStatusCodes,

        @Size(max = 255, message = "Expected keyword cannot exceed 255 characters")
        String expectedKeyword,

        Boolean followRedirects,

        @NotNull(message = "Interval is required")
        @Min(value = 10, message = "Interval must be at least 10 seconds")
        @Max(value = 86400, message = "Interval cannot exceed 86400 seconds (24h)")
        Integer intervalSeconds,

        @NotNull(message = "Timeout is required")
        @Min(value = 1000, message = "Timeout must be at least 1000 ms")
        @Max(value = 30000, message = "Timeout cannot exceed 30000 ms")
        Integer timeoutMs,

        @NotNull(message = "Failure threshold is required")
        @Min(value = 1, message = "Failure threshold must be at least 1")
        @Max(value = 10, message = "Failure threshold cannot exceed 10")
        Integer failureThreshold,

        @NotNull(message = "Latency threshold is required")
        @Min(value = 100, message = "Latency threshold must be at least 100 ms")
        @Max(value = 60000, message = "Latency threshold cannot exceed 60000 ms")
        Integer latencyThresholdMs,

        @NotNull(message = "Version is required (re-load the monitor before editing)")
        Long version
) {}
