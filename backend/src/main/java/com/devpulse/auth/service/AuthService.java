package com.devpulse.auth.service;

import com.devpulse.auth.dto.*;
import com.devpulse.auth.model.RefreshToken;
import com.devpulse.auth.model.User;
import com.devpulse.auth.model.UserInvitation;
import com.devpulse.auth.model.UserRole;
import com.devpulse.auth.repository.RefreshTokenRepository;
import com.devpulse.auth.repository.UserInvitationRepository;
import com.devpulse.auth.repository.UserRepository;
import com.devpulse.auth.security.JwtService;
import com.devpulse.common.exception.ApiException;
import com.devpulse.common.exception.ErrorCode;
import com.devpulse.settings.model.UserSettings;
import com.devpulse.settings.repository.UserSettingsRepository;
import com.devpulse.user.dto.UserDto;
import jakarta.servlet.http.Cookie;
import jakarta.servlet.http.HttpServletResponse;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.security.NoSuchAlgorithmException;
import java.security.SecureRandom;
import java.time.Duration;
import java.time.Instant;
import java.util.Base64;
import java.util.HexFormat;
import java.util.UUID;

@Service
@Transactional
public class AuthService {

    private final UserRepository userRepository;
    private final UserInvitationRepository invitationRepository;
    private final RefreshTokenRepository refreshTokenRepository;
    private final UserSettingsRepository userSettingsRepository;
    private final JwtService jwtService;
    private final PasswordEncoder passwordEncoder;
    private final Duration refreshTtl;
    private final Duration lockDuration;
    private final int maxAttempts;
    private final boolean isDevProfile;

    private static final SecureRandom SECURE_RANDOM = new SecureRandom();

    public AuthService(
            UserRepository userRepository,
            UserInvitationRepository invitationRepository,
            RefreshTokenRepository refreshTokenRepository,
            UserSettingsRepository userSettingsRepository,
            JwtService jwtService,
            PasswordEncoder passwordEncoder,
            @Value("${devpulse.security.jwt.refresh-ttl:P7D}") Duration refreshTtl,
            @Value("${devpulse.security.login.lock-duration:PT15M}") Duration lockDuration,
            @Value("${devpulse.security.login.max-attempts:5}") int maxAttempts,
            @Value("${spring.profiles.active:dev}") String activeProfile) {
        this.userRepository = userRepository;
        this.invitationRepository = invitationRepository;
        this.refreshTokenRepository = refreshTokenRepository;
        this.userSettingsRepository = userSettingsRepository;
        this.jwtService = jwtService;
        this.passwordEncoder = passwordEncoder;
        this.refreshTtl = refreshTtl;
        this.lockDuration = lockDuration;
        this.maxAttempts = maxAttempts;
        this.isDevProfile = "dev".equalsIgnoreCase(activeProfile);
    }

    public AuthResponse login(LoginRequest request, HttpServletResponse response, String userAgent) {
        Instant now = Instant.now();
        User user = userRepository.findByEmailIgnoreCase(request.email().trim())
                .orElseThrow(() -> new ApiException(ErrorCode.AUTH_INVALID_CREDENTIALS, "Invalid email or password"));

        // Check account lock
        if (user.getLockedUntil() != null && user.getLockedUntil().isAfter(now)) {
            throw new ApiException(ErrorCode.AUTH_INVALID_CREDENTIALS, "Invalid email or password");
        }

        // Check account enabled
        if (!user.isEnabled()) {
            throw new ApiException(ErrorCode.AUTH_INVALID_CREDENTIALS, "Invalid email or password");
        }

        // Check password
        if (!passwordEncoder.matches(request.password(), user.getPasswordHash())) {
            int attempts = user.getFailedLoginAttempts() + 1;
            user.setFailedLoginAttempts(attempts);
            if (attempts >= maxAttempts) {
                user.setLockedUntil(now.plus(lockDuration));
            }
            userRepository.save(user);
            throw new ApiException(ErrorCode.AUTH_INVALID_CREDENTIALS, "Invalid email or password");
        }

        // Reset failed login attempts on successful login
        user.setFailedLoginAttempts(0);
        user.setLockedUntil(null);
        user.setLastLoginAt(now);
        userRepository.save(user);

        // Generate tokens
        String accessToken = jwtService.generateAccessToken(user);
        UUID familyId = UUID.randomUUID();
        String rawRefreshToken = generateSecureToken();
        String tokenHash = hashToken(rawRefreshToken);

        RefreshToken refreshToken = new RefreshToken(user, familyId, tokenHash, now.plus(refreshTtl), userAgent);
        refreshTokenRepository.save(refreshToken);

        setRefreshTokenCookie(response, rawRefreshToken);

        return new AuthResponse(accessToken, jwtService.getAccessTtl().toSeconds(), UserDto.fromEntity(user));
    }

