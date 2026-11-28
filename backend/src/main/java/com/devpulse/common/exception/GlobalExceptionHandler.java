package com.devpulse.common.exception;

import com.devpulse.common.response.ProblemDetails;
import jakarta.servlet.http.HttpServletRequest;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.slf4j.MDC;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.http.converter.HttpMessageNotReadableException;
import org.springframework.security.access.AccessDeniedException;
import org.springframework.security.core.AuthenticationException;
import org.springframework.validation.FieldError;
import org.springframework.web.bind.MethodArgumentNotValidException;
import org.springframework.web.bind.annotation.ExceptionHandler;
import org.springframework.web.bind.annotation.RestControllerAdvice;
import org.springframework.web.method.annotation.MethodArgumentTypeMismatchException;

import java.util.ArrayList;
import java.util.List;

@RestControllerAdvice
public class GlobalExceptionHandler {

    private static final Logger log = LoggerFactory.getLogger(GlobalExceptionHandler.class);
    private static final MediaType PROBLEM_JSON = MediaType.parseMediaType("application/problem+json");

    @ExceptionHandler(ApiException.class)
    public ResponseEntity<ProblemDetails> handleApiException(ApiException ex, HttpServletRequest request) {
        String traceId = getTraceId();
        log.warn("API Exception [{}]: {} (traceId: {})", ex.getErrorCode(), ex.getMessage(), traceId);

        List<ProblemDetails.FieldErrorDetail> fieldErrors = ex.getErrors().stream()
                .map(e -> new ProblemDetails.FieldErrorDetail(e.field(), e.message()))
                .toList();

        ProblemDetails problem = ProblemDetails.of(
                ex.getErrorCode().getDefaultTitle(),
                ex.getHttpStatus().value(),
                ex.getMessage(),
                ex.getErrorCode().name(),
                traceId,
                request.getRequestURI(),
                fieldErrors.isEmpty() ? null : fieldErrors
        );

        return ResponseEntity.status(ex.getHttpStatus()).contentType(PROBLEM_JSON).body(problem);
    }

    @ExceptionHandler(MethodArgumentNotValidException.class)
    public ResponseEntity<ProblemDetails> handleValidationException(MethodArgumentNotValidException ex, HttpServletRequest request) {
        String traceId = getTraceId();
        List<ProblemDetails.FieldErrorDetail> fieldErrors = new ArrayList<>();
        for (FieldError error : ex.getBindingResult().getFieldErrors()) {
            fieldErrors.add(new ProblemDetails.FieldErrorDetail(error.getField(), error.getDefaultMessage()));
        }

        // A target rejected only by @SafeUrl is reported with the contract's dedicated code (422 URL_NOT_ALLOWED).
        boolean onlyUnsafeUrl = !ex.getBindingResult().getFieldErrors().isEmpty()
                && ex.getBindingResult().getGlobalErrorCount() == 0
                && ex.getBindingResult().getFieldErrors().stream().allMatch(e -> "SafeUrl".equals(e.getCode()));
        ErrorCode code = onlyUnsafeUrl ? ErrorCode.URL_NOT_ALLOWED : ErrorCode.VALIDATION_FAILED;
        String detail = onlyUnsafeUrl ? "Target not allowed" : "Request validation failed. Please correct the highlighted errors.";

        ProblemDetails problem = ProblemDetails.of(
                code.getDefaultTitle(),
                code.getHttpStatus().value(),
                detail,
                code.name(),
                traceId,
                request.getRequestURI(),
                fieldErrors
        );

        return ResponseEntity.status(code.getHttpStatus()).contentType(PROBLEM_JSON).body(problem);
    }

    @ExceptionHandler(HttpMessageNotReadableException.class)
    public ResponseEntity<ProblemDetails> handleMessageNotReadable(HttpMessageNotReadableException ex, HttpServletRequest request) {
        String traceId = getTraceId();
        ProblemDetails problem = ProblemDetails.of(
                ErrorCode.VALIDATION_FAILED.getDefaultTitle(),
                HttpStatus.BAD_REQUEST.value(),
                "Malformed JSON request or invalid property types",
                ErrorCode.VALIDATION_FAILED.name(),
                traceId,
                request.getRequestURI(),
                null
        );

        return ResponseEntity.badRequest().contentType(PROBLEM_JSON).body(problem);
    }

