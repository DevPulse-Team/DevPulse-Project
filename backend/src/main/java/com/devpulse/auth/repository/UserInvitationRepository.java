package com.devpulse.auth.repository;

import com.devpulse.auth.model.UserInvitation;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import org.springframework.stereotype.Repository;

import java.time.Instant;
import java.util.List;
import java.util.Optional;
import java.util.UUID;

@Repository
public interface UserInvitationRepository extends JpaRepository<UserInvitation, UUID> {

    Optional<UserInvitation> findByTokenHash(String tokenHash);

    @Query("SELECT i FROM UserInvitation i WHERE LOWER(i.email) = LOWER(:email) AND i.acceptedAt IS NULL AND i.expiresAt > :now")
    Optional<UserInvitation> findActiveByEmail(@Param("email") String email, @Param("now") Instant now);

    @Query("SELECT i FROM UserInvitation i WHERE i.acceptedAt IS NULL AND i.expiresAt > :now ORDER BY i.createdAt DESC")
    List<UserInvitation> findAllPending(@Param("now") Instant now);

    boolean existsByEmailIgnoreCaseAndAcceptedAtIsNull(String email);
}
