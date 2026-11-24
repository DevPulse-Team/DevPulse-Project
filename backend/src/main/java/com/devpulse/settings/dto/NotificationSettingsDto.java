package com.devpulse.settings.dto;

public record NotificationSettingsDto(
        boolean email,
        boolean inApp
) {}
