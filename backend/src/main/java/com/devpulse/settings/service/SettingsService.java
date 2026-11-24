package com.devpulse.settings.service;

import com.devpulse.auth.model.User;
import com.devpulse.auth.repository.UserRepository;
import com.devpulse.common.exception.ApiException;
import com.devpulse.common.exception.ErrorCode;
import com.devpulse.settings.dto.*;
import com.devpulse.settings.model.SystemSetting;
import com.devpulse.settings.model.UserSettings;
import com.devpulse.settings.repository.SystemSettingRepository;
import com.devpulse.settings.repository.UserSettingsRepository;
import com.fasterxml.jackson.core.JsonProcessingException;
import com.fasterxml.jackson.core.type.TypeReference;
import com.fasterxml.jackson.databind.ObjectMapper;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.ZoneId;
import java.util.List;
import java.util.UUID;

@Service
@Transactional
public class SettingsService {

    private final UserSettingsRepository userSettingsRepository;
    private final SystemSettingRepository systemSettingRepository;
    private final UserRepository userRepository;
    private final ObjectMapper objectMapper;

    public SettingsService(
            UserSettingsRepository userSettingsRepository,
            SystemSettingRepository systemSettingRepository,
            UserRepository userRepository,
            ObjectMapper objectMapper) {
        this.userSettingsRepository = userSettingsRepository;
        this.systemSettingRepository = systemSettingRepository;
        this.userRepository = userRepository;
        this.objectMapper = objectMapper;
    }

    @Transactional(readOnly = true)
    public UserSettingsDto getUserSettings(UUID userId) {
        UserSettings s = userSettingsRepository.findById(userId)
                .orElseGet(() -> createDefaultSettingsForUser(userId));

        List<String> categories = parseCategories(s.getRecommendationCategories());

        return new UserSettingsDto(
                new GeneralSettingsDto(s.getTheme(), s.getTimezone()),
                new MonitoringSettingsDto(
                        s.getDefaultIntervalSeconds(),
                        s.getRequestTimeoutMs(),
                        s.getFailureThreshold(),
                        s.getLatencyThresholdMs(),
                        s.isAutomaticMonitoringEnabled()
                ),
                new RecommendationSettingsDto(s.isRecommendationsEnabled(), categories),
                new NotificationSettingsDto(s.isEmailNotifications(), s.isInAppNotifications())
        );
    }

    public GeneralSettingsDto updateGeneralSettings(UUID userId, GeneralSettingsDto request) {
        // Validate timezone
        try {
            ZoneId.of(request.timezone());
        } catch (Exception e) {
            throw new ApiException(ErrorCode.VALIDATION_FAILED, "Invalid timezone ID: " + request.timezone());
        }

        UserSettings s = userSettingsRepository.findById(userId)
                .orElseGet(() -> createDefaultSettingsForUser(userId));
        s.setTheme(request.theme().toUpperCase().trim());
        s.setTimezone(request.timezone().trim());
        userSettingsRepository.save(s);
        return new GeneralSettingsDto(s.getTheme(), s.getTimezone());
    }

    public MonitoringSettingsDto updateMonitoringSettings(UUID userId, MonitoringSettingsDto request) {
        int minInterval = getSystemMinimumIntervalSeconds();
        if (request.defaultIntervalSeconds() < minInterval) {
            throw new ApiException(ErrorCode.VALIDATION_FAILED,
                    "Interval must be at least the system minimum of " + minInterval + " seconds");
        }
        if (request.requestTimeoutMs() >= (request.defaultIntervalSeconds() * 1000L)) {
            throw new ApiException(ErrorCode.VALIDATION_FAILED, "Timeout must be less than interval");
        }

        UserSettings s = userSettingsRepository.findById(userId)
                .orElseGet(() -> createDefaultSettingsForUser(userId));
        s.setDefaultIntervalSeconds(request.defaultIntervalSeconds());
        s.setRequestTimeoutMs(request.requestTimeoutMs());
        s.setFailureThreshold(request.failureThreshold());
        s.setLatencyThresholdMs(request.latencyThresholdMs());
        s.setAutomaticMonitoringEnabled(request.automaticMonitoringEnabled());
        userSettingsRepository.save(s);

        return new MonitoringSettingsDto(
                s.getDefaultIntervalSeconds(),
                s.getRequestTimeoutMs(),
                s.getFailureThreshold(),
                s.getLatencyThresholdMs(),
                s.isAutomaticMonitoringEnabled()
        );
    }

