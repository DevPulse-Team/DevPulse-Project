package com.devpulse.metric.job;

import com.devpulse.check.model.CheckResult;
import com.devpulse.check.model.CheckStatus;
import com.devpulse.check.model.MetricAggregation;
import com.devpulse.check.repository.CheckResultRepository;
import com.devpulse.check.repository.MetricAggregationRepository;
import com.devpulse.monitor.model.Monitor;
import com.devpulse.monitor.repository.MonitorRepository;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Pageable;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.time.Instant;
import java.time.temporal.ChronoUnit;
import java.util.*;
import java.util.stream.Collectors;

@Component
public class HourlyAggregationJob {

    private static final Logger log = LoggerFactory.getLogger(HourlyAggregationJob.class);

    private final MonitorRepository monitorRepository;
    private final CheckResultRepository checkResultRepository;
    private final MetricAggregationRepository metricAggregationRepository;

    public HourlyAggregationJob(
            MonitorRepository monitorRepository,
            CheckResultRepository checkResultRepository,
            MetricAggregationRepository metricAggregationRepository
    ) {
        this.monitorRepository = monitorRepository;
        this.checkResultRepository = checkResultRepository;
        this.metricAggregationRepository = metricAggregationRepository;
    }

    @Scheduled(cron = "${devpulse.metrics.aggregation.cron:0 5 * * * *}")
    @Transactional
    public void runHourlyAggregation() {
        // Current hour bucket start
        Instant currentHour = Instant.now().truncatedTo(ChronoUnit.HOURS);
        // Previous completed hour
        Instant targetHour = currentHour.minus(1, ChronoUnit.HOURS);

        aggregateHour(targetHour);
    }

    public void aggregateHour(Instant bucketStart) {
        Instant bucketEnd = bucketStart.plus(1, ChronoUnit.HOURS);
        log.info("Running hourly metric aggregation for bucket starting at {}", bucketStart);

        List<Monitor> monitors = monitorRepository.findAll();

        for (Monitor monitor : monitors) {
            aggregateForMonitor(monitor, bucketStart, bucketEnd);
        }
    }

    public void aggregateForMonitor(Monitor monitor, Instant bucketStart, Instant bucketEnd) {
        Page<CheckResult> checksPage = checkResultRepository.findByMonitor(
                monitor, bucketStart, bucketEnd, null, Pageable.unpaged()
        );

        List<CheckResult> checks = checksPage.getContent();
        if (checks.isEmpty()) {
            return;
        }

        int total = checks.size();
        int up = 0;
        int degraded = 0;
        int down = 0;
        List<Integer> latencies = new ArrayList<>();

        for (CheckResult c : checks) {
            if (c.getStatus() == CheckStatus.UP) up++;
            else if (c.getStatus() == CheckStatus.DEGRADED) degraded++;
            else if (c.getStatus() == CheckStatus.DOWN) down++;

            if (c.getLatencyMs() != null) {
                latencies.add(c.getLatencyMs());
            }
        }

        Collections.sort(latencies);

        BigDecimal avgLatency = null;
        Integer minLatency = null;
        Integer maxLatency = null;
        BigDecimal p50 = null;
        BigDecimal p95 = null;
        BigDecimal p99 = null;

        if (!latencies.isEmpty()) {
            double sum = 0;
            for (int l : latencies) sum += l;
            avgLatency = BigDecimal.valueOf(sum / latencies.size()).setScale(2, RoundingMode.HALF_UP);
            minLatency = latencies.get(0);
            maxLatency = latencies.get(latencies.size() - 1);
            p50 = calculatePercentile(latencies, 50.0);
            p95 = calculatePercentile(latencies, 95.0);
            p99 = calculatePercentile(latencies, 99.0);
        }

        MetricAggregation agg = metricAggregationRepository.findByMonitorAndBucketStart(monitor, bucketStart)
                .orElseGet(() -> {
                    MetricAggregation m = new MetricAggregation();
                    m.setMonitor(monitor);
                    m.setBucketStart(bucketStart);
                    return m;
                });

        agg.setTotalChecks(total);
        agg.setUpChecks(up);
        agg.setDegradedChecks(degraded);
        agg.setDownChecks(down);
        agg.setAvgLatencyMs(avgLatency);
        agg.setMinLatencyMs(minLatency);
        agg.setMaxLatencyMs(maxLatency);
        agg.setP50LatencyMs(p50);
        agg.setP95LatencyMs(p95);
        agg.setP99LatencyMs(p99);

        metricAggregationRepository.save(agg);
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
