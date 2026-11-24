package com.devpulse.metric.job;

import com.devpulse.check.repository.CheckResultRepository;
import com.devpulse.check.repository.MetricAggregationRepository;
import com.devpulse.settings.service.SettingsService;
import io.micrometer.core.instrument.Counter;
import io.micrometer.core.instrument.MeterRegistry;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Transactional;

import java.time.Instant;
import java.time.temporal.ChronoUnit;

@Component
public class RetentionJob {

    private static final Logger log = LoggerFactory.getLogger(RetentionJob.class);

    private final CheckResultRepository checkResultRepository;
    private final MetricAggregationRepository metricAggregationRepository;
    private final SettingsService settingsService;
    private final MeterRegistry meterRegistry;

    public RetentionJob(
            CheckResultRepository checkResultRepository,
            MetricAggregationRepository metricAggregationRepository,
            SettingsService settingsService,
            MeterRegistry meterRegistry
    ) {
        this.checkResultRepository = checkResultRepository;
        this.metricAggregationRepository = metricAggregationRepository;
        this.settingsService = settingsService;
        this.meterRegistry = meterRegistry;
    }

    @Scheduled(cron = "${devpulse.retention.cron:0 15 3 * * *}")
    @Transactional
    public void runRetentionPurge() {
        log.info("Starting scheduled retention purge");

        Instant now = Instant.now();

        // 1. Purge raw check results (default 30 days)
        int rawDays = settingsService.getRetentionCheckResultsDays();
        Instant rawCutoff = now.minus(rawDays, ChronoUnit.DAYS);
        int deletedChecks = checkResultRepository.deleteOlderThan(rawCutoff);
        meterRegistry.counter("devpulse.retention.deleted", "table", "check_results").increment(deletedChecks);
        log.info("Purged {} raw check results older than {} ({} days)", deletedChecks, rawCutoff, rawDays);

        // 2. Purge metric aggregations (default 365 days)
        int aggDays = settingsService.getRetentionAggregatesDays();
        Instant aggCutoff = now.minus(aggDays, ChronoUnit.DAYS);
        int deletedAggs = metricAggregationRepository.deleteOlderThan(aggCutoff);
        meterRegistry.counter("devpulse.retention.deleted", "table", "metric_aggregations").increment(deletedAggs);
        log.info("Purged {} metric aggregations older than {} ({} days)", deletedAggs, aggCutoff, aggDays);
    }
}
