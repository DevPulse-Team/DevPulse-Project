package com.devpulse.settings.dto;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Pattern;

public record GeneralSettingsDto(
        @NotBlank(message = "Theme is required")
        @Pattern(regexp = "LIGHT|DARK", message = "Theme must be LIGHT or DARK")
        String theme,

        @NotBlank(message = "Timezone is required")
        String timezone
) {}
