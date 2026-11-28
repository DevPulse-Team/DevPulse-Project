package com.devpulse.notification.email;

import com.devpulse.common.util.SecretMasker;
import com.devpulse.notification.model.Notification;
import com.devpulse.notification.model.NotificationEmailStatus;
import com.devpulse.notification.repository.NotificationRepository;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.ObjectProvider;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.mail.MailException;
import org.springframework.mail.SimpleMailMessage;
import org.springframework.mail.javamail.JavaMailSender;
import org.springframework.scheduling.annotation.Async;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Propagation;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.transaction.event.TransactionPhase;
import org.springframework.transaction.event.TransactionalEventListener;

/**
 * Sends notification emails after the notification is committed, on the bounded {@code mailExecutor}.
 * Status moves PENDING -> SENT or FAILED. Failures are logged without secrets and never reach monitoring.
 */
@Component
public class EmailSender {

    private static final Logger log = LoggerFactory.getLogger(EmailSender.class);

    private final ObjectProvider<JavaMailSender> mailSender;
    private final NotificationRepository notificationRepository;
    private final String from;

    public EmailSender(ObjectProvider<JavaMailSender> mailSender,
                       NotificationRepository notificationRepository,
                       @Value("${devpulse.mail.from:DevPulse <no-reply@devpulse.local>}") String from) {
        this.mailSender = mailSender;
        this.notificationRepository = notificationRepository;
        this.from = from;
    }

    @Async("mailExecutor")
    @TransactionalEventListener(phase = TransactionPhase.AFTER_COMMIT)
    @Transactional(propagation = Propagation.REQUIRES_NEW)
    public void onEmailRequested(NotificationEmailRequestedEvent event) {
        Notification notification = notificationRepository.findById(event.notificationId()).orElse(null);
        if (notification == null || notification.getEmailStatus() != NotificationEmailStatus.PENDING) {
            return;
        }

        JavaMailSender sender = mailSender.getIfAvailable();
        if (sender == null) {
            log.warn("Email requested for notification {} but no SMTP server is configured", notification.getId());
            notification.setEmailStatus(NotificationEmailStatus.FAILED);
            return;
        }

        SimpleMailMessage message = new SimpleMailMessage();
        message.setFrom(from);
        message.setTo(notification.getUser().getEmail());
        message.setSubject(EmailTemplates.subject(notification));
        message.setText(EmailTemplates.body(notification));

        try {
            sender.send(message);
            notification.setEmailStatus(NotificationEmailStatus.SENT);
        } catch (MailException e) {
            notification.setEmailStatus(NotificationEmailStatus.FAILED);
            log.warn("Email for notification {} could not be sent: {}", notification.getId(), SecretMasker.mask(e.getMessage()));
        }
    }
}
