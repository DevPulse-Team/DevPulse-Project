package com.devpulse.incident.repository;

import com.devpulse.alert.model.Severity;
import com.devpulse.incident.model.Incident;
import com.devpulse.incident.model.IncidentCause;
import com.devpulse.incident.model.IncidentStatus;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.time.Instant;
import java.util.List;
import java.util.Optional;
import java.util.UUID;

public interface IncidentRepository extends JpaRepository<Incident, UUID> {

    Optional<Incident> findByMonitorIdAndStatusNot(UUID monitorId, IncidentStatus status);

    @Query("SELECT i FROM Incident i WHERE (:isAdmin = true OR i.monitor.owner.id = :ownerId) " +
            "AND (:statuses IS NULL OR i.status IN :statuses) " +
            "AND (:severity IS NULL OR i.severity = :severity) " +
            "AND (:monitorId IS NULL OR i.monitor.id = :monitorId) " +
            "AND (:cause IS NULL OR i.cause = :cause) " +
            "AND (cast(:from as timestamp) IS NULL OR i.startedAt >= :from) " +
            "AND (cast(:to as timestamp) IS NULL OR i.startedAt <= :to)")
    Page<Incident> findFiltered(
            @Param("isAdmin") boolean isAdmin,
            @Param("ownerId") UUID ownerId,
            @Param("statuses") List<IncidentStatus> statuses,
            @Param("severity") Severity severity,
            @Param("monitorId") UUID monitorId,
            @Param("cause") IncidentCause cause,
            @Param("from") Instant from,
            @Param("to") Instant to,
            Pageable pageable
    );

    @Query("SELECT i FROM Incident i WHERE i.id = :id AND (:isAdmin = true OR i.monitor.owner.id = :ownerId)")
    Optional<Incident> findByIdAndOwner(@Param("id") UUID id, @Param("ownerId") UUID ownerId, @Param("isAdmin") boolean isAdmin);

    @Query("SELECT i FROM Incident i WHERE i.monitor.owner.id = :ownerId " +
            "AND i.cause = :cause AND i.status = 'RESOLVED' AND i.id <> :excludeId " +
            "ORDER BY i.resolvedAt DESC")
    List<Incident> findSimilar(
            @Param("ownerId") UUID ownerId,
            @Param("cause") IncidentCause cause,
            @Param("excludeId") UUID excludeId,
            Pageable pageable
    );

    @Query("SELECT COUNT(i) FROM Incident i WHERE i.monitor.owner.id = :ownerId AND i.status <> 'RESOLVED'")
    long countOpenByOwnerId(@Param("ownerId") UUID ownerId);

    @Query("SELECT COUNT(i) FROM Incident i WHERE i.monitor.id IN :monitorIds AND i.status <> 'RESOLVED'")
    long countUnresolvedByMonitorIds(@Param("monitorIds") java.util.Collection<UUID> monitorIds);
}