    public RecommendationSettingsDto updateRecommendationSettings(UUID userId, RecommendationSettingsDto request) {
        UserSettings s = userSettingsRepository.findById(userId)
                .orElseGet(() -> createDefaultSettingsForUser(userId));
        s.setRecommendationsEnabled(request.enabled());

        try {
            s.setRecommendationCategories(objectMapper.writeValueAsString(request.categories()));
        } catch (JsonProcessingException e) {
            throw new ApiException(ErrorCode.VALIDATION_FAILED, "Invalid categories JSON format");
        }

        userSettingsRepository.save(s);
        return new RecommendationSettingsDto(s.isRecommendationsEnabled(), request.categories());
    }

    public NotificationSettingsDto updateNotificationSettings(UUID userId, NotificationSettingsDto request) {
        UserSettings s = userSettingsRepository.findById(userId)
                .orElseGet(() -> createDefaultSettingsForUser(userId));
        s.setEmailNotifications(request.email());
        s.setInAppNotifications(request.inApp());
        userSettingsRepository.save(s);
        return new NotificationSettingsDto(s.isEmailNotifications(), s.isInAppNotifications());
    }

    @Transactional(readOnly = true)
    public SystemSettingsDto getSystemSettings() {
        int minInterval = getIntSetting("monitoring.min_interval_seconds", 30);
        int retChecks = getIntSetting("retention.check_results_days", 30);
        int retAggs = getIntSetting("retention.aggregates_days", 365);
        int retIncidents = getIntSetting("retention.closed_incidents_days", 365);
        int retNotifications = getIntSetting("retention.notifications_days", 90);

        return new SystemSettingsDto(minInterval, retChecks, retAggs, retIncidents, retNotifications);
    }

    public SystemSettingsDto updateSystemSettings(UUID adminId, SystemSettingsDto request) {
        User admin = userRepository.findById(adminId)
                .orElseThrow(() -> new ApiException(ErrorCode.RESOURCE_NOT_FOUND, "Admin not found"));

        saveSetting("monitoring.min_interval_seconds", String.valueOf(request.minCheckIntervalSeconds()), admin);
        saveSetting("retention.check_results_days", String.valueOf(request.retentionCheckResultsDays()), admin);
        saveSetting("retention.aggregates_days", String.valueOf(request.retentionAggregatesDays()), admin);
        saveSetting("retention.closed_incidents_days", String.valueOf(request.retentionClosedIncidentsDays()), admin);
        saveSetting("retention.notifications_days", String.valueOf(request.retentionNotificationsDays()), admin);

        return request;
    }

    public int getSystemMinimumIntervalSeconds() {
        return getIntSetting("monitoring.min_interval_seconds", 30);
    }

    public int getSystemMinIntervalSeconds() {
        return getSystemMinimumIntervalSeconds();
    }

    public int getRetentionCheckResultsDays() {
        return getIntSetting("retention.check_results_days", 30);
    }

    public int getRetentionAggregatesDays() {
        return getIntSetting("retention.aggregates_days", 365);
    }

    private UserSettings createDefaultSettingsForUser(UUID userId) {
        User user = userRepository.findById(userId)
                .orElseThrow(() -> new ApiException(ErrorCode.RESOURCE_NOT_FOUND, "User not found"));
        UserSettings settings = new UserSettings(user);
        return userSettingsRepository.save(settings);
    }

    private int getIntSetting(String key, int defaultValue) {
        return systemSettingRepository.findById(key)
                .map(s -> {
                    try { return Integer.parseInt(s.getValue()); }
                    catch (NumberFormatException e) { return defaultValue; }
                })
                .orElse(defaultValue);
    }

    private void saveSetting(String key, String value, User admin) {
        SystemSetting setting = systemSettingRepository.findById(key)
                .orElse(new SystemSetting(key, value));
        setting.setValue(value);
        setting.setUpdatedBy(admin);
        systemSettingRepository.save(setting);
    }

    private List<String> parseCategories(String json) {
        try {
            return objectMapper.readValue(json, new TypeReference<List<String>>() {});
        } catch (Exception e) {
            return List.of("SERVER_ERROR", "DEPENDENCY", "PERFORMANCE", "NETWORK");
        }
    }
}
