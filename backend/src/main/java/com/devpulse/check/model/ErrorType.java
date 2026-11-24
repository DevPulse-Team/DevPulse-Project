package com.devpulse.check.model;

public enum ErrorType {
    TIMEOUT,
    CONNECTION_REFUSED,
    DNS_FAILURE,
    SSL_ERROR,
    NETWORK_ERROR,
    TOO_MANY_REDIRECTS,
    UNEXPECTED_STATUS,
    KEYWORD_MISSING,
    BLOCKED_TARGET
}
