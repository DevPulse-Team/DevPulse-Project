package com.devpulse.check.service;

import com.devpulse.auth.model.User;
import com.devpulse.auth.model.UserRole;
import com.devpulse.auth.repository.UserRepository;
import com.devpulse.auth.security.UserPrincipal;
import com.devpulse.check.dto.CheckResultDto;
import com.devpulse.check.model.CheckResult;
import com.devpulse.check.model.CheckStatus;
import com.devpulse.check.repository.CheckResultRepository;
import com.devpulse.common.response.PageResponse;
import com.devpulse.common.exception.ResourceNotFoundException;
import com.devpulse.monitor.model.Monitor;
import com.devpulse.monitor.repository.MonitorRepository;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.Instant;
import java.util.UUID;

@Service
public class CheckHistoryService {

    private final CheckResultRepository checkResultRepository;
    private final MonitorRepository monitorRepository;
    private final UserRepository userRepository;

    public CheckHistoryService(
            CheckResultRepository checkResultRepository,
            MonitorRepository monitorRepository,
            UserRepository userRepository
    ) {
        this.checkResultRepository = checkResultRepository;
        this.monitorRepository = monitorRepository;
        this.userRepository = userRepository;
    }

    @Transactional(readOnly = true)
    public PageResponse<CheckResultDto> getChecksForMonitor(
            UUID monitorId,
            Instant from,
            Instant to,
            CheckStatus status,
            Pageable pageable,
            UserPrincipal currentUser
    ) {
        Monitor monitor = findMonitorOrThrow(monitorId, currentUser);
        Page<CheckResult> page = checkResultRepository.findByMonitor(monitor, from, to, status, pageable);
        return PageResponse.from(page.map(CheckResultDto::from));
    }

    private Monitor findMonitorOrThrow(UUID monitorId, UserPrincipal currentUser) {
        if (currentUser.getRole() == UserRole.ADMIN) {
            return monitorRepository.findByIdAndDeletedAtIsNull(monitorId)
                    .orElseThrow(() -> new ResourceNotFoundException("Monitor not found"));
        }

        User user = userRepository.findById(currentUser.getId())
                .orElseThrow(() -> new ResourceNotFoundException("User not found"));

        return monitorRepository.findByIdAndOwnerAndDeletedAtIsNull(monitorId, user)
                .orElseThrow(() -> new ResourceNotFoundException("Monitor not found"));
    }

    /**
     * Availability (share of checks that were not DOWN) per monitor since {@code since}.
     * Monitors without any check in the window are absent from the map: no data is never reported as 100%.
     */
    @Transactional(readOnly = true)
    public java.util.Map<UUID, Double> uptimePctSince(java.util.Collection<UUID> monitorIds, Instant since) {
        if (monitorIds.isEmpty()) {
            return java.util.Map.of();
        }
        java.util.Map<UUID, Double> result = new java.util.HashMap<>();
        for (Object[] row : checkResultRepository.countChecksByMonitorSince(monitorIds, since)) {
            long total = ((Number) row[1]).longValue();
            long ok = ((Number) row[2]).longValue();
            if (total > 0) {
                result.put((UUID) row[0], Math.round(ok * 10000.0 / total) / 100.0);
            }
        }
        return result;
    }
}
