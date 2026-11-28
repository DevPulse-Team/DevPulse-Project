package com.devpulse.monitor;

import com.devpulse.auth.model.User;
import com.devpulse.auth.model.UserRole;
import com.devpulse.auth.repository.UserRepository;
import com.devpulse.auth.security.UserPrincipal;
import com.devpulse.common.exception.BusinessRuleException;
import com.devpulse.common.exception.ErrorCode;
import com.devpulse.common.exception.ResourceNotFoundException;
import com.devpulse.monitor.dto.CreateMonitorRequest;
import com.devpulse.monitor.dto.MonitorResponse;
import com.devpulse.monitor.dto.UpdateMonitorRequest;
import com.devpulse.monitor.model.HttpMethod;
import com.devpulse.monitor.model.Monitor;
import com.devpulse.monitor.repository.MonitorRepository;
import com.devpulse.monitor.service.MonitorService;
import com.devpulse.monitor.validation.UrlValidator;
import com.devpulse.settings.model.UserSettings;
import com.devpulse.settings.repository.UserSettingsRepository;
import com.devpulse.settings.service.SettingsService;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;

import java.util.Optional;
import java.util.UUID;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.*;

@ExtendWith(MockitoExtension.class)
class MonitorServiceTest {

    @Mock
    private MonitorRepository monitorRepository;

    @Mock
    private UserRepository userRepository;

    @Mock
    private UserSettingsRepository userSettingsRepository;

    @Mock
    private SettingsService settingsService;

    @Mock
    private UrlValidator urlValidator;

    @Mock
    private com.devpulse.alert.repository.AlertRuleRepository alertRuleRepository;

    @Mock
    private com.devpulse.check.service.CheckHistoryService checkHistoryService;

    private MonitorService monitorService;

    private User owner;
    private UserPrincipal ownerPrincipal;
    private User otherUser;
    private UserPrincipal otherPrincipal;

    @BeforeEach
    void setUp() {
        monitorService = new MonitorService(
                monitorRepository,
                userRepository,
                userSettingsRepository,
                settingsService,
                urlValidator,
                alertRuleRepository,
                checkHistoryService,
                50
        );

        owner = new User();
        owner.setId(UUID.randomUUID());
        owner.setEmail("alice@devpulse.io");
        owner.setDisplayName("Alice");
        owner.setRole(UserRole.USER);

        ownerPrincipal = new UserPrincipal(owner);

        otherUser = new User();
        otherUser.setId(UUID.randomUUID());
        otherUser.setEmail("bob@devpulse.io");
        otherUser.setDisplayName("Bob");
        otherUser.setRole(UserRole.USER);

        otherPrincipal = new UserPrincipal(otherUser);
    }

    @Test
    void shouldCreateMonitorWithDefaults() {
        when(userRepository.findById(owner.getId())).thenReturn(Optional.of(owner));
        when(monitorRepository.countByOwnerAndDeletedAtIsNull(owner)).thenReturn(0L);
        when(monitorRepository.existsByOwnerAndNameIgnoreCaseAndDeletedAtIsNull(owner, "API Health")).thenReturn(false);
        when(settingsService.getSystemMinIntervalSeconds()).thenReturn(30);

        UserSettings userSettings = new UserSettings(owner);
        when(userSettingsRepository.findById(owner.getId())).thenReturn(Optional.of(userSettings));

        when(monitorRepository.save(any(Monitor.class))).thenAnswer(invocation -> {
            Monitor m = invocation.getArgument(0);
            m.setId(UUID.randomUUID());
            return m;
        });

        CreateMonitorRequest request = new CreateMonitorRequest(
                "API Health",
                "https://api.example.com/health",
                HttpMethod.GET,
                "200-299",
                null,
                true,
                60,
                5000,
                3,
                1000
        );

        MonitorResponse response = monitorService.createMonitor(request, ownerPrincipal);

        assertNotNull(response);
        assertEquals("API Health", response.name());
        assertEquals("https://api.example.com/health", response.url());
        assertTrue(response.enabled());
        verify(monitorRepository).save(any(Monitor.class));
    }

    @Test
    void shouldRejectDuplicateMonitorNameForSameOwner() {
        when(userRepository.findById(owner.getId())).thenReturn(Optional.of(owner));
        when(monitorRepository.countByOwnerAndDeletedAtIsNull(owner)).thenReturn(5L);
        when(monitorRepository.existsByOwnerAndNameIgnoreCaseAndDeletedAtIsNull(owner, "API Health")).thenReturn(true);

        CreateMonitorRequest request = new CreateMonitorRequest(
                "API Health",
                "https://api.example.com/health",
                HttpMethod.GET,
                "200-299",
                null,
                true,
                60,
                5000,
                3,
                1000
        );

        BusinessRuleException ex = assertThrows(BusinessRuleException.class, () ->
                monitorService.createMonitor(request, ownerPrincipal));
        assertEquals(ErrorCode.MONITOR_NAME_EXISTS, ex.getErrorCode());
    }

