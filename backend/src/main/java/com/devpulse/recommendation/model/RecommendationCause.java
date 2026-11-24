package com.devpulse.recommendation.model;

public enum RecommendationCause {
    HTTP_500,
    HTTP_503,
    TIMEOUT,
    HIGH_LATENCY,
    CONNECTION_ERROR,
    HIGH_ERROR_RATE
}
