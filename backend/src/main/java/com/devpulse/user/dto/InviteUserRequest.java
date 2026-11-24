package com.devpulse.user.dto;

import jakarta.validation.constraints.Email;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Pattern;

public record InviteUserRequest(
        @NotBlank(message = "Email is required")
        @Email(message = "Email format is invalid")
        String email,

        @NotBlank(message = "Role is required")
        @Pattern(regexp = "ADMIN|USER", message = "Role must be ADMIN or USER")
        String role
) {}