    @Test
    void shouldRejectTimeoutGreaterThanOrEqualToInterval() {
        when(userRepository.findById(owner.getId())).thenReturn(Optional.of(owner));
        when(monitorRepository.countByOwnerAndDeletedAtIsNull(owner)).thenReturn(0L);
        when(monitorRepository.existsByOwnerAndNameIgnoreCaseAndDeletedAtIsNull(owner, "Slow API")).thenReturn(false);
        when(settingsService.getSystemMinIntervalSeconds()).thenReturn(30);
        when(userSettingsRepository.findById(owner.getId())).thenReturn(Optional.of(new UserSettings(owner)));

        CreateMonitorRequest request = new CreateMonitorRequest(
                "Slow API",
                "https://api.example.com",
                HttpMethod.GET,
                "200",
                null,
                true,
                30,
                30000, // 30000 ms == 30s -> NOT strictly less
                3,
                1000
        );

        BusinessRuleException ex = assertThrows(BusinessRuleException.class, () ->
                monitorService.createMonitor(request, ownerPrincipal));
        assertEquals(ErrorCode.VALIDATION_FAILED, ex.getErrorCode());
    }

    @Test
    void shouldReturn404WhenCrossTenantAccessAttempted() {
        UUID monitorId = UUID.randomUUID();
        when(userRepository.findById(otherUser.getId())).thenReturn(Optional.of(otherUser));
        when(monitorRepository.findByIdAndOwnerAndDeletedAtIsNull(monitorId, otherUser)).thenReturn(Optional.empty());

        assertThrows(ResourceNotFoundException.class, () ->
                monitorService.getMonitor(monitorId, otherPrincipal));
    }

    @Test
    void shouldPauseAndResumeMonitor() {
        UUID monitorId = UUID.randomUUID();
        Monitor monitor = new Monitor(owner, "Payment Gateway", "https://api.example.com/pay");
        monitor.setId(monitorId);
        monitor.setEnabled(true);

        when(userRepository.findById(owner.getId())).thenReturn(Optional.of(owner));
        when(monitorRepository.findByIdAndOwnerAndDeletedAtIsNull(monitorId, owner)).thenReturn(Optional.of(monitor));
        when(monitorRepository.save(any(Monitor.class))).thenAnswer(i -> i.getArgument(0));

        MonitorResponse paused = monitorService.pauseMonitor(monitorId, ownerPrincipal);
        assertFalse(paused.enabled());

        MonitorResponse resumed = monitorService.resumeMonitor(monitorId, ownerPrincipal);
        assertTrue(resumed.enabled());
        assertNotNull(resumed.nextCheckAt());
    }

    @Test
    void shouldSoftDeleteMonitor() {
        UUID monitorId = UUID.randomUUID();
        Monitor monitor = new Monitor(owner, "To Delete", "https://api.example.com");
        monitor.setId(monitorId);
        monitor.setEnabled(true);

        when(userRepository.findById(owner.getId())).thenReturn(Optional.of(owner));
        when(monitorRepository.findByIdAndOwnerAndDeletedAtIsNull(monitorId, owner)).thenReturn(Optional.of(monitor));

        monitorService.deleteMonitor(monitorId, ownerPrincipal);

        assertNotNull(monitor.getDeletedAt());
        assertFalse(monitor.isEnabled());
        verify(monitorRepository).save(monitor);
    }

    @Test
    void updateMonitor_withStaleVersion_isRejectedWithoutSaving() {
        UUID monitorId = UUID.randomUUID();
        Monitor monitor = new Monitor(owner, "Payments API", "https://api.example.com/health");
        monitor.setId(monitorId);
        monitor.setVersion(3L);
        when(userRepository.findById(owner.getId())).thenReturn(Optional.of(owner));
        when(monitorRepository.findByIdAndOwnerAndDeletedAtIsNull(monitorId, owner)).thenReturn(Optional.of(monitor));

        UpdateMonitorRequest stale = new UpdateMonitorRequest("Payments API", "https://api.example.com/health", HttpMethod.GET,
                "200-299", null, true, 60, 5000, 3, 1000, 2L);

        com.devpulse.common.exception.BusinessRuleException ex = assertThrows(
                com.devpulse.common.exception.BusinessRuleException.class,
                () -> monitorService.updateMonitor(monitorId, stale, ownerPrincipal));
        assertEquals(ErrorCode.OPTIMISTIC_LOCK_CONFLICT, ex.getErrorCode());
        verify(monitorRepository, never()).save(any());
    }
}
