package com.devpulse.analytics.service;

import com.devpulse.analytics.dto.*;
import com.devpulse.auth.model.User;
import com.devpulse.auth.model.UserRole;
import com.devpulse.auth.repository.UserRepository;
import com.devpulse.auth.security.UserPrincipal;
import com.devpulse.check.model.CheckResult;
import com.devpulse.check.model.CheckStatus;
import com.devpulse.check.repository.CheckResultRepository;
import com.devpulse.common.exception.ResourceNotFoundException;
import com.devpulse.incident.service.IncidentService;
import com.devpulse.monitor.model.Monitor;
import com.devpulse.monitor.model.MonitorStatus;
import com.devpulse.monitor.repository.MonitorRepository;
import org.springframework.data.domain.Pageable;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.time.Duration;
import java.time.Instant;
import java.util.*;
import java.util.stream.Collectors;

@Service
@Transactional(readOnly = true)
public class AnalyticsService {

    private final MonitorRepository monitorRepository;
    private final CheckResultRepository checkResultRepository;
    private final UserRepository userRepository;
    private final IncidentService incidentService;

    public AnalyticsService(
            MonitorRepository monitorRepository,
            CheckResultRepository checkResultRepository,
            UserRepository userRepository,
            IncidentService incidentService
    ) {
        this.incidentService = incidentService;
        this.monitorRepository = monitorRepository;
        this.checkResultRepository = checkResultRepository;
        this.userRepository = userRepository;
    }

    public AnalyticsSummaryDto getSummary(String rangeStr, UUID monitorId, String scope, UserPrincipal currentUser) {
        Instant now = Instant.now();
        Instant from = parseRangeStart(rangeStr, now);

        List<Monitor> monitors = resolveMonitors(monitorId, scope, currentUser);
        if (monitors.isEmpty()) {
            return new AnalyticsSummaryDto(
                    0, 0, 0, 0, 0,
                    null,
                    0, 0, null, null, null, null,
                    null
            );
        }

        long totalMonitors = monitors.size();
        long up = monitors.stream().filter(m -> m.getStatus() == MonitorStatus.UP).count();
        long down = monitors.stream().filter(m -> m.getStatus() == MonitorStatus.DOWN).count();
        long degraded = monitors.stream().filter(m -> m.getStatus() == MonitorStatus.DEGRADED).count();
        long unknown = monitors.stream().filter(m -> m.getStatus() == MonitorStatus.UNKNOWN).count();
        long activeIncidents = incidentService.countActiveForMonitors(monitors.stream().map(Monitor::getId).toList());

        // Collect check results across these monitors in range
        List<CheckResult> allChecks = new ArrayList<>();
        for (Monitor m : monitors) {
            allChecks.addAll(checkResultRepository.findRecentChecks(m.getId(), from));
        }

        if (allChecks.isEmpty()) {
            return new AnalyticsSummaryDto(
                    totalMonitors, up, down, degraded, unknown,
                    null,
                    activeIncidents, 0, null, null, null, null,
                    null
            );
        }

        long checksCount = allChecks.size();
        long successfulChecks = allChecks.stream().filter(c -> c.getStatus() != CheckStatus.DOWN).count();
        long failedChecks = checksCount - successfulChecks;

        BigDecimal globalUptimePct = BigDecimal.valueOf(successfulChecks * 100.0 / checksCount)
                .setScale(2, RoundingMode.HALF_UP);
        BigDecimal errorRatePct = BigDecimal.valueOf(failedChecks * 100.0 / checksCount)
                .setScale(2, RoundingMode.HALF_UP);

        List<Integer> latencies = allChecks.stream()
                .map(CheckResult::getLatencyMs)
                .filter(Objects::nonNull)
                .sorted()
                .toList();

        BigDecimal avgLatency = null;
        BigDecimal p50 = null;
        BigDecimal p95 = null;
        BigDecimal p99 = null;

        if (!latencies.isEmpty()) {
            double sum = 0;
            for (int l : latencies) sum += l;
            avgLatency = BigDecimal.valueOf(sum / latencies.size()).setScale(2, RoundingMode.HALF_UP);
            p50 = calculatePercentile(latencies, 50.0);
            p95 = calculatePercentile(latencies, 95.0);
            p99 = calculatePercentile(latencies, 99.0);
        }

        return new AnalyticsSummaryDto(
                totalMonitors, up, down, degraded, unknown,
                globalUptimePct,
                activeIncidents,
                checksCount,
                avgLatency, p50, p95, p99,
                errorRatePct
        );
    }

