package com.devpulse.auth.security;

import com.devpulse.auth.model.User;
import com.devpulse.common.exception.ApiException;
import com.devpulse.common.exception.ErrorCode;
import io.jsonwebtoken.Claims;
import io.jsonwebtoken.ExpiredJwtException;
import io.jsonwebtoken.JwtException;
import io.jsonwebtoken.Jwts;
import io.jsonwebtoken.security.Keys;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.core.env.Environment;
import org.springframework.core.env.Profiles;
import org.springframework.stereotype.Service;

import javax.crypto.SecretKey;
import java.nio.charset.StandardCharsets;
import java.security.SecureRandom;
import java.time.Clock;
import java.time.Duration;
import java.time.Instant;
import java.util.Date;
import java.util.UUID;

@Service
public class JwtService {

    private static final Logger log = LoggerFactory.getLogger(JwtService.class);
    static final int MIN_SECRET_BYTES = 32;

    private final SecretKey signingKey;
    private final Duration accessTtl;
    private final Clock clock;

    @Autowired
    public JwtService(
            @Value("${devpulse.security.jwt.secret:}") String secret,
            @Value("${devpulse.security.jwt.access-ttl:PT15M}") Duration accessTtl,
            Clock clock,
            Environment environment) {
        this.signingKey = Keys.hmacShaKeyFor(resolveKeyBytes(secret, environment));
        this.accessTtl = accessTtl;
        this.clock = clock;
    }

    /** Test/utility constructor: the secret must already satisfy the length policy. */
    public JwtService(String secret, Duration accessTtl, Clock clock) {
        this.signingKey = Keys.hmacShaKeyFor(requireStrong(secret));
        this.accessTtl = accessTtl;
        this.clock = clock;
    }

    private static byte[] resolveKeyBytes(String secret, Environment environment) {
        if (secret != null && !secret.isBlank()) {
            return requireStrong(secret);
        }
        if (environment.acceptsProfiles(Profiles.of("prod"))) {
            throw new IllegalStateException("DEVPULSE_JWT_SECRET must be set (at least 32 bytes) in the prod profile");
        }
        log.warn("DEVPULSE_JWT_SECRET is not set: using an ephemeral random signing key (sessions end on restart). "
                + "Never run like this in production.");
        byte[] random = new byte[MIN_SECRET_BYTES];
        new SecureRandom().nextBytes(random);
        return random;
    }

    private static byte[] requireStrong(String secret) {
        byte[] keyBytes = secret.getBytes(StandardCharsets.UTF_8);
        if (keyBytes.length < MIN_SECRET_BYTES) {
            throw new IllegalStateException("DEVPULSE_JWT_SECRET must be at least " + MIN_SECRET_BYTES + " bytes long");
        }
        return keyBytes;
    }

    public String generateAccessToken(User user) {
        Instant now = clock.instant();
        Instant expiry = now.plus(accessTtl);

        return Jwts.builder()
                .subject(user.getId().toString())
                .claim("email", user.getEmail())
                .claim("displayName", user.getDisplayName())
                .claim("role", user.getRole().name())
                .claim("ver", user.getTokenVersion())
                .id(UUID.randomUUID().toString())
                .issuedAt(Date.from(now))
                .expiration(Date.from(expiry))
                .signWith(signingKey)
                .compact();
    }

    public Claims parseAndValidateToken(String token) {
        try {
            return Jwts.parser()
                    .verifyWith(signingKey)
                    .clock(() -> Date.from(clock.instant()))
                    .build()
                    .parseSignedClaims(token)
                    .getPayload();
        } catch (ExpiredJwtException e) {
            throw new ApiException(ErrorCode.AUTH_TOKEN_EXPIRED, "Token has expired");
        } catch (JwtException | IllegalArgumentException e) {
            throw new ApiException(ErrorCode.AUTH_TOKEN_INVALID, "Invalid token signature or format");
        }
    }

    public Duration getAccessTtl() {
        return accessTtl;
    }
}
