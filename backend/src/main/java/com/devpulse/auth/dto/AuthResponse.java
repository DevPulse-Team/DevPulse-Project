package com.devpulse.auth.dto;

import com.devpulse.user.dto.UserDto;

public record AuthResponse(
        String accessToken,
        String tokenType,
        long expiresInSeconds,
        UserDto user
) {
    public AuthResponse(String accessToken, long expiresInSeconds, UserDto user) {
        this(accessToken, "Bearer", expiresInSeconds, user);
    }
}
