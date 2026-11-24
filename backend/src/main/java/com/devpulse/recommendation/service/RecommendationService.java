package com.devpulse.recommendation.service;

import com.devpulse.common.exception.ResourceNotFoundException;
import com.devpulse.recommendation.dto.RecommendationDto;
import com.devpulse.recommendation.dto.UpdateRecommendationRequest;
import com.devpulse.recommendation.model.Recommendation;
import com.devpulse.recommendation.model.RecommendationCategory;
import com.devpulse.recommendation.model.RecommendationCause;
import com.devpulse.recommendation.repository.RecommendationRepository;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.List;
import java.util.UUID;

@Service
@Transactional
public class RecommendationService {

    private final RecommendationRepository recommendationRepository;

    public RecommendationService(RecommendationRepository recommendationRepository) {
        this.recommendationRepository = recommendationRepository;
    }

    @Transactional(readOnly = true)
    public List<RecommendationDto> getRecommendations(RecommendationCategory category, RecommendationCause cause) {
        return recommendationRepository.findAllFiltered(category, cause)
                .stream()
                .map(RecommendationDto::from)
                .toList();
    }

    public RecommendationDto updateRecommendation(UUID id, UpdateRecommendationRequest request) {
        Recommendation rec = recommendationRepository.findById(id)
                .orElseThrow(() -> new ResourceNotFoundException("Recommendation not found"));

        rec.setTitle(request.title().trim());
        rec.setBody(request.body().trim());
        rec.setEnabled(request.enabled());

        return RecommendationDto.from(recommendationRepository.save(rec));
    }
}
