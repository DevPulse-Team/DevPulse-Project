package com.devpulse.notification.model;

import com.devpulse.alert.model.Alert;
import com.devpulse.alert.model.Severity;
import com.devpulse.auth.model.User;
import com.devpulse.incident.model.Incident;
import com.devpulse.monitor.model.Monitor;
import jakarta.persistence.*;
import java.time.Instant;
import java.util.UUID;

@Entity
@Table(name = "notifications")
public class Notification {

    @Id
    @GeneratedValue(strategy = GenerationType.UUID)
    private UUID id;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "user_id", nullable = false)
    private User user;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false, length = 25)
    private NotificationType type;

    @Enumerated(EnumType.STRING)
    @Column(length = 8)
    private Severity severity;

    @Column(nullable = false, length = 200)
    private String title;

    @Column(length = 500)
    private String message;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "monitor_id")
    private Monitor monitor;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "alert_id")
    private Alert alert;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "incident_id")
    private Incident incident;

    @Column(name = "in_app", nullable = false)
    private boolean inApp = true;

    @Enumerated(EnumType.STRING)
    @Column(name = "email_status", nullable = false, length = 14)
    private NotificationEmailStatus emailStatus = NotificationEmailStatus.NOT_REQUESTED;

    @Column(name = "read_at")
    private Instant readAt;

    @Column(name = "created_at", nullable = false, updatable = false)
    private Instant createdAt = Instant.now();

    public Notification() {}

    public Notification(User user, NotificationType type, Severity severity, String title, String message,
                        Monitor monitor, Alert alert, Incident incident, boolean inApp, NotificationEmailStatus emailStatus) {
        this.user = user;
        this.type = type;
        this.severity = severity;
        this.title = title;
        this.message = message;
        this.monitor = monitor;
        this.alert = alert;
        this.incident = incident;
        this.inApp = inApp;
        this.emailStatus = emailStatus != null ? emailStatus : NotificationEmailStatus.NOT_REQUESTED;
    }

    public UUID getId() {
        return id;
    }

    public void setId(UUID id) {
        this.id = id;
    }

    public User getUser() {
        return user;
    }

    public void setUser(User user) {
        this.user = user;
    }

    public NotificationType getType() {
        return type;
    }

    public void setType(NotificationType type) {
        this.type = type;
    }

    public Severity getSeverity() {
        return severity;
    }

    public void setSeverity(Severity severity) {
        this.severity = severity;
    }

    public String getTitle() {
        return title;
    }

    public void setTitle(String title) {
        this.title = title;
    }

    public String getMessage() {
        return message;
    }

    public void setMessage(String message) {
        this.message = message;
    }

    public Monitor getMonitor() {
        return monitor;
    }

    public void setMonitor(Monitor monitor) {
        this.monitor = monitor;
    }

    public Alert getAlert() {
        return alert;
    }

    public void setAlert(Alert alert) {
        this.alert = alert;
    }

    public Incident getIncident() {
        return incident;
    }

    public void setIncident(Incident incident) {
        this.incident = incident;
    }

    public boolean isInApp() {
        return inApp;
    }

    public void setInApp(boolean inApp) {
        this.inApp = inApp;
    }

    public NotificationEmailStatus getEmailStatus() {
        return emailStatus;
    }

    public void setEmailStatus(NotificationEmailStatus emailStatus) {
        this.emailStatus = emailStatus;
    }

    public Instant getReadAt() {
        return readAt;
    }

    public void setReadAt(Instant readAt) {
        this.readAt = readAt;
    }

    public Instant getCreatedAt() {
        return createdAt;
    }

    public void setCreatedAt(Instant createdAt) {
        this.createdAt = createdAt;
    }
}
