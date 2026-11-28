package com.devpulse.auth;

import com.devpulse.auth.dto.AcceptInvitationRequest;
import com.devpulse.auth.dto.AuthResponse;
import com.devpulse.auth.dto.LoginRequest;
import com.devpulse.auth.model.RefreshToken;
import com.devpulse.auth.model.User;
import com.devpulse.auth.model.UserInvitation;
import com.devpulse.auth.model.UserRole;
import com.devpulse.auth.repository.RefreshTokenRepository;
import com.devpulse.auth.repository.UserInvitationRepository;
import com.devpulse.auth.repository.UserRepository;
import com.devpulse.auth.security.JwtService;
import com.devpulse.auth.service.AuthService;
import com.devpulse.common.exception.ApiException;
import com.devpulse.common.exception.ErrorCode;
import com.devpulse.settings.repository.UserSettingsRepository;
import com.devpulse.user.dto.UserDto;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.mock.web.MockHttpServletResponse;
import org.springframework.security.crypto.bcrypt.BCryptPasswordEncoder;
import org.springframework.security.crypto.password.PasswordEncoder;

import java.time.Clock;
import java.time.Duration;
import java.time.Instant;
import java.util.Optional;
import java.util.UUID;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.*;

@ExtendWith(MockitoExtension.class)
class AuthServiceTest {

    @Mock
    private UserRepository userRepository;
    @Mock
    private UserInvitationRepository invitationRepository;
    @Mock
    private RefreshTokenRepository refreshTokenRepository;
    @Mock
    private UserSettingsRepository userSettingsRepository;

    private PasswordEncoder passwordEncoder;
    private JwtService jwtService;
    private AuthService authService;

    private User testUser;

    @BeforeEach
    void setUp() {
        passwordEncoder = new BCryptPasswordEncoder(12);
        jwtService = new JwtService("unit-test-signing-secret-of-sufficient-length", Duration.ofMinutes(15), Clock.systemUTC());
        authService = new AuthService(
                userRepository,
                invitationRepository,
                refreshTokenRepository,
                userSettingsRepository,
                jwtService,
                passwordEncoder,
                Duration.ofDays(7),
                Duration.ofMinutes(15),
                5,
                "test"
        );

        testUser = new User("alice@devpulse.io", "Alice Tester", passwordEncoder.encode("ValidPass123!"), UserRole.USER);
        testUser.setId(UUID.randomUUID());
    }

    @Test
    void shouldLoginSuccessfullyWithValidCredentials() {
        when(userRepository.findByEmailIgnoreCase("alice@devpulse.io")).thenReturn(Optional.of(testUser));
        when(userRepository.save(any(User.class))).thenReturn(testUser);
        when(refreshTokenRepository.save(any(RefreshToken.class))).thenAnswer(i -> i.getArgument(0));

        MockHttpServletResponse response = new MockHttpServletResponse();
        AuthResponse authResponse = authService.login(new LoginRequest("alice@devpulse.io", "ValidPass123!"), response, "Mozilla/5.0");

        assertThat(authResponse.accessToken()).isNotBlank();
        assertThat(authResponse.tokenType()).isEqualTo("Bearer");
        assertThat(authResponse.user().email()).isEqualTo("alice@devpulse.io");
        assertThat(response.getCookie("refreshToken")).isNotNull();
    }

    @Test
    void shouldRejectLoginWithWrongPasswordAndIncrementFailures() {
        when(userRepository.findByEmailIgnoreCase("alice@devpulse.io")).thenReturn(Optional.of(testUser));
        when(userRepository.save(any(User.class))).thenReturn(testUser);

        MockHttpServletResponse response = new MockHttpServletResponse();
        assertThatThrownBy(() -> authService.login(new LoginRequest("alice@devpulse.io", "WrongPassword123!"), response, "Mozilla/5.0"))
                .isInstanceOf(ApiException.class)
                .satisfies(ex -> assertThat(((ApiException) ex).getErrorCode()).isEqualTo(ErrorCode.AUTH_INVALID_CREDENTIALS));

        assertThat(testUser.getFailedLoginAttempts()).isEqualTo(1);
    }

