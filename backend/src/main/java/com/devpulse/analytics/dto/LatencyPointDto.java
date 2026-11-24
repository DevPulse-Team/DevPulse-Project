package com.devpulse.analytics.dto;

import java.math.BigDecimal;
import java.time.Instant;

public record LatencyPointDto(
        Instant bucketStart,
        BigDecimal avgMs,
        BigDecimal p50Ms,
        BigDecimal p95Ms,
        BigDecimal p99Ms,
        Integer maxMs
) {}
