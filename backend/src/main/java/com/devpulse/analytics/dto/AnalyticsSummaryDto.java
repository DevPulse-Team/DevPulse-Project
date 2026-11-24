package com.devpulse.analytics.dto;

import java.math.BigDecimal;

public record AnalyticsSummaryDto(
        long totalMonitors,
        long up,
        long down,
        long degraded,
        long unknown,
        BigDecimal globalUptimePct,
        long activeIncidents,
        long checksCount,
        BigDecimal avgLatencyMs,
        BigDecimal p50LatencyMs,
        BigDecimal p95LatencyMs,
        BigDecimal p99LatencyMs,
        BigDecimal errorRatePct
) {}
