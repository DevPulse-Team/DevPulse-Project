package com.devpulse.realtime.security;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.stereotype.Component;
import org.springframework.web.socket.CloseStatus;
import org.springframework.web.socket.WebSocketSession;

import java.io.IOException;
import java.time.Instant;
import java.util.*;
import java.util.concurrent.ConcurrentHashMap;

@Component
public class WebSocketSessionTracker {

    private static final Logger log = LoggerFactory.getLogger(WebSocketSessionTracker.class);
    public static final int MAX_SESSIONS_PER_USER = 5;

    public record TrackedSession(WebSocketSession session, UUID userId, Instant tokenExpiresAt) {}

    private final Map<String, WebSocketSession> rawSessions = new ConcurrentHashMap<>();
    private final Map<String, TrackedSession> authenticatedSessions = new ConcurrentHashMap<>();
    private final Map<UUID, Set<String>> userSessions = new ConcurrentHashMap<>();

    public void recordConnection(WebSocketSession session) {
        rawSessions.put(session.getId(), session);
    }

    public synchronized boolean authenticateSession(String sessionId, UUID userId, Instant tokenExpiresAt) {
        WebSocketSession session = rawSessions.get(sessionId);
        if (session == null) {
            log.warn("Cannot authenticate unknown raw session {}", sessionId);
            return false;
        }

        Set<String> sessionsForUser = userSessions.computeIfAbsent(userId, k -> ConcurrentHashMap.newKeySet());
        if (sessionsForUser.size() >= MAX_SESSIONS_PER_USER && !sessionsForUser.contains(sessionId)) {
            log.warn("Max concurrent WebSocket sessions ({}) exceeded for user {}", MAX_SESSIONS_PER_USER, userId);
            try {
                session.close(new CloseStatus(4001, "Max concurrent sessions exceeded"));
            } catch (IOException e) {
                log.error("Error closing session {}: {}", sessionId, e.getMessage());
            }
            return false;
        }

        sessionsForUser.add(sessionId);
        authenticatedSessions.put(sessionId, new TrackedSession(session, userId, tokenExpiresAt));
        log.debug("Session {} authenticated for user {} (active sessions: {})", sessionId, userId, sessionsForUser.size());
        return true;
    }

    public synchronized void unregisterSession(String sessionId) {
        rawSessions.remove(sessionId);
        TrackedSession tracked = authenticatedSessions.remove(sessionId);
        if (tracked != null) {
            Set<String> sessionsForUser = userSessions.get(tracked.userId());
            if (sessionsForUser != null) {
                sessionsForUser.remove(sessionId);
                if (sessionsForUser.isEmpty()) {
                    userSessions.remove(tracked.userId());
                }
            }
            log.debug("Session {} unregistered for user {}", sessionId, tracked.userId());
        }
    }

    public List<TrackedSession> getActiveAuthenticatedSessions() {
        return new ArrayList<>(authenticatedSessions.values());
    }

    public int getSessionCountForUser(UUID userId) {
        Set<String> sessions = userSessions.get(userId);
        return sessions != null ? sessions.size() : 0;
    }
}
