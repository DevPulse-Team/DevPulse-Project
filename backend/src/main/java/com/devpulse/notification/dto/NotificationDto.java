package com.devpulse.notification.dto;

import com.devpulse.alert.model.Severity;
import com.devpulse.notification.model.Notification;
import com.devpulse.notification.model.NotificationType;

import java.time.Instant;
import java.util.UUID;

public record NotificationDto(
        UUID id,
        NotificationType type,
        Severity severity,
        String title,
        String message,
        UUID monitorId,
        UUID alertId,
        UUID incidentId,
        Instant readAt,
        Instant createdAt
) {
    public static NotificationDto from(Notification notification) {
        return new NotificationDto(
                notification.getId(),
                notification.getType(),
                notification.getSeverity(),
                notification.getTitle(),
                notification.getMessage(),
                notification.getMonitor() != null ? notification.getMonitor().getId() : null,
                notification.getAlert() != null ? notification.getAlert().getId() : null,
                notification.getIncident() != null ? notification.getIncident().getId() : null,
                notification.getReadAt(),
                notification.getCreatedAt()
        );
    }
}
