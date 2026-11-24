package com.devpulse.analytics.dto;

import java.math.BigDecimal;
import java.time.Instant;

public record ErrorRatePointDto(
        Instant bucketStart,
        BigDecimal errorRatePct,
        int failedChecks,
        int totalChecks
) {}
