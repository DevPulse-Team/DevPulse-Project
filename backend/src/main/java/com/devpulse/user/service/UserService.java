package com.devpulse.user.service;

import com.devpulse.auth.model.User;
import com.devpulse.auth.model.UserInvitation;
import com.devpulse.auth.model.UserRole;
import com.devpulse.auth.repository.RefreshTokenRepository;
import com.devpulse.auth.repository.UserInvitationRepository;
import com.devpulse.auth.repository.UserRepository;
import com.devpulse.auth.service.AuthService;
import com.devpulse.common.exception.ApiException;
import com.devpulse.common.exception.ErrorCode;
import com.devpulse.common.response.PageResponse;
import com.devpulse.user.dto.*;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.Duration;
import java.time.Instant;
import java.util.List;
import java.util.UUID;

@Service
@Transactional
public class UserService {

    private final UserRepository userRepository;
    private final UserInvitationRepository invitationRepository;
    private final RefreshTokenRepository refreshTokenRepository;
    private final PasswordEncoder passwordEncoder;
    private final Duration invitationTtl;

    public UserService(
            UserRepository userRepository,
            UserInvitationRepository invitationRepository,
            RefreshTokenRepository refreshTokenRepository,
            PasswordEncoder passwordEncoder,
            @Value("${devpulse.invitation.ttl:P7D}") Duration invitationTtl) {
        this.userRepository = userRepository;
        this.invitationRepository = invitationRepository;
        this.refreshTokenRepository = refreshTokenRepository;
        this.passwordEncoder = passwordEncoder;
        this.invitationTtl = invitationTtl;
    }

    @Transactional(readOnly = true)
    public UserDto getMe(UUID userId) {
        User user = userRepository.findById(userId)
                .orElseThrow(() -> new ApiException(ErrorCode.RESOURCE_NOT_FOUND, "User not found"));
        return UserDto.fromEntity(user);
    }

    public UserDto updateProfile(UUID userId, UpdateProfileRequest request) {
        User user = userRepository.findById(userId)
                .orElseThrow(() -> new ApiException(ErrorCode.RESOURCE_NOT_FOUND, "User not found"));
        user.setDisplayName(request.displayName().trim());
        return UserDto.fromEntity(userRepository.save(user));
    }

    public void changePassword(UUID userId, ChangePasswordRequest request) {
        User user = userRepository.findById(userId)
                .orElseThrow(() -> new ApiException(ErrorCode.RESOURCE_NOT_FOUND, "User not found"));

        if (!passwordEncoder.matches(request.currentPassword(), user.getPasswordHash())) {
            throw new ApiException(ErrorCode.AUTH_INVALID_CREDENTIALS, "Current password is incorrect");
        }

        if (request.newPassword().equalsIgnoreCase(user.getEmail())) {
            throw new ApiException(ErrorCode.VALIDATION_FAILED, "Password cannot be equal to email address");
        }

        user.setPasswordHash(passwordEncoder.encode(request.newPassword()));
        // Invalidate all existing access tokens and revoke refresh tokens
        user.setTokenVersion(user.getTokenVersion() + 1);
        refreshTokenRepository.revokeAllForUser(userId, Instant.now());
        userRepository.save(user);
    }

    @Transactional(readOnly = true)
    public PageResponse<UserDto> listUsers(String q, String roleStr, Boolean enabled, Pageable pageable) {
        UserRole role = null;
        if (roleStr != null && !roleStr.isBlank()) {
            try {
                role = UserRole.valueOf(roleStr.toUpperCase().trim());
            } catch (IllegalArgumentException e) {
                throw new ApiException(ErrorCode.VALIDATION_FAILED, "Invalid role filter: " + roleStr);
            }
        }
        Page<User> page = userRepository.searchUsers(q, role, enabled, pageable);
        List<UserDto> dtos = page.getContent().stream().map(UserDto::fromEntity).toList();
        return new PageResponse<>(dtos, page.getNumber(), page.getSize(), page.getTotalElements(), page.getTotalPages());
    }

