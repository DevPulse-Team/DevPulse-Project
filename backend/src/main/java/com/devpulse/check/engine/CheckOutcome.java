package com.devpulse.check.engine;

import com.devpulse.check.model.CheckStatus;
import com.devpulse.check.model.ErrorType;

import java.time.Instant;
import java.util.UUID;

public record CheckOutcome(
        UUID monitorId,
        Instant checkedAt,
        CheckStatus status,
        Integer httpStatus,
        Integer latencyMs,
        ErrorType errorType,
        String errorMessage,
        int redirectCount
) {}
