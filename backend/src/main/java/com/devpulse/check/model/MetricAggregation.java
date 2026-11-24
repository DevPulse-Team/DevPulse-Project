package com.devpulse.check.model;

import com.devpulse.monitor.model.Monitor;
import jakarta.persistence.*;
import java.math.BigDecimal;
import java.time.Instant;

@Entity
@Table(name = "metric_aggregations", uniqueConstraints = {
        @UniqueConstraint(name = "uq_metric_agg", columnNames = {"monitor_id", "bucket_start"})
})
public class MetricAggregation {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "monitor_id", nullable = false)
    private Monitor monitor;

    @Column(name = "bucket_start", nullable = false)
    private Instant bucketStart;

    @Column(name = "total_checks", nullable = false)
    private int totalChecks;

    @Column(name = "up_checks", nullable = false)
    private int upChecks;

    @Column(name = "degraded_checks", nullable = false)
    private int degradedChecks;

    @Column(name = "down_checks", nullable = false)
    private int downChecks;

    @Column(name = "avg_latency_ms", precision = 10, scale = 2)
    private BigDecimal avgLatencyMs;

    @Column(name = "min_latency_ms")
    private Integer minLatencyMs;

    @Column(name = "max_latency_ms")
    private Integer maxLatencyMs;

    @Column(name = "p50_latency_ms", precision = 10, scale = 2)
    private BigDecimal p50LatencyMs;

    @Column(name = "p95_latency_ms", precision = 10, scale = 2)
    private BigDecimal p95LatencyMs;

    @Column(name = "p99_latency_ms", precision = 10, scale = 2)
    private BigDecimal p99LatencyMs;

    @Column(name = "created_at", nullable = false, updatable = false)
    private Instant createdAt = Instant.now();

    public MetricAggregation() {}

    public Long getId() {
        return id;
    }

    public void setId(Long id) {
        this.id = id;
    }

    public Monitor getMonitor() {
        return monitor;
    }

    public void setMonitor(Monitor monitor) {
        this.monitor = monitor;
    }

    public Instant getBucketStart() {
        return bucketStart;
    }

    public void setBucketStart(Instant bucketStart) {
        this.bucketStart = bucketStart;
    }

    public int getTotalChecks() {
        return totalChecks;
    }

    public void setTotalChecks(int totalChecks) {
        this.totalChecks = totalChecks;
    }

    public int getUpChecks() {
        return upChecks;
    }

    public void setUpChecks(int upChecks) {
        this.upChecks = upChecks;
    }

    public int getDegradedChecks() {
        return degradedChecks;
    }

    public void setDegradedChecks(int degradedChecks) {
        this.degradedChecks = degradedChecks;
    }

    public int getDownChecks() {
        return downChecks;
    }

    public void setDownChecks(int downChecks) {
        this.downChecks = downChecks;
    }

    public BigDecimal getAvgLatencyMs() {
        return avgLatencyMs;
    }

    public void setAvgLatencyMs(BigDecimal avgLatencyMs) {
        this.avgLatencyMs = avgLatencyMs;
    }

    public Integer getMinLatencyMs() {
        return minLatencyMs;
    }

    public void setMinLatencyMs(Integer minLatencyMs) {
        this.minLatencyMs = minLatencyMs;
    }

    public Integer getMaxLatencyMs() {
        return maxLatencyMs;
    }

    public void setMaxLatencyMs(Integer maxLatencyMs) {
        this.maxLatencyMs = maxLatencyMs;
    }

    public BigDecimal getP50LatencyMs() {
        return p50LatencyMs;
    }

    public void setP50LatencyMs(BigDecimal p50LatencyMs) {
        this.p50LatencyMs = p50LatencyMs;
    }

    public BigDecimal getP95LatencyMs() {
        return p95LatencyMs;
    }

    public void setP95LatencyMs(BigDecimal p95LatencyMs) {
        this.p95LatencyMs = p95LatencyMs;
    }

    public BigDecimal getP99LatencyMs() {
        return p99LatencyMs;
    }

    public void setP99LatencyMs(BigDecimal p99LatencyMs) {
        this.p99LatencyMs = p99LatencyMs;
    }

    public Instant getCreatedAt() {
        return createdAt;
    }

    public void setCreatedAt(Instant createdAt) {
        this.createdAt = createdAt;
    }
}