    public List<AvailabilityPointDto> getAvailabilitySeries(String rangeStr, UUID monitorId, String scope, UserPrincipal currentUser) {
        Instant now = Instant.now();
        Instant from = parseRangeStart(rangeStr, now);
        Duration bucketDuration = resolveBucketDuration(rangeStr);

        List<Monitor> monitors = resolveMonitors(monitorId, scope, currentUser);
        if (monitors.isEmpty()) return List.of();

        List<CheckResult> checks = new ArrayList<>();
        for (Monitor m : monitors) {
            checks.addAll(checkResultRepository.findRecentChecks(m.getId(), from));
        }

        return bucketChecks(checks, from, now, bucketDuration).entrySet().stream()
                .sorted(Map.Entry.comparingByKey())
                .map(e -> {
                    List<CheckResult> bChecks = e.getValue();
                    if (bChecks.isEmpty()) {
                        return new AvailabilityPointDto(e.getKey(), null, 0); // no data: never report a fabricated 100%
                    }
                    long ok = bChecks.stream().filter(c -> c.getStatus() != CheckStatus.DOWN).count();
                    BigDecimal pct = BigDecimal.valueOf(ok * 100.0 / bChecks.size()).setScale(2, RoundingMode.HALF_UP);
                    return new AvailabilityPointDto(e.getKey(), pct, bChecks.size());
                })
                .toList();
    }

    public List<LatencyPointDto> getLatencySeries(String rangeStr, UUID monitorId, String scope, UserPrincipal currentUser) {
        Instant now = Instant.now();
        Instant from = parseRangeStart(rangeStr, now);
        Duration bucketDuration = resolveBucketDuration(rangeStr);

        List<Monitor> monitors = resolveMonitors(monitorId, scope, currentUser);
        if (monitors.isEmpty()) return List.of();

        List<CheckResult> checks = new ArrayList<>();
        for (Monitor m : monitors) {
            checks.addAll(checkResultRepository.findRecentChecks(m.getId(), from));
        }

        return bucketChecks(checks, from, now, bucketDuration).entrySet().stream()
                .sorted(Map.Entry.comparingByKey())
                .map(e -> {
                    List<Integer> latencies = e.getValue().stream()
                            .map(CheckResult::getLatencyMs)
                            .filter(Objects::nonNull)
                            .sorted()
                            .toList();

                    if (latencies.isEmpty()) {
                        return new LatencyPointDto(e.getKey(), null, null, null, null, null);
                    }

                    double sum = 0;
                    for (int l : latencies) sum += l;
                    BigDecimal avg = BigDecimal.valueOf(sum / latencies.size()).setScale(2, RoundingMode.HALF_UP);
                    BigDecimal p50 = calculatePercentile(latencies, 50.0);
                    BigDecimal p95 = calculatePercentile(latencies, 95.0);
                    BigDecimal p99 = calculatePercentile(latencies, 99.0);
                    Integer max = latencies.get(latencies.size() - 1);

                    return new LatencyPointDto(e.getKey(), avg, p50, p95, p99, max);
                })
                .toList();
    }

    public List<ErrorRatePointDto> getErrorRateSeries(String rangeStr, UUID monitorId, String scope, UserPrincipal currentUser) {
        Instant now = Instant.now();
        Instant from = parseRangeStart(rangeStr, now);
        Duration bucketDuration = resolveBucketDuration(rangeStr);

        List<Monitor> monitors = resolveMonitors(monitorId, scope, currentUser);
        if (monitors.isEmpty()) return List.of();

        List<CheckResult> checks = new ArrayList<>();
        for (Monitor m : monitors) {
            checks.addAll(checkResultRepository.findRecentChecks(m.getId(), from));
        }

        return bucketChecks(checks, from, now, bucketDuration).entrySet().stream()
                .sorted(Map.Entry.comparingByKey())
                .map(e -> {
                    List<CheckResult> bChecks = e.getValue();
                    if (bChecks.isEmpty()) {
                        return new ErrorRatePointDto(e.getKey(), null, 0, 0);
                    }
                    int failed = (int) bChecks.stream().filter(c -> c.getStatus() == CheckStatus.DOWN).count();
                    BigDecimal errRate = BigDecimal.valueOf(failed * 100.0 / bChecks.size()).setScale(2, RoundingMode.HALF_UP);
                    return new ErrorRatePointDto(e.getKey(), errRate, failed, bChecks.size());
                })
                .toList();
    }

