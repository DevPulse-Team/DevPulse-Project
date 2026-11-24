package com.devpulse.incident.model;

public enum IncidentCause {
    HTTP_500,
    HTTP_503,
    HTTP_ERROR,
    TIMEOUT,
    CONNECTION_ERROR,
    KEYWORD_MISSING,
    BLOCKED_TARGET,
    HIGH_LATENCY,
    HIGH_ERROR_RATE
}
