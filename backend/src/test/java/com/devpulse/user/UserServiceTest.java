package com.devpulse.user;

import com.devpulse.auth.model.User;
import com.devpulse.auth.model.UserRole;
import com.devpulse.auth.repository.RefreshTokenRepository;
import com.devpulse.auth.repository.UserInvitationRepository;
import com.devpulse.auth.repository.UserRepository;
import com.devpulse.common.exception.ApiException;
import com.devpulse.common.exception.ErrorCode;
import com.devpulse.user.dto.AdminUpdateUserRequest;
import com.devpulse.user.dto.ChangePasswordRequest;
import com.devpulse.user.service.UserService;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.security.crypto.bcrypt.BCryptPasswordEncoder;
import org.springframework.security.crypto.password.PasswordEncoder;

import java.time.Duration;
import java.time.Instant;
import java.util.Optional;
import java.util.UUID;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.*;

@ExtendWith(MockitoExtension.class)
class UserServiceTest {

    @Mock
    private UserRepository userRepository;
    @Mock
    private UserInvitationRepository invitationRepository;
    @Mock
    private RefreshTokenRepository refreshTokenRepository;

    private PasswordEncoder passwordEncoder;
    private UserService userService;

    private User adminUser;
    private User regularUser;

    @BeforeEach
    void setUp() {
        passwordEncoder = new BCryptPasswordEncoder(12);
        userService = new UserService(userRepository, invitationRepository, refreshTokenRepository, passwordEncoder, Duration.ofDays(7));

        adminUser = new User("admin@devpulse.io", "Admin", passwordEncoder.encode("AdminPass123!"), UserRole.ADMIN);
        adminUser.setId(UUID.randomUUID());

        regularUser = new User("user@devpulse.io", "Regular User", passwordEncoder.encode("UserPass123!"), UserRole.USER);
        regularUser.setId(UUID.randomUUID());
    }

    @Test
    void shouldChangePasswordSuccessfullyAndBumpTokenVersion() {
        when(userRepository.findById(regularUser.getId())).thenReturn(Optional.of(regularUser));
        when(userRepository.save(any(User.class))).thenAnswer(i -> i.getArgument(0));

        userService.changePassword(regularUser.getId(), new ChangePasswordRequest("UserPass123!", "NewSecretPass123!"));

        assertThat(regularUser.getTokenVersion()).isEqualTo(1);
        verify(refreshTokenRepository).revokeAllForUser(eq(regularUser.getId()), any(Instant.class));
    }

    @Test
    void shouldRejectPasswordChangeWithIncorrectCurrentPassword() {
        when(userRepository.findById(regularUser.getId())).thenReturn(Optional.of(regularUser));

        assertThatThrownBy(() -> userService.changePassword(regularUser.getId(), new ChangePasswordRequest("WrongPass123!", "NewSecretPass123!")))
                .isInstanceOf(ApiException.class)
                .satisfies(ex -> assertThat(((ApiException) ex).getErrorCode()).isEqualTo(ErrorCode.AUTH_INVALID_CREDENTIALS));
    }

    @Test
    void shouldPreventLastAdminFromBeingDemotedOrDisabled() {
        when(userRepository.findById(adminUser.getId())).thenReturn(Optional.of(adminUser));

        // When self-demotion or self-disabling
        assertThatThrownBy(() -> userService.adminUpdateUser(adminUser.getId(), adminUser.getId(), new AdminUpdateUserRequest("USER", null)))
                .isInstanceOf(ApiException.class)
                .satisfies(ex -> assertThat(((ApiException) ex).getErrorCode()).isEqualTo(ErrorCode.LAST_ADMIN_PROTECTED));

        // When demoting the only admin from another admin account
        UUID anotherAdminId = UUID.randomUUID();
        when(userRepository.countByRole(UserRole.ADMIN)).thenReturn(1L);

        assertThatThrownBy(() -> userService.adminUpdateUser(anotherAdminId, adminUser.getId(), new AdminUpdateUserRequest(null, false)))
                .isInstanceOf(ApiException.class)
                .satisfies(ex -> assertThat(((ApiException) ex).getErrorCode()).isEqualTo(ErrorCode.LAST_ADMIN_PROTECTED));
    }
}
