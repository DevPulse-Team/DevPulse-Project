package com.devpulse.notification.email;

import com.devpulse.common.util.UrlMasker;
import com.devpulse.notification.model.Notification;
import com.devpulse.notification.model.NotificationType;

/** Plain-text notification emails. Never includes secrets or response bodies; monitor URLs are query-masked. */
public final class EmailTemplates {

    private EmailTemplates() {
    }

    public static String subject(Notification notification) {
        String prefix = switch (notification.getType()) {
            case ALERT_CREATED -> "[DevPulse] Alert";
            case INCIDENT_CREATED -> "[DevPulse] Incident opened";
            case INCIDENT_RESOLVED -> "[DevPulse] Incident resolved";
            case MONITOR_RECOVERED -> "[DevPulse] Recovered";
        };
        return prefix + ": " + notification.getTitle();
    }

    public static String body(Notification notification) {
        StringBuilder body = new StringBuilder();
        body.append(notification.getTitle()).append("\n\n");
        if (notification.getMessage() != null && !notification.getMessage().isBlank()) {
            body.append(notification.getMessage()).append("\n\n");
        }
        if (notification.getMonitor() != null) {
            body.append("Monitor: ").append(notification.getMonitor().getName()).append('\n');
            body.append("URL: ").append(UrlMasker.mask(notification.getMonitor().getUrl())).append('\n');
        }
        if (notification.getSeverity() != null && notification.getType() != NotificationType.INCIDENT_RESOLVED) {
            body.append("Severity: ").append(notification.getSeverity().name().toLowerCase()).append('\n');
        }
        body.append("Time (UTC): ").append(notification.getCreatedAt()).append("\n\n");
        body.append("You receive this email because email notifications are on in your DevPulse settings.\n");
        return body.toString();
    }
}
