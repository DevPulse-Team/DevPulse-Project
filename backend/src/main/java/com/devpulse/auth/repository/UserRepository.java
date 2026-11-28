package com.devpulse.auth.repository;

import com.devpulse.auth.model.User;
import com.devpulse.auth.model.UserRole;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import org.springframework.stereotype.Repository;

import java.util.Optional;
import java.util.UUID;

@Repository
public interface UserRepository extends JpaRepository<User, UUID> {

    Optional<User> findByEmailIgnoreCase(String email);

    boolean existsByEmailIgnoreCase(String email);

    long countByRole(UserRole role);

    @Query("SELECT u FROM User u WHERE " +
           "(:role IS NULL OR u.role = :role) AND " +
           "(:enabled IS NULL OR u.enabled = :enabled) AND " +
           "(CAST(:q AS String) IS NULL OR LOWER(u.displayName) LIKE LOWER(CONCAT('%', CAST(:q AS String), '%')) OR LOWER(u.email) LIKE LOWER(CONCAT('%', CAST(:q AS String), '%')))")
    Page<User> searchUsers(@Param("q") String q,
                           @Param("role") UserRole role,
                           @Param("enabled") Boolean enabled,
                           Pageable pageable);
}
