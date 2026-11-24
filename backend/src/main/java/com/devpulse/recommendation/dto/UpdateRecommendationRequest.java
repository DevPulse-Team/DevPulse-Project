package com.devpulse.recommendation.dto;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;

public record UpdateRecommendationRequest(
        @NotBlank(message = "Title is required")
        @Size(max = 150, message = "Title cannot exceed 150 characters")
        String title,

        @NotBlank(message = "Body is required")
        @Size(max = 2000, message = "Body cannot exceed 2000 characters")
        String body,

        @NotNull(message = "Enabled flag is required")
        Boolean enabled
) {}
