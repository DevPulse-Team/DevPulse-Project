package com.devpulse.realtime.security;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Component;
import org.springframework.web.socket.CloseStatus;

import java.io.IOException;
import java.time.Instant;

@Component
public class SessionExpiryReaper {

    private static final Logger log = LoggerFactory.getLogger(SessionExpiryReaper.class);

    private final WebSocketSessionTracker sessionTracker;

    public SessionExpiryReaper(WebSocketSessionTracker sessionTracker) {
        this.sessionTracker = sessionTracker;
    }

    @Scheduled(fixedRate = 30000)
    public void reapExpiredSessions() {
        Instant now = Instant.now();
        for (WebSocketSessionTracker.TrackedSession tracked : sessionTracker.getActiveAuthenticatedSessions()) {
            if (tracked.tokenExpiresAt() != null && now.isAfter(tracked.tokenExpiresAt())) {
                log.info("Closing expired STOMP session {} for user {}", tracked.session().getId(), tracked.userId());
                try {
                    tracked.session().close(new CloseStatus(4002, "Token expired"));
                } catch (IOException e) {
                    log.error("Failed to close expired session {}: {}", tracked.session().getId(), e.getMessage());
                } finally {
                    sessionTracker.unregisterSession(tracked.session().getId());
                }
            }
        }
    }
}
