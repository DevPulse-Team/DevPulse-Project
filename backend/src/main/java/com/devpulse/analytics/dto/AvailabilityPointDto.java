package com.devpulse.analytics.dto;

import java.math.BigDecimal;
import java.time.Instant;

public record AvailabilityPointDto(
        Instant bucketStart,
        BigDecimal availabilityPct,
        int totalChecks
) {}
