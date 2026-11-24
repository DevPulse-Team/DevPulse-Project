package com.devpulse.analytics.dto;

import java.math.BigDecimal;
import java.util.UUID;

public record SlowestMonitorDto(
        UUID monitorId,
        String name,
        BigDecimal p95Ms,
        BigDecimal avgMs,
        int checksCount
) {}
