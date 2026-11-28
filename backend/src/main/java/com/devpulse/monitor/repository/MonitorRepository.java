package com.devpulse.monitor.repository;

import com.devpulse.auth.model.User;
import com.devpulse.monitor.model.Monitor;
import com.devpulse.monitor.model.MonitorStatus;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import org.springframework.stereotype.Repository;

import java.time.Instant;
import java.util.List;
import java.util.Optional;
import java.util.UUID;

@Repository
public interface MonitorRepository extends JpaRepository<Monitor, UUID> {

    Optional<Monitor> findByIdAndDeletedAtIsNull(UUID id);

    Optional<Monitor> findByIdAndOwnerAndDeletedAtIsNull(UUID id, User owner);

    boolean existsByOwnerAndNameIgnoreCaseAndDeletedAtIsNull(User owner, String name);

    boolean existsByOwnerAndNameIgnoreCaseAndIdNotAndDeletedAtIsNull(User owner, String name, UUID id);

    long countByOwnerAndDeletedAtIsNull(User owner);

    @Query("SELECT m FROM Monitor m WHERE m.owner = :owner AND m.deletedAt IS NULL " +
           "AND (:status IS NULL OR m.status = :status) " +
           "AND (CAST(:search AS String) IS NULL OR LOWER(m.name) LIKE LOWER(CONCAT('%', CAST(:search AS String), '%')) OR LOWER(m.url) LIKE LOWER(CONCAT('%', CAST(:search AS String), '%')))")
    Page<Monitor> findAllByOwner(
            @Param("owner") User owner,
            @Param("status") MonitorStatus status,
            @Param("search") String search,
            Pageable pageable
    );

    @Query("SELECT m FROM Monitor m WHERE m.deletedAt IS NULL " +
           "AND (:status IS NULL OR m.status = :status) " +
           "AND (CAST(:search AS String) IS NULL OR LOWER(m.name) LIKE LOWER(CONCAT('%', CAST(:search AS String), '%')) OR LOWER(m.url) LIKE LOWER(CONCAT('%', CAST(:search AS String), '%')))")
    Page<Monitor> findAllActive(
            @Param("status") MonitorStatus status,
            @Param("search") String search,
            Pageable pageable
    );

    @Query("SELECT m FROM Monitor m WHERE m.enabled = true AND m.deletedAt IS NULL AND m.nextCheckAt <= :now ORDER BY m.nextCheckAt ASC")
    List<Monitor> findDueForCheck(@Param("now") Instant now, Pageable pageable);
}
