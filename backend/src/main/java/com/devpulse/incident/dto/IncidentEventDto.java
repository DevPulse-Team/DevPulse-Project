package com.devpulse.incident.dto;

import com.devpulse.incident.model.IncidentEvent;
import com.devpulse.incident.model.IncidentEventType;

import java.time.Instant;
import java.util.UUID;

public record IncidentEventDto(
        Long id,
        IncidentEventType eventType,
        UUID actorId,
        String message,
        Instant createdAt
) {
    public static IncidentEventDto from(IncidentEvent event) {
        return new IncidentEventDto(
                event.getId(),
                event.getEventType(),
                event.getActor() != null ? event.getActor().getId() : null,
                event.getMessage(),
                event.getCreatedAt()
        );
    }
}
