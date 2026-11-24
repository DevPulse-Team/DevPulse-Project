package com.devpulse.check.repository;

import com.devpulse.check.model.MetricAggregation;
import com.devpulse.monitor.model.Monitor;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import org.springframework.stereotype.Repository;

import java.time.Instant;
import java.util.List;
import java.util.Optional;

@Repository
public interface MetricAggregationRepository extends JpaRepository<MetricAggregation, Long> {

    Optional<MetricAggregation> findByMonitorAndBucketStart(Monitor monitor, Instant bucketStart);

    List<MetricAggregation> findByMonitorAndBucketStartBetweenOrderByBucketStartAsc(
            Monitor monitor,
            Instant start,
            Instant end
    );

    @Modifying
    @Query("DELETE FROM MetricAggregation m WHERE m.bucketStart < :cutoff")
    int deleteOlderThan(@Param("cutoff") Instant cutoff);
}
