package com.devpulse.common.exception;

import org.springframework.http.HttpStatus;

public enum ErrorCode {
    VALIDATION_FAILED(HttpStatus.BAD_REQUEST, "Validation failed"),
    AUTH_INVALID_CREDENTIALS(HttpStatus.UNAUTHORIZED, "Invalid email or password"),
    AUTH_TOKEN_EXPIRED(HttpStatus.UNAUTHORIZED, "Authentication token has expired"),
    AUTH_TOKEN_INVALID(HttpStatus.UNAUTHORIZED, "Authentication token is invalid"),
    ACCESS_DENIED(HttpStatus.FORBIDDEN, "Access denied"),
    RESOURCE_NOT_FOUND(HttpStatus.NOT_FOUND, "Resource not found"),
    EMAIL_ALREADY_REGISTERED(HttpStatus.CONFLICT, "Email address is already registered"),
    MONITOR_NAME_EXISTS(HttpStatus.CONFLICT, "A monitor with this name already exists"),
    INVALID_STATE_TRANSITION(HttpStatus.CONFLICT, "Invalid state transition requested"),
    LAST_ADMIN_PROTECTED(HttpStatus.CONFLICT, "The last administrator account cannot be disabled or demoted"),
    OPTIMISTIC_LOCK_CONFLICT(HttpStatus.CONFLICT, "Resource was modified by another transaction"),
    INVITATION_EXPIRED(HttpStatus.GONE, "Invitation link has expired or has already been used"),
    URL_NOT_ALLOWED(HttpStatus.UNPROCESSABLE_ENTITY, "Target URL or resolved IP address is not allowed"),
    MONITOR_LIMIT_REACHED(HttpStatus.UNPROCESSABLE_ENTITY, "Monitor limit reached for this account"),
    TOO_MANY_REQUESTS(HttpStatus.TOO_MANY_REQUESTS, "Too many requests. Please try again later"),
    INTERNAL_ERROR(HttpStatus.INTERNAL_SERVER_ERROR, "An internal server error occurred");

    private final HttpStatus httpStatus;
    private final String defaultTitle;

    ErrorCode(HttpStatus httpStatus, String defaultTitle) {
        this.httpStatus = httpStatus;
        this.defaultTitle = defaultTitle;
    }

    public HttpStatus getHttpStatus() {
        return httpStatus;
    }

    public String getDefaultTitle() {
        return defaultTitle;
    }
}
