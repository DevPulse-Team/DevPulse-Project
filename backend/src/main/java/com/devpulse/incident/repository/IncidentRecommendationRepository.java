package com.devpulse.incident.repository;

import com.devpulse.incident.model.IncidentRecommendation;
import com.devpulse.incident.model.IncidentRecommendation.IncidentRecommendationId;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.util.List;
import java.util.UUID;

public interface IncidentRecommendationRepository extends JpaRepository<IncidentRecommendation, IncidentRecommendationId> {

    @Query("SELECT ir FROM IncidentRecommendation ir JOIN FETCH ir.recommendation WHERE ir.incident.id = :incidentId")
    List<IncidentRecommendation> findByIncidentIdWithRecommendation(@Param("incidentId") UUID incidentId);
}