    public UserDto adminUpdateUser(UUID adminId, UUID targetUserId, AdminUpdateUserRequest request) {
        User target = userRepository.findById(targetUserId)
                .orElseThrow(() -> new ApiException(ErrorCode.RESOURCE_NOT_FOUND, "User not found"));

        // Protect last ADMIN from demotion or disabling
        if (target.getRole() == UserRole.ADMIN) {
            boolean willDemote = request.role() != null && !request.role().equalsIgnoreCase("ADMIN");
            boolean willDisable = Boolean.FALSE.equals(request.enabled());

            if (willDemote || willDisable) {
                if (target.getId().equals(adminId)) {
                    throw new ApiException(ErrorCode.LAST_ADMIN_PROTECTED, "You cannot demote or disable your own administrator account");
                }
                long adminCount = userRepository.countByRole(UserRole.ADMIN);
                if (adminCount <= 1) {
                    throw new ApiException(ErrorCode.LAST_ADMIN_PROTECTED, "The last administrator account cannot be disabled or demoted");
                }
            }
        }

        boolean shouldBumpToken = false;
        if (request.role() != null && !request.role().isBlank()) {
            UserRole newRole = UserRole.valueOf(request.role().toUpperCase().trim());
            if (newRole != target.getRole()) {
                target.setRole(newRole);
                shouldBumpToken = true;
            }
        }

        if (request.enabled() != null) {
            if (target.isEnabled() != request.enabled()) {
                target.setEnabled(request.enabled());
                shouldBumpToken = true;
            }
        }

        if (shouldBumpToken) {
            target.setTokenVersion(target.getTokenVersion() + 1);
            refreshTokenRepository.revokeAllForUser(targetUserId, Instant.now());
        }

        return UserDto.fromEntity(userRepository.save(target));
    }

    public InvitationDto createInvitation(UUID adminId, InviteUserRequest request, String baseUrl) {
        User admin = userRepository.findById(adminId)
                .orElseThrow(() -> new ApiException(ErrorCode.RESOURCE_NOT_FOUND, "Admin user not found"));

        String email = request.email().toLowerCase().trim();
        if (userRepository.existsByEmailIgnoreCase(email)) {
            throw new ApiException(ErrorCode.EMAIL_ALREADY_REGISTERED, "User with this email already exists");
        }

        if (invitationRepository.existsByEmailIgnoreCaseAndAcceptedAtIsNull(email)) {
            throw new ApiException(ErrorCode.EMAIL_ALREADY_REGISTERED, "An active invitation for this email already exists");
        }

        UserRole role = UserRole.valueOf(request.role().toUpperCase().trim());
        String rawToken = AuthService.generateSecureToken();
        String tokenHash = AuthService.hashToken(rawToken);
        Instant expiresAt = Instant.now().plus(invitationTtl);

        UserInvitation invitation = new UserInvitation(email, role, tokenHash, admin, expiresAt);
        invitation = invitationRepository.save(invitation);

        String inviteLink = (baseUrl != null ? baseUrl.replaceAll("/+$", "") : "http://localhost:4200")
                + "/accept-invitation?token=" + rawToken;

        return new InvitationDto(invitation.getId(), invitation.getEmail(), invitation.getRole().name(), expiresAt, inviteLink);
    }

    @Transactional(readOnly = true)
    public List<InvitationDto> listInvitations() {
        return invitationRepository.findAllPending(Instant.now()).stream()
                .map(i -> new InvitationDto(i.getId(), i.getEmail(), i.getRole().name(), i.getExpiresAt(), null))
                .toList();
    }

    public void revokeInvitation(UUID adminId, UUID invitationId) {
        UserInvitation invitation = invitationRepository.findById(invitationId)
                .orElseThrow(() -> new ApiException(ErrorCode.RESOURCE_NOT_FOUND, "Invitation not found"));
        invitationRepository.delete(invitation);
    }
}
