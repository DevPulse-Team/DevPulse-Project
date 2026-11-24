package com.devpulse.common.exception;

import org.springframework.http.HttpStatus;

import java.util.Collections;
import java.util.List;

public class ApiException extends RuntimeException {
    private final ErrorCode errorCode;
    private final List<FieldError> errors;

    public record FieldError(String field, String message) {}

    public ApiException(ErrorCode errorCode) {
        super(errorCode.getDefaultTitle());
        this.errorCode = errorCode;
        this.errors = Collections.emptyList();
    }

    public ApiException(ErrorCode errorCode, String detail) {
        super(detail);
        this.errorCode = errorCode;
        this.errors = Collections.emptyList();
    }

    public ApiException(ErrorCode errorCode, String detail, List<FieldError> errors) {
        super(detail);
        this.errorCode = errorCode;
        this.errors = errors != null ? errors : Collections.emptyList();
    }

    public ErrorCode getErrorCode() {
        return errorCode;
    }

    public HttpStatus getHttpStatus() {
        return errorCode.getHttpStatus();
    }

    public List<FieldError> getErrors() {
        return errors;
    }
}
