package com.devpulse.user.controller;

import com.devpulse.auth.security.OwnershipGuard;
import com.devpulse.common.response.PageResponse;
import com.devpulse.user.dto.*;
import com.devpulse.user.service.UserService;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.validation.Valid;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Pageable;
import org.springframework.data.domain.Sort;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.*;

import java.util.List;
import java.util.UUID;

@RestController
@RequestMapping("/api/v1/users")
public class UserController {

    private final UserService userService;
    private final OwnershipGuard ownershipGuard;

    public UserController(UserService userService, OwnershipGuard ownershipGuard) {
        this.userService = userService;
        this.ownershipGuard = ownershipGuard;
    }

    @GetMapping("/me")
    public ResponseEntity<UserDto> getMe() {
        UUID currentUserId = ownershipGuard.requireCurrentUserId();
        return ResponseEntity.ok(userService.getMe(currentUserId));
    }

    @PatchMapping("/me")
    public ResponseEntity<UserDto> updateProfile(@Valid @RequestBody UpdateProfileRequest request) {
        UUID currentUserId = ownershipGuard.requireCurrentUserId();
        return ResponseEntity.ok(userService.updateProfile(currentUserId, request));
    }

    @PostMapping("/me/password")
    public ResponseEntity<Void> changePassword(@Valid @RequestBody ChangePasswordRequest request) {
        UUID currentUserId = ownershipGuard.requireCurrentUserId();
        userService.changePassword(currentUserId, request);
        return ResponseEntity.noContent().build();
    }

    @GetMapping
    @PreAuthorize("hasRole('ADMIN')")
    public ResponseEntity<PageResponse<UserDto>> listUsers(
            @RequestParam(name = "q", required = false) String q,
            @RequestParam(name = "role", required = false) String role,
            @RequestParam(name = "enabled", required = false) Boolean enabled,
            @RequestParam(name = "page", defaultValue = "0") int page,
            @RequestParam(name = "size", defaultValue = "20") int size,
            @RequestParam(name = "sort", defaultValue = "createdAt,desc") String sort) {
        int cappedSize = Math.min(Math.max(1, size), 100);
        Sort sortObj = parseSort(sort);
        Pageable pageable = PageRequest.of(Math.max(0, page), cappedSize, sortObj);

        return ResponseEntity.ok(userService.listUsers(q, role, enabled, pageable));
    }

    @PatchMapping("/{id}")
    @PreAuthorize("hasRole('ADMIN')")
    public ResponseEntity<UserDto> adminUpdateUser(
            @PathVariable("id") UUID targetUserId,
            @RequestBody AdminUpdateUserRequest request) {
        UUID adminId = ownershipGuard.requireCurrentUserId();
        return ResponseEntity.ok(userService.adminUpdateUser(adminId, targetUserId, request));
    }

    @PostMapping("/invitations")
    @PreAuthorize("hasRole('ADMIN')")
    public ResponseEntity<InvitationDto> createInvitation(
            @Valid @RequestBody InviteUserRequest request,
            HttpServletRequest httpRequest) {
        UUID adminId = ownershipGuard.requireCurrentUserId();
        String baseUrl = httpRequest.getHeader("Origin");
        if (baseUrl == null || baseUrl.isBlank()) {
            baseUrl = "http://localhost:4200";
        }
        InvitationDto invitation = userService.createInvitation(adminId, request, baseUrl);
        return ResponseEntity.status(HttpStatus.CREATED).body(invitation);
    }

    @GetMapping("/invitations")
    @PreAuthorize("hasRole('ADMIN')")
    public ResponseEntity<List<InvitationDto>> listInvitations() {
        return ResponseEntity.ok(userService.listInvitations());
    }

    @DeleteMapping("/invitations/{id}")
    @PreAuthorize("hasRole('ADMIN')")
    public ResponseEntity<Void> revokeInvitation(@PathVariable("id") UUID invitationId) {
        UUID adminId = ownershipGuard.requireCurrentUserId();
        userService.revokeInvitation(adminId, invitationId);
        return ResponseEntity.noContent().build();
    }

    private Sort parseSort(String sortParam) {
        String[] parts = sortParam.split(",");
        String property = parts[0].trim();
        Sort.Direction direction = (parts.length > 1 && parts[1].trim().equalsIgnoreCase("asc"))
                ? Sort.Direction.ASC
                : Sort.Direction.DESC;
        // Whitelist safe properties
        if (!List.of("createdAt", "email", "displayName", "role", "enabled", "lastLoginAt").contains(property)) {
            property = "createdAt";
        }
        return Sort.by(direction, property);
    }
}
