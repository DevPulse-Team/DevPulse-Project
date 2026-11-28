package com.devpulse.check;

import com.devpulse.auth.model.User;
import com.devpulse.auth.model.UserRole;
import com.devpulse.auth.repository.UserRepository;
import com.devpulse.auth.security.UserPrincipal;
import com.devpulse.check.dto.CheckResultDto;
import com.devpulse.check.model.CheckResult;
import com.devpulse.check.model.CheckStatus;
import com.devpulse.check.repository.CheckResultRepository;
import com.devpulse.check.service.CheckHistoryService;
import com.devpulse.common.response.PageResponse;
import com.devpulse.common.exception.ResourceNotFoundException;
import com.devpulse.monitor.model.Monitor;
import com.devpulse.monitor.repository.MonitorRepository;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageImpl;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Pageable;

import java.time.Instant;
import java.util.List;
import java.util.Optional;
import java.util.UUID;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.Mockito.*;

@ExtendWith(MockitoExtension.class)
class CheckHistoryServiceTest {

    @Mock
    private CheckResultRepository checkResultRepository;

    @Mock
    private MonitorRepository monitorRepository;

    @Mock
    private UserRepository userRepository;

    private CheckHistoryService historyService;

    private User owner;
    private User otherUser;
    private Monitor monitor;
    private UserPrincipal ownerPrincipal;
    private UserPrincipal otherPrincipal;

    @BeforeEach
    void setUp() {
        historyService = new CheckHistoryService(
                checkResultRepository,
                monitorRepository,
                userRepository
        );

        owner = new User();
        owner.setId(UUID.randomUUID());
        owner.setEmail("owner@devpulse.io");
        owner.setRole(UserRole.USER);

        otherUser = new User();
        otherUser.setId(UUID.randomUUID());
        otherUser.setEmail("other@devpulse.io");
        otherUser.setRole(UserRole.USER);

        monitor = new Monitor(owner, "My API", "https://api.example.com");
        monitor.setId(UUID.randomUUID());

        ownerPrincipal = new UserPrincipal(owner);
        otherPrincipal = new UserPrincipal(otherUser);
    }

    @Test
    void shouldReturnPaginatedChecksForOwner() {
        when(userRepository.findById(owner.getId())).thenReturn(Optional.of(owner));
        when(monitorRepository.findByIdAndOwnerAndDeletedAtIsNull(monitor.getId(), owner)).thenReturn(Optional.of(monitor));

        CheckResult result1 = new CheckResult(monitor, Instant.now(), CheckStatus.UP, 200, 150, null, null, 0);
        result1.setId(101L);

        Page<CheckResult> page = new PageImpl<>(List.of(result1), PageRequest.of(0, 10), 1);
        when(checkResultRepository.findByMonitor(eq(monitor), isNull(), isNull(), isNull(), any(Pageable.class)))
                .thenReturn(page);

        PageResponse<CheckResultDto> response = historyService.getChecksForMonitor(
                monitor.getId(), null, null, null, PageRequest.of(0, 10), ownerPrincipal
        );

        assertNotNull(response);
        assertEquals(1, response.content().size());
        assertEquals(101L, response.content().get(0).id());
        assertEquals(CheckStatus.UP, response.content().get(0).status());
    }

    @Test
    void shouldThrow404WhenCrossTenantAccessAttempted() {
        when(userRepository.findById(otherUser.getId())).thenReturn(Optional.of(otherUser));
        when(monitorRepository.findByIdAndOwnerAndDeletedAtIsNull(monitor.getId(), otherUser)).thenReturn(Optional.empty());

        assertThrows(ResourceNotFoundException.class, () ->
                historyService.getChecksForMonitor(
                        monitor.getId(), null, null, null, PageRequest.of(0, 10), otherPrincipal
                ));
    }

    @Test
    void uptimePctSince_reportsShareOfNonDownChecksAndOmitsMonitorsWithoutData() {
        UUID healthy = UUID.randomUUID();
        UUID flaky = UUID.randomUUID();
        UUID silent = UUID.randomUUID();
        Instant since = Instant.parse("2026-11-27T00:00:00Z");
        when(checkResultRepository.countChecksByMonitorSince(java.util.List.of(healthy, flaky, silent), since))
                .thenReturn(java.util.List.of(new Object[]{healthy, 4L, 4L}, new Object[]{flaky, 3L, 2L}));

        var uptime = historyService.uptimePctSince(java.util.List.of(healthy, flaky, silent), since);

        assertEquals(100.0, uptime.get(healthy));
        assertEquals(66.67, uptime.get(flaky));
        assertFalse(uptime.containsKey(silent), "a monitor without checks must not be reported as 100%");
    }
}
