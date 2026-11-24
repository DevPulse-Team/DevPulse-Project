package com.devpulse.auth.security;

import com.devpulse.auth.model.UserRole;
import com.devpulse.common.exception.ApiException;
import com.devpulse.common.exception.ErrorCode;
import org.springframework.security.core.Authentication;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.stereotype.Component;

import java.util.UUID;

@Component
public class OwnershipGuard {

    public UserPrincipal requireCurrentUser() {
        Authentication auth = SecurityContextHolder.getContext().getAuthentication();
        if (auth == null || !auth.isAuthenticated() || !(auth.getPrincipal() instanceof UserPrincipal principal)) {
            throw new ApiException(ErrorCode.AUTH_TOKEN_INVALID, "User is not authenticated");
        }
        return principal;
    }

    public UUID requireCurrentUserId() {
        return requireCurrentUser().getId();
    }

    public void checkOwnership(UUID resourceOwnerId) {
        UserPrincipal current = requireCurrentUser();
        // ADMIN scope=all can view, but for modifications owner must match
        if (!current.getId().equals(resourceOwnerId)) {
            // Master prompt: foreign resource returns 404 to prevent resource enumeration
            throw new ApiException(ErrorCode.RESOURCE_NOT_FOUND, "Resource not found");
        }
    }

    public boolean isAdmin() {
        UserPrincipal current = requireCurrentUser();
        return current.getRole() == UserRole.ADMIN;
    }
}
