package com.devpulse.recommendation.repository;

import com.devpulse.recommendation.model.Recommendation;
import com.devpulse.recommendation.model.RecommendationCategory;
import com.devpulse.recommendation.model.RecommendationCause;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import org.springframework.stereotype.Repository;

import java.util.List;
import java.util.Optional;
import java.util.UUID;

@Repository
public interface RecommendationRepository extends JpaRepository<Recommendation, UUID> {

    Optional<Recommendation> findByCode(String code);

    Optional<Recommendation> findFirstByCauseAndEnabledTrue(RecommendationCause cause);

    List<Recommendation> findByCauseAndEnabledTrue(RecommendationCause cause);

    @Query("SELECT r FROM Recommendation r WHERE " +
           "(:category IS NULL OR r.category = :category) AND " +
           "(:cause IS NULL OR r.cause = :cause)")
    List<Recommendation> findAllFiltered(
            @Param("category") RecommendationCategory category,
            @Param("cause") RecommendationCause cause
    );
}
