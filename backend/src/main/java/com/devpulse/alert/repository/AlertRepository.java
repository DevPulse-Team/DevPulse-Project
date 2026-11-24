package com.devpulse.alert.repository;

import com.devpulse.alert.model.Alert;
import com.devpulse.alert.model.AlertStatus;
import com.devpulse.alert.model.Severity;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.time.Instant;
import java.util.List;
import java.util.Optional;
import java.util.UUID;

public interface AlertRepository extends JpaRepository<Alert, UUID> {

    Optional<Alert> findByRuleIdAndStatusNot(UUID ruleId, AlertStatus status);

    Optional<Alert> findTopByRuleIdAndStatusOrderByResolvedAtDesc(UUID ruleId, AlertStatus status);

    List<Alert> findByMonitorIdAndStatusNot(UUID monitorId, AlertStatus status);

    List<Alert> findByIncidentId(UUID incidentId);

    @Query("SELECT a FROM Alert a WHERE (:isAdmin = true OR a.monitor.owner.id = :ownerId) " +
            "AND (:statuses IS NULL OR a.status IN :statuses) " +
            "AND (:severity IS NULL OR a.severity = :severity) " +
            "AND (:monitorId IS NULL OR a.monitor.id = :monitorId) " +
            "AND (cast(:from as timestamp) IS NULL OR a.firstTriggeredAt >= :from) " +
            "AND (cast(:to as timestamp) IS NULL OR a.firstTriggeredAt <= :to)")
    Page<Alert> findFiltered(
            @Param("isAdmin") boolean isAdmin,
            @Param("ownerId") UUID ownerId,
            @Param("statuses") List<AlertStatus> statuses,
            @Param("severity") Severity severity,
            @Param("monitorId") UUID monitorId,
            @Param("from") Instant from,
            @Param("to") Instant to,
            Pageable pageable
    );

    @Query("SELECT a FROM Alert a WHERE a.id = :id AND (:isAdmin = true OR a.monitor.owner.id = :ownerId)")
    Optional<Alert> findByIdAndOwner(@Param("id") UUID id, @Param("ownerId") UUID ownerId, @Param("isAdmin") boolean isAdmin);

    @Query("SELECT COUNT(a) FROM Alert a WHERE a.monitor.owner.id = :ownerId AND a.status <> 'RESOLVED'")
    long countActiveByOwnerId(@Param("ownerId") UUID ownerId);
}
