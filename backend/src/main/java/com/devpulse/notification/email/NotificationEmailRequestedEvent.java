package com.devpulse.notification.email;

import java.util.UUID;

/** Raised inside the transaction that created a notification whose owner asked for email. */
public record NotificationEmailRequestedEvent(UUID notificationId) {
}
