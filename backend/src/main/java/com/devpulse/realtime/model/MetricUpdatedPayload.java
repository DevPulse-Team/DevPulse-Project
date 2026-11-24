package com.devpulse.realtime.model;

import com.devpulse.check.model.CheckStatus;
import com.devpulse.check.model.ErrorType;

import java.time.Instant;
import java.util.UUID;

public record MetricUpdatedPayload(
        UUID monitorId,
        Instant checkedAt,
        CheckStatus checkStatus,
        Integer latencyMs,
        Integer httpStatus,
        ErrorType errorType
) {}
