package com.devpulse.recommendation.controller;

import com.devpulse.recommendation.dto.RecommendationDto;
import com.devpulse.recommendation.dto.UpdateRecommendationRequest;
import com.devpulse.recommendation.model.RecommendationCategory;
import com.devpulse.recommendation.model.RecommendationCause;
import com.devpulse.recommendation.service.RecommendationService;
import jakarta.validation.Valid;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.*;

import java.util.List;
import java.util.UUID;

@RestController
@RequestMapping("/api/v1/recommendations")
public class RecommendationController {

    private final RecommendationService recommendationService;

    public RecommendationController(RecommendationService recommendationService) {
        this.recommendationService = recommendationService;
    }

    @GetMapping
    public ResponseEntity<List<RecommendationDto>> getRecommendations(
            @RequestParam(required = false) RecommendationCategory category,
            @RequestParam(required = false) RecommendationCause cause
    ) {
        return ResponseEntity.ok(recommendationService.getRecommendations(category, cause));
    }

    @PutMapping("/{id}")
    @PreAuthorize("hasRole('ADMIN')")
    public ResponseEntity<RecommendationDto> updateRecommendation(
            @PathVariable UUID id,
            @Valid @RequestBody UpdateRecommendationRequest request
    ) {
        return ResponseEntity.ok(recommendationService.updateRecommendation(id, request));
    }
}
