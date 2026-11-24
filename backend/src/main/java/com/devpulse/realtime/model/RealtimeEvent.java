package com.devpulse.realtime.model;

import java.time.Instant;
import java.util.UUID;

public record RealtimeEvent<T>(
        UUID eventId,
        RealtimeEventType type,
        Instant occurredAt,
        T payload
) {
    public static <T> RealtimeEvent<T> of(RealtimeEventType type, T payload) {
        return new RealtimeEvent<>(UUID.randomUUID(), type, Instant.now(), payload);
    }
}