    public AuthResponse refresh(String rawRefreshToken, HttpServletResponse response, String userAgent) {
        if (rawRefreshToken == null || rawRefreshToken.isBlank()) {
            throw new ApiException(ErrorCode.AUTH_TOKEN_INVALID, "Refresh token is missing");
        }

        Instant now = Instant.now();
        String tokenHash = hashToken(rawRefreshToken);
        RefreshToken currentToken = refreshTokenRepository.findByTokenHash(tokenHash)
                .orElseThrow(() -> new ApiException(ErrorCode.AUTH_TOKEN_INVALID, "Invalid refresh token"));

        // Reuse detection: If token was already revoked, revoke entire family!
        if (currentToken.isRevoked()) {
            refreshTokenRepository.revokeFamily(currentToken.getFamilyId(), now);
            clearRefreshTokenCookie(response);
            throw new ApiException(ErrorCode.AUTH_TOKEN_INVALID, "Revoked refresh token reuse detected");
        }

        if (currentToken.isExpired()) {
            throw new ApiException(ErrorCode.AUTH_TOKEN_EXPIRED, "Refresh token has expired");
        }

        User user = currentToken.getUser();
        if (!user.isEnabled()) {
            throw new ApiException(ErrorCode.AUTH_TOKEN_INVALID, "User account is disabled");
        }

        // Rotate: revoke old token and issue new token in the same family
        currentToken.setRevokedAt(now);
        refreshTokenRepository.save(currentToken);

        String newRawRefreshToken = generateSecureToken();
        String newTokenHash = hashToken(newRawRefreshToken);

        RefreshToken nextToken = new RefreshToken(user, currentToken.getFamilyId(), newTokenHash, now.plus(refreshTtl), userAgent);
        refreshTokenRepository.save(nextToken);

        setRefreshTokenCookie(response, newRawRefreshToken);

        String accessToken = jwtService.generateAccessToken(user);
        return new AuthResponse(accessToken, jwtService.getAccessTtl().toSeconds(), UserDto.fromEntity(user));
    }

    public void logout(String rawRefreshToken, HttpServletResponse response) {
        if (rawRefreshToken != null && !rawRefreshToken.isBlank()) {
            String tokenHash = hashToken(rawRefreshToken);
            refreshTokenRepository.findByTokenHash(tokenHash)
                    .ifPresent(token -> refreshTokenRepository.revokeFamily(token.getFamilyId(), Instant.now()));
        }
        clearRefreshTokenCookie(response);
    }

    @Transactional(readOnly = true)
    public InvitationInfoDto getInvitationInfo(String rawToken) {
        String tokenHash = hashToken(rawToken);
        UserInvitation invitation = invitationRepository.findByTokenHash(tokenHash)
                .orElseThrow(() -> new ApiException(ErrorCode.RESOURCE_NOT_FOUND, "Invitation not found"));

        if (invitation.getAcceptedAt() != null) {
            throw new ApiException(ErrorCode.INVITATION_EXPIRED, "Invitation has already been used");
        }

        if (invitation.getExpiresAt().isBefore(Instant.now())) {
            throw new ApiException(ErrorCode.INVITATION_EXPIRED, "Invitation has expired");
        }

        return new InvitationInfoDto(invitation.getEmail(), invitation.getRole().name(), invitation.getExpiresAt());
    }

    public UserDto register(AcceptInvitationRequest request) {
        Instant now = Instant.now();
        String tokenHash = hashToken(request.token());
        UserInvitation invitation = invitationRepository.findByTokenHash(tokenHash)
                .orElseThrow(() -> new ApiException(ErrorCode.RESOURCE_NOT_FOUND, "Invitation not found"));

        if (invitation.getAcceptedAt() != null) {
            throw new ApiException(ErrorCode.INVITATION_EXPIRED, "Invitation has already been used");
        }

        if (invitation.getExpiresAt().isBefore(now)) {
            throw new ApiException(ErrorCode.INVITATION_EXPIRED, "Invitation has expired");
        }

        if (userRepository.existsByEmailIgnoreCase(invitation.getEmail())) {
            throw new ApiException(ErrorCode.EMAIL_ALREADY_REGISTERED, "Email is already registered");
        }

        // Validate password not equal to email
        if (request.password().equalsIgnoreCase(invitation.getEmail())) {
            throw new ApiException(ErrorCode.VALIDATION_FAILED, "Password cannot be equal to email address");
        }

        // Create new user
        String passwordHash = passwordEncoder.encode(request.password());
        User user = new User(invitation.getEmail(), request.displayName(), passwordHash, invitation.getRole());
        user = userRepository.save(user);

        // Create default settings for user
        UserSettings settings = new UserSettings(user);
        userSettingsRepository.save(settings);

        // Mark invitation accepted
        invitation.setAcceptedAt(now);
        invitationRepository.save(invitation);

        return UserDto.fromEntity(user);
    }

    public static String hashToken(String rawToken) {
        try {
            MessageDigest digest = MessageDigest.getInstance("SHA-256");
            byte[] hash = digest.digest(rawToken.getBytes(StandardCharsets.UTF_8));
            return HexFormat.of().formatHex(hash);
        } catch (NoSuchAlgorithmException e) {
            throw new RuntimeException("SHA-256 algorithm not available", e);
        }
    }

    public static String generateSecureToken() {
        byte[] bytes = new byte[32];
        SECURE_RANDOM.nextBytes(bytes);
        return Base64.getUrlEncoder().withoutPadding().encodeToString(bytes);
    }

    private void setRefreshTokenCookie(HttpServletResponse response, String rawRefreshToken) {
        Cookie cookie = new Cookie("refreshToken", rawRefreshToken);
        cookie.setHttpOnly(true);
        cookie.setSecure(!isDevProfile);
        cookie.setPath("/api/v1/auth");
        cookie.setMaxAge((int) refreshTtl.toSeconds());
        cookie.setAttribute("SameSite", "Strict");
        response.addCookie(cookie);
    }

    private void clearRefreshTokenCookie(HttpServletResponse response) {
        Cookie cookie = new Cookie("refreshToken", "");
        cookie.setHttpOnly(true);
        cookie.setSecure(!isDevProfile);
        cookie.setPath("/api/v1/auth");
        cookie.setMaxAge(0);
        cookie.setAttribute("SameSite", "Strict");
        response.addCookie(cookie);
    }
}
