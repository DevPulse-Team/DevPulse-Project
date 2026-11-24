package com.devpulse.incident.model;

import com.devpulse.recommendation.model.Recommendation;
import jakarta.persistence.*;
import java.io.Serializable;
import java.time.Instant;
import java.util.Objects;
import java.util.UUID;

@Entity
@Table(name = "incident_recommendations")
public class IncidentRecommendation {

    @EmbeddedId
    private IncidentRecommendationId id;

    @ManyToOne(fetch = FetchType.LAZY)
    @MapsId("incidentId")
    @JoinColumn(name = "incident_id")
    private Incident incident;

    @ManyToOne(fetch = FetchType.LAZY)
    @MapsId("recommendationId")
    @JoinColumn(name = "recommendation_id")
    private Recommendation recommendation;

    @Column(name = "attached_at", nullable = false)
    private Instant attachedAt = Instant.now();

    public IncidentRecommendation() {}

    public IncidentRecommendation(Incident incident, Recommendation recommendation) {
        this.incident = incident;
        this.recommendation = recommendation;
        this.id = new IncidentRecommendationId(incident.getId(), recommendation.getId());
    }

    public IncidentRecommendationId getId() {
        return id;
    }

    public void setId(IncidentRecommendationId id) {
        this.id = id;
    }

    public Incident getIncident() {
        return incident;
    }

    public void setIncident(Incident incident) {
        this.incident = incident;
    }

    public Recommendation getRecommendation() {
        return recommendation;
    }

    public void setRecommendation(Recommendation recommendation) {
        this.recommendation = recommendation;
    }

    public Instant getAttachedAt() {
        return attachedAt;
    }

    public void setAttachedAt(Instant attachedAt) {
        this.attachedAt = attachedAt;
    }

    @Embeddable
    public static class IncidentRecommendationId implements Serializable {
        private UUID incidentId;
        private UUID recommendationId;

        public IncidentRecommendationId() {}

        public IncidentRecommendationId(UUID incidentId, UUID recommendationId) {
            this.incidentId = incidentId;
            this.recommendationId = recommendationId;
        }

        public UUID getIncidentId() {
            return incidentId;
        }

        public void setIncidentId(UUID incidentId) {
            this.incidentId = incidentId;
        }

        public UUID getRecommendationId() {
            return recommendationId;
        }

        public void setRecommendationId(UUID recommendationId) {
            this.recommendationId = recommendationId;
        }

        @Override
        public boolean equals(Object o) {
            if (this == o) return true;
            if (o == null || getClass() != o.getClass()) return false;
            IncidentRecommendationId that = (IncidentRecommendationId) o;
            return Objects.equals(incidentId, that.incidentId) && Objects.equals(recommendationId, that.recommendationId);
        }

        @Override
        public int hashCode() {
            return Objects.hash(incidentId, recommendationId);
        }
    }
}
