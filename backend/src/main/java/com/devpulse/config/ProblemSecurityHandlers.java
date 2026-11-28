package com.devpulse.config;

import com.devpulse.common.exception.ErrorCode;
import com.devpulse.common.logging.TraceIdFilter;
import com.devpulse.common.response.ProblemDetails;
import com.fasterxml.jackson.databind.ObjectMapper;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import org.slf4j.MDC;
import org.springframework.security.web.AuthenticationEntryPoint;
import org.springframework.security.web.access.AccessDeniedHandler;
import org.springframework.stereotype.Component;

import java.io.IOException;

/**
 * Writes RFC 9457 bodies for requests rejected by the security filter chain:
 * 401 AUTH_TOKEN_INVALID when unauthenticated, 403 ACCESS_DENIED when the role is insufficient.
 */
@Component
public class ProblemSecurityHandlers {

    private final ObjectMapper objectMapper;

    public ProblemSecurityHandlers(ObjectMapper objectMapper) {
        this.objectMapper = objectMapper;
    }

    public AuthenticationEntryPoint authenticationEntryPoint() {
        return (request, response, ex) -> write(request, response, ErrorCode.AUTH_TOKEN_INVALID, "Authentication is required");
    }

    public AccessDeniedHandler accessDeniedHandler() {
        return (request, response, ex) -> write(request, response, ErrorCode.ACCESS_DENIED, "You do not have permission to perform this action");
    }

    private void write(HttpServletRequest request, HttpServletResponse response, ErrorCode code, String detail) throws IOException {
        ProblemDetails problem = ProblemDetails.of(code.getDefaultTitle(), code.getHttpStatus().value(), detail,
                code.name(), MDC.get(TraceIdFilter.MDC_KEY), request.getRequestURI(), null);
        response.setStatus(code.getHttpStatus().value());
        response.setContentType("application/problem+json");
        objectMapper.writeValue(response.getOutputStream(), problem);
    }
}
