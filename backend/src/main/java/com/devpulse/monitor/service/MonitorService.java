package com.devpulse.monitor.service;

import com.devpulse.alert.model.AlertRule;
import com.devpulse.alert.model.AlertRuleType;
import com.devpulse.alert.model.Severity;
import com.devpulse.alert.repository.AlertRuleRepository;
import com.devpulse.auth.model.User;
import com.devpulse.auth.model.UserRole;
import com.devpulse.auth.repository.UserRepository;
import com.devpulse.auth.security.UserPrincipal;
import com.devpulse.check.service.CheckHistoryService;
import com.devpulse.common.response.PageResponse;
import com.devpulse.common.exception.BusinessRuleException;
import com.devpulse.common.exception.ErrorCode;
import com.devpulse.common.exception.ResourceNotFoundException;
import com.devpulse.monitor.dto.CreateMonitorRequest;
import com.devpulse.monitor.dto.MonitorResponse;
import com.devpulse.monitor.dto.MonitorSummaryResponse;
import com.devpulse.monitor.dto.UpdateMonitorRequest;
import com.devpulse.monitor.model.HttpMethod;
import com.devpulse.monitor.model.Monitor;
import com.devpulse.monitor.model.MonitorStatus;
import com.devpulse.monitor.repository.MonitorRepository;
import com.devpulse.monitor.validation.ExpectedStatusParser;
import com.devpulse.monitor.validation.UrlValidator;
import com.devpulse.settings.model.UserSettings;
import com.devpulse.settings.repository.UserSettingsRepository;
import com.devpulse.settings.service.SettingsService;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.time.Instant;
import java.util.List;
import java.util.UUID;

@Service
public class MonitorService {

    private final MonitorRepository monitorRepository;
    private final UserRepository userRepository;
    private final UserSettingsRepository userSettingsRepository;
    private final SettingsService settingsService;
    private final UrlValidator urlValidator;
    private final AlertRuleRepository alertRuleRepository;
    private final CheckHistoryService checkHistoryService;
    private final int maxMonitorsPerUser;

    public MonitorService(
            MonitorRepository monitorRepository,
            UserRepository userRepository,
            UserSettingsRepository userSettingsRepository,
            SettingsService settingsService,
            UrlValidator urlValidator,
            AlertRuleRepository alertRuleRepository,
            CheckHistoryService checkHistoryService,
            @Value("${devpulse.limits.max-monitors-per-user:50}") int maxMonitorsPerUser
    ) {
        this.monitorRepository = monitorRepository;
        this.userRepository = userRepository;
        this.userSettingsRepository = userSettingsRepository;
        this.settingsService = settingsService;
        this.urlValidator = urlValidator;
        this.alertRuleRepository = alertRuleRepository;
        this.checkHistoryService = checkHistoryService;
        this.maxMonitorsPerUser = maxMonitorsPerUser;
    }

