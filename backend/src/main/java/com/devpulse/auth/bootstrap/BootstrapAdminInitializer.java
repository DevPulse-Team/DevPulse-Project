package com.devpulse.auth.bootstrap;

import com.devpulse.auth.model.User;
import com.devpulse.auth.model.UserRole;
import com.devpulse.auth.repository.UserRepository;
import com.devpulse.settings.model.UserSettings;
import com.devpulse.settings.repository.UserSettingsRepository;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.boot.CommandLineRunner;
import org.springframework.core.env.Environment;
import org.springframework.core.env.Profiles;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Transactional;

import java.util.regex.Pattern;

/**
 * Creates the first ADMIN from DEVPULSE_ADMIN_EMAIL / DEVPULSE_ADMIN_PASSWORD when the users table is empty.
 * No credentials are hard-coded: in prod, missing variables abort startup; elsewhere bootstrap is skipped with a warning.
 */
@Component
public class BootstrapAdminInitializer implements CommandLineRunner {

    private static final Logger log = LoggerFactory.getLogger(BootstrapAdminInitializer.class);
    private static final Pattern PASSWORD_POLICY = Pattern.compile("^(?=.*[A-Za-z])(?=.*\\d).{12,128}$");

    private final UserRepository userRepository;
    private final UserSettingsRepository userSettingsRepository;
    private final PasswordEncoder passwordEncoder;
    private final Environment environment;
    private final String adminEmail;
    private final String adminPassword;

    public BootstrapAdminInitializer(
            UserRepository userRepository,
            UserSettingsRepository userSettingsRepository,
            PasswordEncoder passwordEncoder,
            Environment environment,
            @Value("${devpulse.bootstrap.admin-email:}") String adminEmail,
            @Value("${devpulse.bootstrap.admin-password:}") String adminPassword) {
        this.userRepository = userRepository;
        this.userSettingsRepository = userSettingsRepository;
        this.passwordEncoder = passwordEncoder;
        this.environment = environment;
        this.adminEmail = adminEmail;
        this.adminPassword = adminPassword;
    }

    @Override
    @Transactional
    public void run(String... args) {
        if (userRepository.count() > 0) {
            return;
        }
        boolean prod = environment.acceptsProfiles(Profiles.of("prod"));
        if (adminEmail.isBlank() || adminPassword.isBlank()) {
            if (prod) {
                throw new IllegalStateException(
                        "No users exist: DEVPULSE_ADMIN_EMAIL and DEVPULSE_ADMIN_PASSWORD must be set to bootstrap the first administrator");
            }
            log.warn("No users exist and DEVPULSE_ADMIN_EMAIL / DEVPULSE_ADMIN_PASSWORD are not set: bootstrap administrator not created");
            return;
        }
        String email = adminEmail.trim().toLowerCase();
        if (!PASSWORD_POLICY.matcher(adminPassword).matches() || adminPassword.equalsIgnoreCase(email)) {
            throw new IllegalStateException(
                    "DEVPULSE_ADMIN_PASSWORD must be 12-128 characters with at least one letter and one digit, and differ from the email");
        }

        User admin = userRepository.save(new User(email, "System Administrator", passwordEncoder.encode(adminPassword), UserRole.ADMIN));
        userSettingsRepository.save(new UserSettings(admin));
        log.info("Bootstrap administrator account created (id={})", admin.getId());
    }
}
