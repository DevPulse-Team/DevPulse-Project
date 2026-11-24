package com.devpulse.check.dto;

import com.devpulse.check.model.CheckResult;
import com.devpulse.check.model.CheckStatus;
import com.devpulse.check.model.ErrorType;

import java.time.Instant;

public record CheckResultDto(
        Long id,
        Instant checkedAt,
        CheckStatus status,
        Integer httpStatus,
        Integer latencyMs,
        ErrorType errorType,
        String errorMessage,
        int redirectCount
) {
    public static CheckResultDto from(CheckResult r) {
        return new CheckResultDto(
                r.getId(),
                r.getCheckedAt(),
                r.getStatus(),
                r.getHttpStatus(),
                r.getLatencyMs(),
                r.getErrorType(),
                r.getErrorMessage(),
                r.getRedirectCount()
        );
    }
}
