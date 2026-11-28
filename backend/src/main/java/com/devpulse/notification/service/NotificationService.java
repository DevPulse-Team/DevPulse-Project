package com.devpulse.notification.service;

import com.devpulse.alert.model.Alert;
import com.devpulse.alert.model.Severity;
import com.devpulse.auth.model.User;
import com.devpulse.auth.security.UserPrincipal;
import com.devpulse.common.response.PageResponse;
import com.devpulse.common.exception.ResourceNotFoundException;
import com.devpulse.incident.model.Incident;
import com.devpulse.monitor.model.Monitor;
import com.devpulse.notification.email.NotificationEmailRequestedEvent;
import com.devpulse.notification.dto.NotificationDto;
import com.devpulse.notification.dto.UnreadCountResponse;
import com.devpulse.notification.model.Notification;
import com.devpulse.notification.model.NotificationEmailStatus;
import com.devpulse.notification.model.NotificationType;
import com.devpulse.notification.repository.NotificationRepository;
import com.devpulse.settings.model.UserSettings;
import com.devpulse.settings.repository.UserSettingsRepository;
import com.devpulse.realtime.model.NotificationCreatedPayload;
import com.devpulse.realtime.model.RealtimeEvent;
import com.devpulse.realtime.model.RealtimeEventType;
import com.devpulse.realtime.publisher.RealtimePublisher;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.context.ApplicationEventPublisher;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.Instant;
import java.util.Map;
import java.util.UUID;

@Service
@Transactional
public class NotificationService {

    private static final Logger log = LoggerFactory.getLogger(NotificationService.class);

    private final NotificationRepository notificationRepository;
    private final UserSettingsRepository userSettingsRepository;
    private final RealtimePublisher realtimePublisher;
    private final ApplicationEventPublisher eventPublisher;

    public NotificationService(NotificationRepository notificationRepository,
                               UserSettingsRepository userSettingsRepository,
                               RealtimePublisher realtimePublisher,
                               ApplicationEventPublisher eventPublisher) {
        this.notificationRepository = notificationRepository;
        this.userSettingsRepository = userSettingsRepository;
        this.realtimePublisher = realtimePublisher;
        this.eventPublisher = eventPublisher;
    }

    public void createNotification(User user, NotificationType type, Severity severity, String title,
                                   String message, Monitor monitor, Alert alert, Incident incident) {
        UserSettings settings = userSettingsRepository.findById(user.getId())
                .orElse(null);

        boolean inApp = settings == null || settings.isInAppNotifications();
        boolean emailRequested = settings != null && settings.isEmailNotifications();

        if (!inApp && !emailRequested) {
            log.debug("Notifications disabled for user {}", user.getId());
            return;
        }

        Notification notification = new Notification(
                user,
                type,
                severity,
                title,
                message,
                monitor,
                alert,
                incident,
                inApp,
                emailRequested ? NotificationEmailStatus.PENDING : NotificationEmailStatus.NOT_REQUESTED
        );

        Notification saved = notificationRepository.save(notification);
        log.debug("Created notification {} for user {}", saved.getId(), user.getId());

        if (emailRequested) {
            // Delivered after commit on the bounded mail executor (EmailSender).
            eventPublisher.publishEvent(new NotificationEmailRequestedEvent(saved.getId()));
        }

        if (inApp) {
            NotificationCreatedPayload payload = new NotificationCreatedPayload(
                    saved.getId(),
                    saved.getType(),
                    saved.getSeverity(),
                    saved.getTitle(),
                    saved.getMessage(),
                    monitor != null ? monitor.getId() : null,
                    alert != null ? alert.getId() : null,
                    incident != null ? incident.getId() : null,
                    saved.getCreatedAt()
            );
            realtimePublisher.publishNotificationEvent(
                    user.getId(),
                    RealtimeEvent.of(RealtimeEventType.NOTIFICATION_CREATED, payload)
            );
        }
    }

    @Transactional(readOnly = true)
    public PageResponse<NotificationDto> getNotifications(Boolean unreadOnly, Pageable pageable, UserPrincipal currentUser) {
        Page<Notification> page;
        if (Boolean.TRUE.equals(unreadOnly)) {
            page = notificationRepository.findByUserIdAndInAppTrueAndReadAtIsNull(currentUser.getId(), pageable);
        } else {
            page = notificationRepository.findByUserIdAndInAppTrue(currentUser.getId(), pageable);
        }
        return PageResponse.from(page.map(NotificationDto::from));
    }

    @Transactional(readOnly = true)
    public UnreadCountResponse getUnreadCount(UserPrincipal currentUser) {
        long count = notificationRepository.countUnreadByUserId(currentUser.getId());
        return new UnreadCountResponse(count);
    }

    public void markAsRead(UUID id, UserPrincipal currentUser) {
        Notification notification = notificationRepository.findByIdAndUserId(id, currentUser.getId())
                .orElseThrow(() -> new ResourceNotFoundException("Notification not found"));

        if (notification.getReadAt() == null) {
            notification.setReadAt(Instant.now());
            notificationRepository.save(notification);
        }
    }

    public Map<String, Integer> markAllAsRead(UserPrincipal currentUser) {
        int updated = notificationRepository.markAllAsReadForUser(currentUser.getId(), Instant.now());
        return Map.of("updated", updated);
    }
}