    public List<SlowestMonitorDto> getSlowestMonitors(String rangeStr, int limit, UserPrincipal currentUser) {
        Instant now = Instant.now();
        Instant from = parseRangeStart(rangeStr, now);

        List<Monitor> monitors = resolveMonitors(null, null, currentUser);
        List<SlowestMonitorDto> results = new ArrayList<>();

        for (Monitor m : monitors) {
            List<CheckResult> checks = checkResultRepository.findRecentChecks(m.getId(), from);
            List<Integer> latencies = checks.stream()
                    .map(CheckResult::getLatencyMs)
                    .filter(Objects::nonNull)
                    .sorted()
                    .toList();

            if (!latencies.isEmpty()) {
                double sum = 0;
                for (int l : latencies) sum += l;
                BigDecimal avg = BigDecimal.valueOf(sum / latencies.size()).setScale(2, RoundingMode.HALF_UP);
                BigDecimal p95 = calculatePercentile(latencies, 95.0);

                results.add(new SlowestMonitorDto(m.getId(), m.getName(), p95, avg, checks.size()));
            }
        }

        return results.stream()
                .sorted(Comparator.comparing(SlowestMonitorDto::p95Ms, Comparator.nullsLast(Comparator.reverseOrder())))
                .limit(Math.max(1, limit))
                .toList();
    }

    private List<Monitor> resolveMonitors(UUID monitorId, String scope, UserPrincipal currentUser) {
        if (monitorId != null) {
            if (currentUser.getRole() == UserRole.ADMIN) {
                return monitorRepository.findByIdAndDeletedAtIsNull(monitorId)
                        .map(List::of)
                        .orElseThrow(() -> new ResourceNotFoundException("Monitor not found"));
            }
            User user = userRepository.findById(currentUser.getId())
                    .orElseThrow(() -> new ResourceNotFoundException("User not found"));
            return monitorRepository.findByIdAndOwnerAndDeletedAtIsNull(monitorId, user)
                    .map(List::of)
                    .orElseThrow(() -> new ResourceNotFoundException("Monitor not found"));
        }

        boolean isAdminScope = "all".equalsIgnoreCase(scope) && currentUser.getRole() == UserRole.ADMIN;
        if (isAdminScope) {
            return monitorRepository.findAllActive(null, null, Pageable.unpaged()).getContent();
        }

        User user = userRepository.findById(currentUser.getId())
                .orElseThrow(() -> new ResourceNotFoundException("User not found"));
        return monitorRepository.findAllByOwner(user, null, null, Pageable.unpaged()).getContent();
    }

    private Instant parseRangeStart(String rangeStr, Instant now) {
        if (rangeStr == null || rangeStr.isBlank()) {
            return now.minus(Duration.ofHours(24));
        }
        return switch (rangeStr.toLowerCase(Locale.ROOT)) {
            case "1h" -> now.minus(Duration.ofHours(1));
            case "7d" -> now.minus(Duration.ofDays(7));
            case "30d" -> now.minus(Duration.ofDays(30));
            default -> now.minus(Duration.ofHours(24));
        };
    }

    private Duration resolveBucketDuration(String rangeStr) {
        if (rangeStr == null || rangeStr.isBlank()) {
            return Duration.ofMinutes(15);
        }
        return switch (rangeStr.toLowerCase(Locale.ROOT)) {
            case "1h" -> Duration.ofMinutes(1);
            case "7d" -> Duration.ofHours(1);
            case "30d" -> Duration.ofHours(6);
            default -> Duration.ofMinutes(15);
        };
    }

    private Map<Instant, List<CheckResult>> bucketChecks(List<CheckResult> checks, Instant from, Instant to, Duration bucketSize) {
        Map<Instant, List<CheckResult>> buckets = new LinkedHashMap<>();
        Instant cur = from;
        while (cur.isBefore(to)) {
            buckets.put(cur, new ArrayList<>());
            cur = cur.plus(bucketSize);
        }

        long bucketMs = bucketSize.toMillis();
        long fromMs = from.toEpochMilli();

        for (CheckResult c : checks) {
            long checkMs = c.getCheckedAt().toEpochMilli();
            if (checkMs < fromMs) continue;
            long offset = (checkMs - fromMs) / bucketMs;
            Instant bucketKey = from.plusMillis(offset * bucketMs);
            if (buckets.containsKey(bucketKey)) {
                buckets.get(bucketKey).add(c);
            }
        }

        return buckets;
    }

    private BigDecimal calculatePercentile(List<Integer> sortedList, double percentile) {
        if (sortedList.isEmpty()) return null;
        if (sortedList.size() == 1) return BigDecimal.valueOf(sortedList.get(0));

        double rank = (percentile / 100.0) * (sortedList.size() - 1);
        int lower = (int) Math.floor(rank);
        int upper = (int) Math.ceil(rank);
        double weight = rank - lower;

        double value = sortedList.get(lower) + weight * (sortedList.get(upper) - sortedList.get(lower));
        return BigDecimal.valueOf(value).setScale(2, RoundingMode.HALF_UP);
    }
}
