package com.devpulse.check.repository;

import com.devpulse.check.model.CheckResult;
import com.devpulse.check.model.CheckStatus;
import com.devpulse.monitor.model.Monitor;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import org.springframework.stereotype.Repository;

import java.time.Instant;
import java.util.List;
import java.util.UUID;

@Repository
public interface CheckResultRepository extends JpaRepository<CheckResult, Long> {

    @Query("SELECT c FROM CheckResult c WHERE c.monitor = :monitor " +
           "AND (cast(:from as timestamp) IS NULL OR c.checkedAt >= :from) " +
           "AND (cast(:to as timestamp) IS NULL OR c.checkedAt <= :to) " +
           "AND (:status IS NULL OR c.status = :status)")
    Page<CheckResult> findByMonitor(
            @Param("monitor") Monitor monitor,
            @Param("from") Instant from,
            @Param("to") Instant to,
            @Param("status") CheckStatus status,
            Pageable pageable
    );

    @Query("SELECT c FROM CheckResult c WHERE c.monitor.id = :monitorId AND c.checkedAt >= :since ORDER BY c.checkedAt ASC")
    List<CheckResult> findRecentChecks(@Param("monitorId") UUID monitorId, @Param("since") Instant since);

    /** Per monitor: [monitorId, totalChecks, checksNotDown] since the given instant. */
    @Query("SELECT c.monitor.id, COUNT(c), SUM(CASE WHEN c.status <> com.devpulse.check.model.CheckStatus.DOWN THEN 1 ELSE 0 END) " +
           "FROM CheckResult c WHERE c.monitor.id IN :monitorIds AND c.checkedAt >= :since GROUP BY c.monitor.id")
    List<Object[]> countChecksByMonitorSince(@Param("monitorIds") java.util.Collection<UUID> monitorIds, @Param("since") Instant since);

    @Modifying
    @Query("DELETE FROM CheckResult c WHERE c.checkedAt < :cutoff")
    int deleteOlderThan(@Param("cutoff") Instant cutoff);
}
