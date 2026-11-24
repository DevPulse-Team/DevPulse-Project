package com.devpulse.realtime.security;

import com.devpulse.auth.model.User;
import com.devpulse.auth.repository.UserRepository;
import com.devpulse.auth.security.JwtService;
import io.jsonwebtoken.Claims;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.messaging.Message;
import org.springframework.messaging.MessageChannel;
import org.springframework.messaging.simp.stomp.StompCommand;
import org.springframework.messaging.simp.stomp.StompHeaderAccessor;
import org.springframework.messaging.support.ChannelInterceptor;
import org.springframework.messaging.support.MessageHeaderAccessor;
import org.springframework.security.access.AccessDeniedException;
import org.springframework.security.authentication.AuthenticationCredentialsNotFoundException;
import org.springframework.stereotype.Component;

import java.time.Instant;
import java.util.Optional;
import java.util.UUID;

@Component
public class StompChannelInterceptor implements ChannelInterceptor {

    private static final Logger log = LoggerFactory.getLogger(StompChannelInterceptor.class);

    private final JwtService jwtService;
    private final UserRepository userRepository;
    private final WebSocketSessionTracker sessionTracker;

    public StompChannelInterceptor(JwtService jwtService,
                                   UserRepository userRepository,
                                   WebSocketSessionTracker sessionTracker) {
        this.jwtService = jwtService;
        this.userRepository = userRepository;
        this.sessionTracker = sessionTracker;
    }

    @Override
    public Message<?> preSend(Message<?> message, MessageChannel channel) {
        StompHeaderAccessor accessor = MessageHeaderAccessor.getAccessor(message, StompHeaderAccessor.class);
        if (accessor == null) {
            return message;
        }

        if (StompCommand.CONNECT.equals(accessor.getCommand())) {
            handleConnect(accessor);
        } else if (StompCommand.SUBSCRIBE.equals(accessor.getCommand())) {
            handleSubscribe(accessor);
        } else if (StompCommand.SEND.equals(accessor.getCommand())) {
            // Reject any client SEND frames per spec (no client->server messages allowed in MVP)
            log.warn("Rejected client SEND command from STOMP session {}", accessor.getSessionId());
            throw new AccessDeniedException("Client messages are not permitted");
        }

        return message;
    }

    private void handleConnect(StompHeaderAccessor accessor) {
        String authHeader = accessor.getFirstNativeHeader("Authorization");
        if (authHeader == null || !authHeader.startsWith("Bearer ")) {
            log.warn("Missing or invalid Authorization header in STOMP CONNECT frame");
            throw new AuthenticationCredentialsNotFoundException("Missing Bearer token in CONNECT frame");
        }

        String token = authHeader.substring(7).trim();
        try {
            Claims claims = jwtService.parseAndValidateToken(token);
            String userIdStr = claims.getSubject();
            Integer tokenVersion = claims.get("ver", Integer.class);

            if (userIdStr == null || tokenVersion == null) {
                throw new AuthenticationCredentialsNotFoundException("Invalid token claims");
            }

            UUID userId = UUID.fromString(userIdStr);
            Optional<User> userOpt = userRepository.findById(userId);
            if (userOpt.isEmpty() || !userOpt.get().isEnabled() || userOpt.get().getTokenVersion() != tokenVersion) {
                log.warn("STOMP connect rejected for user {}: disabled or version mismatch", userIdStr);
                throw new AuthenticationCredentialsNotFoundException("User session invalid or disabled");
            }

            Instant expiresAt = claims.getExpiration() != null ? claims.getExpiration().toInstant() : null;
            String sessionId = accessor.getSessionId();
            if (sessionId != null) {
                boolean authenticated = sessionTracker.authenticateSession(sessionId, userId, expiresAt);
                if (!authenticated) {
                    throw new AccessDeniedException("Max concurrent sessions exceeded");
                }
            }

            // Set user principal name to the user ID
            accessor.setUser(new StompPrincipal(userId.toString()));

            // Store token expiry in session attributes for reference
            if (accessor.getSessionAttributes() != null && expiresAt != null) {
                accessor.getSessionAttributes().put("tokenExpiresAt", expiresAt);
            }

            log.info("STOMP session connected for user {}", userId);
        } catch (AccessDeniedException e) {
            throw e;
        } catch (Exception e) {
            log.warn("STOMP authentication failed: {}", e.getMessage());
            throw new AuthenticationCredentialsNotFoundException("STOMP authentication failed: " + e.getMessage());
        }
    }

    private void handleSubscribe(StompHeaderAccessor accessor) {
        String destination = accessor.getDestination();
        if (destination == null) {
            throw new AccessDeniedException("Missing subscription destination");
        }

        // Destinations must be under /user/queue/ or /queue/
        if (destination.startsWith("/topic/") || (!destination.startsWith("/user/") && !destination.startsWith("/queue/"))) {
            log.warn("Unauthorized subscription destination attempt: {}", destination);
            throw new AccessDeniedException("Unauthorized subscription destination: " + destination);
        }
    }
}
