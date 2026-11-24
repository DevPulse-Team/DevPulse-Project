package com.devpulse.common.exception;

import com.devpulse.common.response.ProblemDetails;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.slf4j.MDC;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.mock.web.MockHttpServletRequest;

import java.util.List;

import static org.assertj.core.api.Assertions.assertThat;

class GlobalExceptionHandlerTest {

    private GlobalExceptionHandler exceptionHandler;
    private MockHttpServletRequest request;

    @BeforeEach
    void setUp() {
        exceptionHandler = new GlobalExceptionHandler();
        request = new MockHttpServletRequest();
        request.setRequestURI("/api/v1/test");
        MDC.put("traceId", "test-trace-12345");
    }

    @Test
    void shouldMapApiExceptionToRfc9457ProblemDetails() {
        ApiException ex = new ApiException(ErrorCode.URL_NOT_ALLOWED, "The target URL resolves to a forbidden private network IP");
        ResponseEntity<ProblemDetails> response = exceptionHandler.handleApiException(ex, request);

        assertThat(response.getStatusCode()).isEqualTo(HttpStatus.UNPROCESSABLE_ENTITY);
        assertThat(response.getHeaders().getContentType().toString()).contains("application/problem+json");

        ProblemDetails body = response.getBody();
        assertThat(body).isNotNull();
        assertThat(body.title()).isEqualTo("Target URL or resolved IP address is not allowed");
        assertThat(body.status()).isEqualTo(422);
        assertThat(body.detail()).isEqualTo("The target URL resolves to a forbidden private network IP");
        assertThat(body.code()).isEqualTo("URL_NOT_ALLOWED");
        assertThat(body.traceId()).isEqualTo("test-trace-12345");
        assertThat(body.instance().toString()).isEqualTo("/api/v1/test");
    }

    @Test
    void shouldHandleValidationErrorsWithFieldDetails() {
        ApiException.FieldError fieldError = new ApiException.FieldError("url", "URL cannot point to localhost");
        ApiException ex = new ApiException(ErrorCode.VALIDATION_FAILED, "Validation failed", List.of(fieldError));

        ResponseEntity<ProblemDetails> response = exceptionHandler.handleApiException(ex, request);

        assertThat(response.getStatusCode()).isEqualTo(HttpStatus.BAD_REQUEST);
        ProblemDetails body = response.getBody();
        assertThat(body).isNotNull();
        assertThat(body.errors()).hasSize(1);
        assertThat(body.errors().get(0).field()).isEqualTo("url");
        assertThat(body.errors().get(0).message()).isEqualTo("URL cannot point to localhost");
    }

    @Test
    void shouldHandleGenericExceptionsWithoutStackLeakage() {
        NullPointerException npe = new NullPointerException("Secret connection string leaked");
        ResponseEntity<ProblemDetails> response = exceptionHandler.handleGenericException(npe, request);

        assertThat(response.getStatusCode()).isEqualTo(HttpStatus.INTERNAL_SERVER_ERROR);
        ProblemDetails body = response.getBody();
        assertThat(body).isNotNull();
        assertThat(body.code()).isEqualTo("INTERNAL_ERROR");
        assertThat(body.detail()).doesNotContain("Secret connection string leaked");
        assertThat(body.detail()).contains("An unexpected server error occurred");
        assertThat(body.traceId()).isEqualTo("test-trace-12345");
    }
}