    @ExceptionHandler(org.springframework.orm.ObjectOptimisticLockingFailureException.class)
    public ResponseEntity<ProblemDetails> handleOptimisticLock(org.springframework.orm.ObjectOptimisticLockingFailureException ex, HttpServletRequest request) {
        ProblemDetails problem = ProblemDetails.of(
                ErrorCode.OPTIMISTIC_LOCK_CONFLICT.getDefaultTitle(),
                HttpStatus.CONFLICT.value(),
                "This resource was changed by someone else. Reload it and apply your changes again.",
                ErrorCode.OPTIMISTIC_LOCK_CONFLICT.name(),
                getTraceId(),
                request.getRequestURI(),
                null
        );
        return ResponseEntity.status(HttpStatus.CONFLICT).contentType(PROBLEM_JSON).body(problem);
    }

    @ExceptionHandler(MethodArgumentTypeMismatchException.class)
    public ResponseEntity<ProblemDetails> handleTypeMismatch(MethodArgumentTypeMismatchException ex, HttpServletRequest request) {
        String traceId = getTraceId();
        ProblemDetails problem = ProblemDetails.of(
                ErrorCode.VALIDATION_FAILED.getDefaultTitle(),
                HttpStatus.BAD_REQUEST.value(),
                "Invalid parameter value for '" + ex.getName() + "'",
                ErrorCode.VALIDATION_FAILED.name(),
                traceId,
                request.getRequestURI(),
                null
        );

        return ResponseEntity.badRequest().contentType(PROBLEM_JSON).body(problem);
    }

    @ExceptionHandler(AuthenticationException.class)
    public ResponseEntity<ProblemDetails> handleAuthenticationException(AuthenticationException ex, HttpServletRequest request) {
        String traceId = getTraceId();
        ProblemDetails problem = ProblemDetails.of(
                ErrorCode.AUTH_INVALID_CREDENTIALS.getDefaultTitle(),
                HttpStatus.UNAUTHORIZED.value(),
                "Authentication failed",
                ErrorCode.AUTH_INVALID_CREDENTIALS.name(),
                traceId,
                request.getRequestURI(),
                null
        );

        return ResponseEntity.status(HttpStatus.UNAUTHORIZED).contentType(PROBLEM_JSON).body(problem);
    }

    @ExceptionHandler(AccessDeniedException.class)
    public ResponseEntity<ProblemDetails> handleAccessDenied(AccessDeniedException ex, HttpServletRequest request) {
        String traceId = getTraceId();
        ProblemDetails problem = ProblemDetails.of(
                ErrorCode.ACCESS_DENIED.getDefaultTitle(),
                HttpStatus.FORBIDDEN.value(),
                "Access is denied for this action",
                ErrorCode.ACCESS_DENIED.name(),
                traceId,
                request.getRequestURI(),
                null
        );

        return ResponseEntity.status(HttpStatus.FORBIDDEN).contentType(PROBLEM_JSON).body(problem);
    }

    @ExceptionHandler(Exception.class)
    public ResponseEntity<ProblemDetails> handleGenericException(Exception ex, HttpServletRequest request) {
        String traceId = getTraceId();
        log.error("Unhandled server exception (traceId: {}): {}", traceId, ex.getMessage(), ex);

        ProblemDetails problem = ProblemDetails.of(
                ErrorCode.INTERNAL_ERROR.getDefaultTitle(),
                HttpStatus.INTERNAL_SERVER_ERROR.value(),
                "An unexpected server error occurred. Reference ID: " + traceId,
                ErrorCode.INTERNAL_ERROR.name(),
                traceId,
                request.getRequestURI(),
                null
        );

        return ResponseEntity.status(HttpStatus.INTERNAL_SERVER_ERROR).contentType(PROBLEM_JSON).body(problem);
    }

    private String getTraceId() {
        String traceId = MDC.get("traceId");
        return (traceId != null && !traceId.isBlank()) ? traceId : "sys-" + System.currentTimeMillis();
    }
}
