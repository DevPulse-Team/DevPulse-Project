package com.devpulse.common.response;

import com.fasterxml.jackson.annotation.JsonInclude;

import java.net.URI;
import java.util.List;

@JsonInclude(JsonInclude.Include.NON_NULL)
public record ProblemDetails(
        URI type,
        String title,
        int status,
        String detail,
        URI instance,
        String code,
        String traceId,
        List<FieldErrorDetail> errors
) {
    public record FieldErrorDetail(
            String field,
            String message
    ) {}

    public static ProblemDetails of(
            String title,
            int status,
            String detail,
            String code,
            String traceId,
            String path,
            List<FieldErrorDetail> errors
    ) {
        return new ProblemDetails(
                URI.create("urn:problem-type:" + code.toLowerCase().replace('_', '-')),
                title,
                status,
                detail,
                path != null ? URI.create(path) : null,
                code,
                traceId,
                errors
        );
    }
}
