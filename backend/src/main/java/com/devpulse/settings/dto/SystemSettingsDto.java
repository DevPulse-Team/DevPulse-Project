package com.devpulse.settings.dto;

import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;

public record SystemSettingsDto(
        @Min(value = 10, message = "Minimum check interval must be at least 10 seconds")
        @Max(value = 3600, message = "Minimum check interval must not exceed 3600 seconds")
        int minCheckIntervalSeconds,

        @Min(value = 1, message = "Retention must be at least 1 day")
        int retentionCheckResultsDays,

        @Min(value = 1, message = "Retention must be at least 1 day")
        int retentionAggregatesDays,

        @Min(value = 1, message = "Retention must be at least 1 day")
        int retentionClosedIncidentsDays,

        @Min(value = 1, message = "Retention must be at least 1 day")
        int retentionNotificationsDays
) {}
