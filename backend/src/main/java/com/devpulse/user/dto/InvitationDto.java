package com.devpulse.user.dto;

import java.time.Instant;
import java.util.UUID;

public record InvitationDto(
        UUID id,
        String email,
        String role,
        Instant expiresAt,
        String inviteLink
) {}