    @Test
    void shouldLockAccountAfter5ConsecutiveFailedLogins() {
        testUser.setFailedLoginAttempts(4);
        when(userRepository.findByEmailIgnoreCase("alice@devpulse.io")).thenReturn(Optional.of(testUser));
        when(userRepository.save(any(User.class))).thenReturn(testUser);

        MockHttpServletResponse response = new MockHttpServletResponse();
        assertThatThrownBy(() -> authService.login(new LoginRequest("alice@devpulse.io", "WrongPass123!"), response, "Mozilla/5.0"))
                .isInstanceOf(ApiException.class);

        assertThat(testUser.getFailedLoginAttempts()).isEqualTo(5);
        assertThat(testUser.getLockedUntil()).isNotNull();
        assertThat(testUser.getLockedUntil()).isAfter(Instant.now());
    }

    @Test
    void shouldRejectLoginForLockedAccountEvenWithCorrectPassword() {
        testUser.setLockedUntil(Instant.now().plus(Duration.ofMinutes(10)));
        when(userRepository.findByEmailIgnoreCase("alice@devpulse.io")).thenReturn(Optional.of(testUser));

        MockHttpServletResponse response = new MockHttpServletResponse();
        assertThatThrownBy(() -> authService.login(new LoginRequest("alice@devpulse.io", "ValidPass123!"), response, "Mozilla/5.0"))
                .isInstanceOf(ApiException.class)
                .satisfies(ex -> assertThat(((ApiException) ex).getErrorCode()).isEqualTo(ErrorCode.AUTH_INVALID_CREDENTIALS));
    }

    @Test
    void shouldRotateRefreshTokenSuccessfully() {
        UUID familyId = UUID.randomUUID();
        String rawToken = "my_initial_refresh_token_value_32_chars";
        String tokenHash = AuthService.hashToken(rawToken);

        RefreshToken token = new RefreshToken(testUser, familyId, tokenHash, Instant.now().plus(Duration.ofDays(7)), "TestAgent");
        when(refreshTokenRepository.findByTokenHash(tokenHash)).thenReturn(Optional.of(token));
        when(refreshTokenRepository.save(any(RefreshToken.class))).thenAnswer(i -> i.getArgument(0));

        MockHttpServletResponse response = new MockHttpServletResponse();
        AuthResponse authResponse = authService.refresh(rawToken, response, "TestAgent");

        assertThat(authResponse.accessToken()).isNotBlank();
        assertThat(token.isRevoked()).isTrue();
        assertThat(response.getCookie("refreshToken")).isNotNull();
    }

    @Test
    void shouldRevokeFamilyOnReuseOfRevokedRefreshToken() {
        UUID familyId = UUID.randomUUID();
        String rawToken = "stolen_revoked_token_123456789012345";
        String tokenHash = AuthService.hashToken(rawToken);

        RefreshToken revokedToken = new RefreshToken(testUser, familyId, tokenHash, Instant.now().plus(Duration.ofDays(7)), "Stolen");
        revokedToken.setRevokedAt(Instant.now().minus(Duration.ofHours(1)));

        when(refreshTokenRepository.findByTokenHash(tokenHash)).thenReturn(Optional.of(revokedToken));

        MockHttpServletResponse response = new MockHttpServletResponse();
        assertThatThrownBy(() -> authService.refresh(rawToken, response, "Attacker"))
                .isInstanceOf(ApiException.class)
                .satisfies(ex -> assertThat(((ApiException) ex).getErrorCode()).isEqualTo(ErrorCode.AUTH_TOKEN_INVALID));

        verify(refreshTokenRepository).revokeFamily(eq(familyId), any(Instant.class));
    }
}
