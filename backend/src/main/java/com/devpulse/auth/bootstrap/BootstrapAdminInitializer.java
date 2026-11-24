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
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Component;

@Component
public class BootstrapAdminInitializer implements CommandLineRunner {

    private static final Logger log = LoggerFactory.getLogger(BootstrapAdminInitializer.class);

    private final UserRepository userRepository;
    private final UserSettingsRepository userSettingsRepository;
    private final PasswordEncoder passwordEncoder;
    private final String adminEmail;
    private final String adminPassword;

    public BootstrapAdminInitializer(
            UserRepository userRepository,
            UserSettingsRepository userSettingsRepository,
            PasswordEncoder passwordEncoder,
            @Value("${devpulse.bootstrap.admin-email:admin@devpulse.io}") String adminEmail,
            @Value("${devpulse.bootstrap.admin-password:AdminPassword123!}") String adminPassword) {
        this.userRepository = userRepository;
        this.userSettingsRepository = userSettingsRepository;
        this.passwordEncoder = passwordEncoder;
        this.adminEmail = adminEmail;
        this.adminPassword = adminPassword;
    }

    @Override
    public void run(String... args) {
        if (userRepository.count() == 0) {
            log.info("No users found in database. Initializing bootstrap administrator account.");
            String email = adminEmail.trim().toLowerCase();
            String hash = passwordEncoder.encode(adminPassword);

            User admin = new User(email, "System Administrator", hash, UserRole.ADMIN);
            admin = userRepository.save(admin);

            UserSettings settings = new UserSettings(admin);
            userSettingsRepository.save(settings);

            log.info("Bootstrap administrator account created successfully: {}", email);
        }
    }
}
