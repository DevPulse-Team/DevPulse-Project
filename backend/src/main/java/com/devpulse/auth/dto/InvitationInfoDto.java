package com.devpulse.auth.dto;

import java.time.Instant;

public record InvitationInfoDto(
        String email,
        String role,
        Instant expiresAt
) {}
