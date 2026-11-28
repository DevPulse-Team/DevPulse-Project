package com.devpulse.settings.model;

import org.hibernate.annotations.JdbcTypeCode;
import org.hibernate.type.SqlTypes;
import com.devpulse.auth.model.User;
import jakarta.persistence.*;
import java.time.Instant;
import java.util.UUID;

@Entity
@Table(name = "user_settings")
public class UserSettings {

    @Id
    @Column(name = "user_id")
    private UUID userId;

    @OneToOne(fetch = FetchType.LAZY)
    @MapsId
    @JoinColumn(name = "user_id")
    private User user;

    @Column(nullable = false, length = 5)
    private String theme = "LIGHT";

    @Column(nullable = false, length = 64)
    private String timezone = "UTC";

    @Column(name = "default_interval_seconds", nullable = false)
    private int defaultIntervalSeconds = 60;

    @Column(name = "request_timeout_ms", nullable = false)
    private int requestTimeoutMs = 10000;

    @Column(name = "failure_threshold", nullable = false)
    private int failureThreshold = 3;

    @Column(name = "latency_threshold_ms", nullable = false)
    private int latencyThresholdMs = 1000;

    @Column(name = "automatic_monitoring_enabled", nullable = false)
    private boolean automaticMonitoringEnabled = true;

    @Column(name = "recommendations_enabled", nullable = false)
    private boolean recommendationsEnabled = true;

    @JdbcTypeCode(SqlTypes.JSON)
    @Column(name = "recommendation_categories", nullable = false)
    private String recommendationCategories = "[\"SERVER_ERROR\",\"DEPENDENCY\",\"PERFORMANCE\",\"NETWORK\"]";

    @Column(name = "email_notifications", nullable = false)
    private boolean emailNotifications = false;

    @Column(name = "in_app_notifications", nullable = false)
    private boolean inAppNotifications = true;

    @Column(name = "updated_at", nullable = false)
    private Instant updatedAt = Instant.now();

    public UserSettings() {}

    // The id is derived from the user by @MapsId on persist; assigning it here would make Spring Data
    // treat a new row as existing (merge instead of persist).
    public UserSettings(User user) {
        this.user = user;
    }

    public UUID getUserId() { return userId; }
    public void setUserId(UUID userId) { this.userId = userId; }

    public User getUser() { return user; }
    public void setUser(User user) { this.user = user; }

    public String getTheme() { return theme; }
    public void setTheme(String theme) { this.theme = theme; }

    public String getTimezone() { return timezone; }
    public void setTimezone(String timezone) { this.timezone = timezone; }

    public int getDefaultIntervalSeconds() { return defaultIntervalSeconds; }
    public void setDefaultIntervalSeconds(int defaultIntervalSeconds) { this.defaultIntervalSeconds = defaultIntervalSeconds; }

    public int getRequestTimeoutMs() { return requestTimeoutMs; }
    public void setRequestTimeoutMs(int requestTimeoutMs) { this.requestTimeoutMs = requestTimeoutMs; }

    public int getFailureThreshold() { return failureThreshold; }
    public void setFailureThreshold(int failureThreshold) { this.failureThreshold = failureThreshold; }

    public int getLatencyThresholdMs() { return latencyThresholdMs; }
    public void setLatencyThresholdMs(int latencyThresholdMs) { this.latencyThresholdMs = latencyThresholdMs; }

    public boolean isAutomaticMonitoringEnabled() { return automaticMonitoringEnabled; }
    public void setAutomaticMonitoringEnabled(boolean automaticMonitoringEnabled) { this.automaticMonitoringEnabled = automaticMonitoringEnabled; }

    public boolean isRecommendationsEnabled() { return recommendationsEnabled; }
    public void setRecommendationsEnabled(boolean recommendationsEnabled) { this.recommendationsEnabled = recommendationsEnabled; }

    public String getRecommendationCategories() { return recommendationCategories; }
    public void setRecommendationCategories(String recommendationCategories) { this.recommendationCategories = recommendationCategories; }

    public boolean isEmailNotifications() { return emailNotifications; }
    public void setEmailNotifications(boolean emailNotifications) { this.emailNotifications = emailNotifications; }

    public boolean isInAppNotifications() { return inAppNotifications; }
    public void setInAppNotifications(boolean inAppNotifications) { this.inAppNotifications = inAppNotifications; }

    public Instant getUpdatedAt() { return updatedAt; }
    public void setUpdatedAt(Instant updatedAt) { this.updatedAt = updatedAt; }

    @PrePersist
    @PreUpdate
    public void preUpdate() {
        this.updatedAt = Instant.now();
    }
}
