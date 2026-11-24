package com.devpulse.alert.dto;

import com.devpulse.alert.model.Severity;
import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotNull;

import java.math.BigDecimal;

public record UpdateAlertRuleRequest(
        BigDecimal thresholdValue,
        @Min(1) @Max(1440) Integer windowMinutes,
        @Min(1) @Max(1000) Integer minSamples,
        @NotNull Severity severity,
        @Min(0) @Max(86400) int cooldownSeconds,
        boolean enabled
) {}
