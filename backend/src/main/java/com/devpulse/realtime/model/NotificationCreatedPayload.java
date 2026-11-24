package com.devpulse.realtime.model;

import com.devpulse.alert.model.Severity;
import com.devpulse.notification.model.NotificationType;

import java.time.Instant;
import java.util.UUID;

public record NotificationCreatedPayload(
        UUID notificationId,
        NotificationType type,
        Severity severity,
        String title,
        String message,
        UUID monitorId,
        UUID alertId,
        UUID incidentId,
        Instant createdAt
) {}
