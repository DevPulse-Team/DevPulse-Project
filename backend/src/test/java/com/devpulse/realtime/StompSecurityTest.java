package com.devpulse.realtime;

import com.devpulse.auth.model.User;
import com.devpulse.auth.repository.UserRepository;
import com.devpulse.auth.security.JwtService;
import com.devpulse.realtime.security.SessionExpiryReaper;
import com.devpulse.realtime.security.StompChannelInterceptor;
import com.devpulse.realtime.security.WebSocketSessionTracker;
import io.jsonwebtoken.Claims;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.messaging.Message;
import org.springframework.messaging.MessageChannel;
import org.springframework.messaging.simp.stomp.StompCommand;
import org.springframework.messaging.simp.stomp.StompHeaderAccessor;
import org.springframework.messaging.support.MessageBuilder;
import org.springframework.security.access.AccessDeniedException;
import org.springframework.security.authentication.AuthenticationCredentialsNotFoundException;
import org.springframework.web.socket.WebSocketSession;

import java.io.IOException;
import java.time.Instant;
import java.util.Date;
import java.util.Optional;
import java.util.UUID;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.*;

@ExtendWith(MockitoExtension.class)
class StompSecurityTest {

    @Mock
    private JwtService jwtService;

    @Mock
    private UserRepository userRepository;

    @Mock
    private MessageChannel channel;

    @Mock
    private WebSocketSession webSocketSession;

    private WebSocketSessionTracker sessionTracker;
    private StompChannelInterceptor interceptor;
    private SessionExpiryReaper reaper;

    private UUID userId;
    private User user;

    @BeforeEach
    void setUp() {
        sessionTracker = new WebSocketSessionTracker();
        interceptor = new StompChannelInterceptor(jwtService, userRepository, sessionTracker);
        reaper = new SessionExpiryReaper(sessionTracker);

        userId = UUID.randomUUID();
        user = new User();
        user.setId(userId);
        user.setEnabled(true);
        user.setTokenVersion(1);
    }

    @Test
    void connect_withoutAuthorizationHeader_throwsAuthenticationException() {
        StompHeaderAccessor accessor = StompHeaderAccessor.create(StompCommand.CONNECT);
        Message<?> message = MessageBuilder.createMessage(new byte[0], accessor.getMessageHeaders());

        assertThrows(AuthenticationCredentialsNotFoundException.class, () ->
                interceptor.preSend(message, channel)
        );
    }

    @Test
    void connect_withValidToken_authenticatesAndRegisters() {
        String token = "valid-token";
        String sessionId = "sess-1";

        when(webSocketSession.getId()).thenReturn(sessionId);
        sessionTracker.recordConnection(webSocketSession);

        Claims claims = mock(Claims.class);
        when(claims.getSubject()).thenReturn(userId.toString());
        when(claims.get("ver", Integer.class)).thenReturn(1);
        when(claims.getExpiration()).thenReturn(Date.from(Instant.now().plusSeconds(3600)));

        when(jwtService.parseAndValidateToken(token)).thenReturn(claims);
        when(userRepository.findById(userId)).thenReturn(Optional.of(user));

        StompHeaderAccessor accessor = StompHeaderAccessor.create(StompCommand.CONNECT);
        accessor.setSessionId(sessionId);
        accessor.setLeaveMutable(true); // mirrors StompSubProtocolHandler, which hands interceptors a mutable accessor
        accessor.setNativeHeader("Authorization", "Bearer " + token);
        Message<?> message = MessageBuilder.createMessage(new byte[0], accessor.getMessageHeaders());

        Message<?> result = interceptor.preSend(message, channel);

        assertNotNull(result);
        StompHeaderAccessor resAccessor = StompHeaderAccessor.wrap(result);
        assertNotNull(resAccessor.getUser());
        assertEquals(userId.toString(), resAccessor.getUser().getName());
        assertEquals(1, sessionTracker.getSessionCountForUser(userId));
    }

    @Test
    void subscribe_toTopic_isDenied() {
        StompHeaderAccessor accessor = StompHeaderAccessor.create(StompCommand.SUBSCRIBE);
        accessor.setDestination("/topic/all");
        Message<?> message = MessageBuilder.createMessage(new byte[0], accessor.getMessageHeaders());

        assertThrows(AccessDeniedException.class, () ->
                interceptor.preSend(message, channel)
        );
    }

    @Test
    void subscribe_toUserQueue_isAllowed() {
        StompHeaderAccessor accessor = StompHeaderAccessor.create(StompCommand.SUBSCRIBE);
        accessor.setDestination("/user/queue/monitors");
        Message<?> message = MessageBuilder.createMessage(new byte[0], accessor.getMessageHeaders());

        Message<?> result = interceptor.preSend(message, channel);
        assertNotNull(result);
    }

    @Test
    void clientSend_isDenied() {
        StompHeaderAccessor accessor = StompHeaderAccessor.create(StompCommand.SEND);
        accessor.setDestination("/queue/monitors");
        Message<?> message = MessageBuilder.createMessage(new byte[0], accessor.getMessageHeaders());

        assertThrows(AccessDeniedException.class, () ->
                interceptor.preSend(message, channel)
        );
    }

    @Test
    void sessionLimit_max5SessionsPerUser() {
        for (int i = 1; i <= 5; i++) {
            WebSocketSession s = mock(WebSocketSession.class);
            when(s.getId()).thenReturn("sess-" + i);
            sessionTracker.recordConnection(s);
            boolean ok = sessionTracker.authenticateSession("sess-" + i, userId, Instant.now().plusSeconds(3600));
            assertTrue(ok);
        }

        WebSocketSession s6 = mock(WebSocketSession.class);
        when(s6.getId()).thenReturn("sess-6");
        sessionTracker.recordConnection(s6);
        boolean ok6 = sessionTracker.authenticateSession("sess-6", userId, Instant.now().plusSeconds(3600));
        assertFalse(ok6);
    }

    @Test
    void reaper_closesExpiredSessions() throws IOException {
        String sessionId = "expired-sess";
        when(webSocketSession.getId()).thenReturn(sessionId);
        sessionTracker.recordConnection(webSocketSession);
        sessionTracker.authenticateSession(sessionId, userId, Instant.now().minusSeconds(10));

        reaper.reapExpiredSessions();

        verify(webSocketSession, times(1)).close(any());
        assertEquals(0, sessionTracker.getSessionCountForUser(userId));
    }
}
