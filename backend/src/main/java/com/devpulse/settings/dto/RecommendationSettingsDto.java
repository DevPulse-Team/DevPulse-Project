package com.devpulse.settings.dto;

import java.util.List;

public record RecommendationSettingsDto(
        boolean enabled,
        List<String> categories
) {}
