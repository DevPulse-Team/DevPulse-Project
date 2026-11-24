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
           "AND (:from IS NULL OR c.checkedAt >= :from) " +
           "AND (:to IS NULL OR c.checkedAt <= :to) " +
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

    @Modifying
    @Query("DELETE FROM CheckResult c WHERE c.checkedAt < :cutoff")
    int deleteOlderThan(@Param("cutoff") Instant cutoff);
}
