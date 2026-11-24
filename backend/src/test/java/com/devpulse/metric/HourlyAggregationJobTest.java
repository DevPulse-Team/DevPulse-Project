package com.devpulse.metric;

import com.devpulse.auth.model.User;
import com.devpulse.check.model.CheckResult;
import com.devpulse.check.model.CheckStatus;
import com.devpulse.check.model.MetricAggregation;
import com.devpulse.check.repository.CheckResultRepository;
import com.devpulse.check.repository.MetricAggregationRepository;
import com.devpulse.metric.job.HourlyAggregationJob;
import com.devpulse.monitor.model.Monitor;
import com.devpulse.monitor.repository.MonitorRepository;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.ArgumentCaptor;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.data.domain.PageImpl;
import org.springframework.data.domain.Pageable;

import java.math.BigDecimal;
import java.time.Instant;
import java.time.temporal.ChronoUnit;
import java.util.List;
import java.util.Optional;
import java.util.UUID;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.*;

@ExtendWith(MockitoExtension.class)
class HourlyAggregationJobTest {

    @Mock
    private MonitorRepository monitorRepository;

    @Mock
    private CheckResultRepository checkResultRepository;

    @Mock
    private MetricAggregationRepository metricAggregationRepository;

    private HourlyAggregationJob aggregationJob;
    private Monitor monitor;

    @BeforeEach
    void setUp() {
        aggregationJob = new HourlyAggregationJob(
                monitorRepository,
                checkResultRepository,
                metricAggregationRepository
        );

        User owner = new User();
        owner.setId(UUID.randomUUID());

        monitor = new Monitor(owner, "Test Endpoint", "https://api.example.com");
        monitor.setId(UUID.randomUUID());
    }

    @Test
    void shouldComputeCorrectHourlyTotalsAndLatencyPercentiles() {
        Instant bucketStart = Instant.now().minus(2, ChronoUnit.HOURS).truncatedTo(ChronoUnit.HOURS);
        Instant bucketEnd = bucketStart.plus(1, ChronoUnit.HOURS);

        CheckResult r1 = new CheckResult(monitor, bucketStart.plusSeconds(60), CheckStatus.UP, 200, 100, null, null, 0);
        CheckResult r2 = new CheckResult(monitor, bucketStart.plusSeconds(120), CheckStatus.UP, 200, 200, null, null, 0);
        CheckResult r3 = new CheckResult(monitor, bucketStart.plusSeconds(180), CheckStatus.DEGRADED, 200, 1500, null, null, 0);
        CheckResult r4 = new CheckResult(monitor, bucketStart.plusSeconds(240), CheckStatus.DOWN, 500, null, null, "500", 0);

        when(checkResultRepository.findByMonitor(eq(monitor), eq(bucketStart), eq(bucketEnd), isNull(), any(Pageable.class)))
                .thenReturn(new PageImpl<>(List.of(r1, r2, r3, r4)));

        when(metricAggregationRepository.findByMonitorAndBucketStart(monitor, bucketStart))
                .thenReturn(Optional.empty());

        aggregationJob.aggregateForMonitor(monitor, bucketStart, bucketEnd);

        ArgumentCaptor<MetricAggregation> captor = ArgumentCaptor.forClass(MetricAggregation.class);
        verify(metricAggregationRepository).save(captor.capture());

        MetricAggregation saved = captor.getValue();
        assertEquals(4, saved.getTotalChecks());
        assertEquals(2, saved.getUpChecks());
        assertEquals(1, saved.getDegradedChecks());
        assertEquals(1, saved.getDownChecks());
        assertEquals(100, saved.getMinLatencyMs());
        assertEquals(1500, saved.getMaxLatencyMs());
        assertNotNull(saved.getP50LatencyMs());
        assertNotNull(saved.getP95LatencyMs());
        assertNotNull(saved.getAvgLatencyMs());
    }
}