    @Transactional
    public MonitorResponse createMonitor(CreateMonitorRequest request, UserPrincipal currentUser) {
        User owner = userRepository.findById(currentUser.getId())
                .orElseThrow(() -> new ResourceNotFoundException("User not found"));

        // 1. Check max monitors limit
        long existingCount = monitorRepository.countByOwnerAndDeletedAtIsNull(owner);
        if (existingCount >= maxMonitorsPerUser) {
            throw new BusinessRuleException(ErrorCode.MONITOR_LIMIT_REACHED,
                    "Maximum monitors limit reached (" + maxMonitorsPerUser + ")");
        }

        // 2. Check name uniqueness for this owner
        if (monitorRepository.existsByOwnerAndNameIgnoreCaseAndDeletedAtIsNull(owner, request.name().trim())) {
            throw new BusinessRuleException(ErrorCode.MONITOR_NAME_EXISTS,
                    "A monitor with name '" + request.name() + "' already exists");
        }

        // 3. Validate URL safety (SSRF)
        urlValidator.validate(request.url().trim());

        // 4. Validate expected status code syntax
        String expectedCodes = request.expectedStatusCodes() != null && !request.expectedStatusCodes().isBlank()
                ? request.expectedStatusCodes().trim() : "200-299";
        if (!ExpectedStatusParser.isValidPattern(expectedCodes)) {
            throw new BusinessRuleException(ErrorCode.VALIDATION_FAILED,
                    "Invalid expected status codes pattern: " + expectedCodes);
        }

        // 5. Apply defaults from UserSettings if not specified
        UserSettings userSettings = userSettingsRepository.findById(owner.getId())
                .orElseGet(() -> new UserSettings(owner));

        int minInterval = settingsService.getSystemMinIntervalSeconds();
        int intervalSeconds = request.intervalSeconds() != null
                ? request.intervalSeconds() : userSettings.getDefaultIntervalSeconds();
        if (intervalSeconds < minInterval) {
            throw new BusinessRuleException(ErrorCode.VALIDATION_FAILED,
                    "Interval cannot be less than system minimum of " + minInterval + " seconds");
        }

        int timeoutMs = request.timeoutMs() != null
                ? request.timeoutMs() : userSettings.getRequestTimeoutMs();
        int failureThreshold = request.failureThreshold() != null
                ? request.failureThreshold() : userSettings.getFailureThreshold();
        int latencyThresholdMs = request.latencyThresholdMs() != null
                ? request.latencyThresholdMs() : userSettings.getLatencyThresholdMs();

        // 6. Enforce timeout < interval * 1000
        if (timeoutMs >= intervalSeconds * 1000) {
            throw new BusinessRuleException(ErrorCode.VALIDATION_FAILED,
                    "Timeout (" + timeoutMs + "ms) must be strictly less than interval (" + intervalSeconds + "s)");
        }

        Monitor monitor = new Monitor(owner, request.name().trim(), request.url().trim());
        monitor.setHttpMethod(request.httpMethod() != null ? request.httpMethod() : HttpMethod.GET);
        monitor.setExpectedStatusCodes(expectedCodes);
        monitor.setExpectedKeyword(request.expectedKeyword() != null ? request.expectedKeyword().trim() : null);
        monitor.setFollowRedirects(request.followRedirects() == null || request.followRedirects());
        monitor.setIntervalSeconds(intervalSeconds);
        monitor.setTimeoutMs(timeoutMs);
        monitor.setFailureThreshold(failureThreshold);
        monitor.setLatencyThresholdMs(latencyThresholdMs);
        monitor.setEnabled(true);
        monitor.setStatus(MonitorStatus.UNKNOWN);
        monitor.setNextCheckAt(Instant.now()); // Due immediately for initial check

        Monitor saved = monitorRepository.save(monitor);
        provisionDefaultAlertRules(saved);
        return MonitorResponse.from(saved);
    }

    private void provisionDefaultAlertRules(Monitor monitor) {
        AlertRule consecutiveFailures = new AlertRule(
                monitor,
                AlertRuleType.CONSECUTIVE_FAILURES,
                null,
                null,
                null,
                Severity.CRITICAL,
                900
        );

        BigDecimal latencyThreshold = BigDecimal.valueOf(monitor.getLatencyThresholdMs());
        AlertRule highLatency = new AlertRule(
                monitor,
                AlertRuleType.HIGH_LATENCY_P95,
                latencyThreshold,
                15,
                5,
                Severity.WARNING,
                900
        );

        AlertRule highErrorRate = new AlertRule(
                monitor,
                AlertRuleType.HIGH_ERROR_RATE,
                BigDecimal.valueOf(50.00),
                15,
                5,
                Severity.CRITICAL,
                900
        );

        alertRuleRepository.saveAll(List.of(consecutiveFailures, highLatency, highErrorRate));
    }

    @Transactional(readOnly = true)
    public PageResponse<MonitorSummaryResponse> listMonitors(
            MonitorStatus status,
            String search,
            String scope,
            Pageable pageable,
            UserPrincipal currentUser
    ) {
        User user = userRepository.findById(currentUser.getId())
                .orElseThrow(() -> new ResourceNotFoundException("User not found"));

        Page<Monitor> page;
        boolean isAdminScope = "all".equalsIgnoreCase(scope) && currentUser.getRole() == UserRole.ADMIN;

        if (isAdminScope) {
            page = monitorRepository.findAllActive(status, search, pageable);
        } else {
            page = monitorRepository.findAllByOwner(user, status, search, pageable);
        }

        java.util.Map<UUID, Double> uptime = checkHistoryService.uptimePctSince(
                page.getContent().stream().map(Monitor::getId).toList(), Instant.now().minus(java.time.Duration.ofHours(24)));
        return PageResponse.from(page.map(m -> MonitorSummaryResponse.from(m, uptime.get(m.getId()))));
    }

    @Transactional(readOnly = true)
    public MonitorResponse getMonitor(UUID id, UserPrincipal currentUser) {
        Monitor monitor = findMonitorOrThrow(id, currentUser);
        return MonitorResponse.from(monitor);
    }

