package com.devpulse.notification;

import com.devpulse.alert.model.Severity;
import com.devpulse.auth.model.User;
import com.devpulse.auth.model.UserRole;
import com.devpulse.monitor.model.Monitor;
import com.devpulse.notification.email.EmailSender;
import com.devpulse.notification.email.NotificationEmailRequestedEvent;
import com.devpulse.notification.model.Notification;
import com.devpulse.notification.model.NotificationEmailStatus;
import com.devpulse.notification.model.NotificationType;
import com.devpulse.notification.repository.NotificationRepository;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.ArgumentCaptor;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.beans.factory.ObjectProvider;
import org.springframework.mail.MailSendException;
import org.springframework.mail.SimpleMailMessage;
import org.springframework.mail.javamail.JavaMailSender;

import java.time.Instant;
import java.util.Optional;
import java.util.UUID;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.doThrow;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

@ExtendWith(MockitoExtension.class)
class EmailSenderTest {

    @Mock private ObjectProvider<JavaMailSender> mailSenderProvider;
    @Mock private JavaMailSender javaMailSender;
    @Mock private NotificationRepository notificationRepository;

    private EmailSender emailSender;
    private Notification notification;

    @BeforeEach
    void setUp() {
        emailSender = new EmailSender(mailSenderProvider, notificationRepository, "DevPulse <no-reply@devpulse.test>");
        User owner = new User("owner@devpulse.test", "Owner", "hash", UserRole.USER);
        Monitor monitor = new Monitor(owner, "Payments API", "https://api.example.com/health?token=abc123");
        notification = new Notification(owner, NotificationType.INCIDENT_CREATED, Severity.CRITICAL, "Payments API is down",
                "3 consecutive checks failed", monitor, null, null, true, NotificationEmailStatus.PENDING);
        notification.setId(UUID.randomUUID());
        notification.setCreatedAt(Instant.parse("2026-11-28T10:00:00Z"));
        when(notificationRepository.findById(notification.getId())).thenReturn(Optional.of(notification));
    }

    @Test
    void sendsToTheOwnerWithMaskedUrlAndMarksSent() {
        when(mailSenderProvider.getIfAvailable()).thenReturn(javaMailSender);

        emailSender.onEmailRequested(new NotificationEmailRequestedEvent(notification.getId()));

        ArgumentCaptor<SimpleMailMessage> sent = ArgumentCaptor.forClass(SimpleMailMessage.class);
        verify(javaMailSender).send(sent.capture());
        assertThat(sent.getValue().getTo()).containsExactly("owner@devpulse.test");
        assertThat(sent.getValue().getSubject()).isEqualTo("[DevPulse] Incident opened: Payments API is down");
        assertThat(sent.getValue().getText()).contains("Payments API").doesNotContain("abc123");
        assertThat(notification.getEmailStatus()).isEqualTo(NotificationEmailStatus.SENT);
    }

    @Test
    void marksFailedWhenSmtpRejectsTheMessage() {
        when(mailSenderProvider.getIfAvailable()).thenReturn(javaMailSender);
        doThrow(new MailSendException("Connection refused")).when(javaMailSender).send(any(SimpleMailMessage.class));

        emailSender.onEmailRequested(new NotificationEmailRequestedEvent(notification.getId()));

        assertThat(notification.getEmailStatus()).isEqualTo(NotificationEmailStatus.FAILED);
    }

    @Test
    void marksFailedWhenNoSmtpServerIsConfigured() {
        when(mailSenderProvider.getIfAvailable()).thenReturn(null);

        emailSender.onEmailRequested(new NotificationEmailRequestedEvent(notification.getId()));

        assertThat(notification.getEmailStatus()).isEqualTo(NotificationEmailStatus.FAILED);
    }
}
