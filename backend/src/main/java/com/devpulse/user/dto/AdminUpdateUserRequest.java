package com.devpulse.user.dto;

public record AdminUpdateUserRequest(
        String role,
        Boolean enabled
) {}