    @Transactional
    public MonitorResponse updateMonitor(UUID id, UpdateMonitorRequest request, UserPrincipal currentUser) {
        Monitor monitor = findMonitorForModification(id, currentUser);

        // Optimistic locking: the client must edit the version it last read.
        if (!monitor.getVersion().equals(request.version())) {
            throw new BusinessRuleException(ErrorCode.OPTIMISTIC_LOCK_CONFLICT,
                    "This monitor was changed by someone else. Reload it and apply your changes again.");
        }

        // Check name uniqueness if changed
        if (monitorRepository.existsByOwnerAndNameIgnoreCaseAndIdNotAndDeletedAtIsNull(monitor.getOwner(), request.name().trim(), id)) {
            throw new BusinessRuleException(ErrorCode.MONITOR_NAME_EXISTS,
                    "A monitor with name '" + request.name() + "' already exists");
        }

        // Validate URL
        urlValidator.validate(request.url().trim());

        // Validate expected codes
        String expectedCodes = request.expectedStatusCodes() != null && !request.expectedStatusCodes().isBlank()
                ? request.expectedStatusCodes().trim() : "200-299";
        if (!ExpectedStatusParser.isValidPattern(expectedCodes)) {
            throw new BusinessRuleException(ErrorCode.VALIDATION_FAILED,
                    "Invalid expected status codes pattern: " + expectedCodes);
        }

        int minInterval = settingsService.getSystemMinIntervalSeconds();
        if (request.intervalSeconds() < minInterval) {
            throw new BusinessRuleException(ErrorCode.VALIDATION_FAILED,
                    "Interval cannot be less than system minimum of " + minInterval + " seconds");
        }

        if (request.timeoutMs() >= request.intervalSeconds() * 1000) {
            throw new BusinessRuleException(ErrorCode.VALIDATION_FAILED,
                    "Timeout (" + request.timeoutMs() + "ms) must be strictly less than interval (" + request.intervalSeconds() + "s)");
        }

        monitor.setName(request.name().trim());
        monitor.setUrl(request.url().trim());
        monitor.setHttpMethod(request.httpMethod());
        monitor.setExpectedStatusCodes(expectedCodes);
        monitor.setExpectedKeyword(request.expectedKeyword() != null ? request.expectedKeyword().trim() : null);
        monitor.setFollowRedirects(request.followRedirects() == null || request.followRedirects());
        monitor.setIntervalSeconds(request.intervalSeconds());
        monitor.setTimeoutMs(request.timeoutMs());
        monitor.setFailureThreshold(request.failureThreshold());
        monitor.setLatencyThresholdMs(request.latencyThresholdMs());

        Monitor updated = monitorRepository.save(monitor);
        return MonitorResponse.from(updated);
    }

    @Transactional
    public void deleteMonitor(UUID id, UserPrincipal currentUser) {
        Monitor monitor = findMonitorForModification(id, currentUser);
        monitor.setDeletedAt(Instant.now());
        monitor.setEnabled(false);
        monitorRepository.save(monitor);
    }

    @Transactional
    public MonitorResponse pauseMonitor(UUID id, UserPrincipal currentUser) {
        Monitor monitor = findMonitorForModification(id, currentUser);
        monitor.setEnabled(false);
        return MonitorResponse.from(monitorRepository.save(monitor));
    }

    @Transactional
    public MonitorResponse resumeMonitor(UUID id, UserPrincipal currentUser) {
        Monitor monitor = findMonitorForModification(id, currentUser);
        monitor.setEnabled(true);
        monitor.setNextCheckAt(Instant.now()); // Resume checking immediately
        return MonitorResponse.from(monitorRepository.save(monitor));
    }

    private Monitor findMonitorOrThrow(UUID id, UserPrincipal currentUser) {
        if (currentUser.getRole() == UserRole.ADMIN) {
            // ADMIN can view any monitor
            return monitorRepository.findByIdAndDeletedAtIsNull(id)
                    .orElseThrow(() -> new ResourceNotFoundException("Monitor not found"));
        }

        User user = userRepository.findById(currentUser.getId())
                .orElseThrow(() -> new ResourceNotFoundException("User not found"));

        // Non-admin can only access their own. Cross-tenant access MUST return 404!
        return monitorRepository.findByIdAndOwnerAndDeletedAtIsNull(id, user)
                .orElseThrow(() -> new ResourceNotFoundException("Monitor not found"));
    }

    private Monitor findMonitorForModification(UUID id, UserPrincipal currentUser) {
        User user = userRepository.findById(currentUser.getId())
                .orElseThrow(() -> new ResourceNotFoundException("User not found"));

        // Even ADMIN cannot modify another user's monitor per Master Prompt section 18
        return monitorRepository.findByIdAndOwnerAndDeletedAtIsNull(id, user)
                .orElseThrow(() -> new ResourceNotFoundException("Monitor not found"));
    }
}
