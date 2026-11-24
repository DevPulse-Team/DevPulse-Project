package com.devpulse.settings.dto;

public record UserSettingsDto(
        GeneralSettingsDto general,
        MonitoringSettingsDto monitoring,
        RecommendationSettingsDto recommendations,
        NotificationSettingsDto notifications
) {}
