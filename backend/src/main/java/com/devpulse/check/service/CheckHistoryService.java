package com.devpulse.check.service;

import com.devpulse.auth.model.User;
import com.devpulse.auth.model.UserRole;
import com.devpulse.auth.repository.UserRepository;
import com.devpulse.auth.security.UserPrincipal;
import com.devpulse.check.dto.CheckResultDto;
import com.devpulse.check.model.CheckResult;
import com.devpulse.check.model.CheckStatus;
import com.devpulse.check.repository.CheckResultRepository;
import com.devpulse.common.dto.PageResponse;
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
}
