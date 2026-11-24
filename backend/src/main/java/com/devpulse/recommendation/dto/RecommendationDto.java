package com.devpulse.recommendation.dto;

import com.devpulse.recommendation.model.Recommendation;
import com.devpulse.recommendation.model.RecommendationCategory;
import com.devpulse.recommendation.model.RecommendationCause;

import java.util.UUID;

public record RecommendationDto(
        UUID id,
        String code,
        RecommendationCause cause,
        RecommendationCategory category,
        String title,
        String body,
        boolean enabled
) {
    public static RecommendationDto from(Recommendation r) {
        return new RecommendationDto(
                r.getId(),
                r.getCode(),
                r.getCause(),
                r.getCategory(),
                r.getTitle(),
                r.getBody(),
                r.isEnabled()
        );
    }
}
