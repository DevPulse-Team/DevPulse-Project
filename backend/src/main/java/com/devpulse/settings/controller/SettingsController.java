package com.devpulse.settings.controller;

import com.devpulse.auth.security.OwnershipGuard;
import com.devpulse.settings.dto.*;
import com.devpulse.settings.service.SettingsService;
import jakarta.validation.Valid;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.*;

import java.util.UUID;

@RestController
@RequestMapping("/api/v1/settings")
public class SettingsController {

    private final SettingsService settingsService;
    private final OwnershipGuard ownershipGuard;

    public SettingsController(SettingsService settingsService, OwnershipGuard ownershipGuard) {
        this.settingsService = settingsService;
        this.ownershipGuard = ownershipGuard;
    }

    @GetMapping("/me")
    public ResponseEntity<UserSettingsDto> getMySettings() {
        UUID userId = ownershipGuard.requireCurrentUserId();
        return ResponseEntity.ok(settingsService.getUserSettings(userId));
    }

    @PutMapping("/me/general")
    public ResponseEntity<GeneralSettingsDto> updateGeneralSettings(@Valid @RequestBody GeneralSettingsDto request) {
        UUID userId = ownershipGuard.requireCurrentUserId();
        return ResponseEntity.ok(settingsService.updateGeneralSettings(userId, request));
    }

    @PutMapping("/me/monitoring")
    public ResponseEntity<MonitoringSettingsDto> updateMonitoringSettings(@Valid @RequestBody MonitoringSettingsDto request) {
        UUID userId = ownershipGuard.requireCurrentUserId();
        return ResponseEntity.ok(settingsService.updateMonitoringSettings(userId, request));
    }

    @PutMapping("/me/recommendations")
    public ResponseEntity<RecommendationSettingsDto> updateRecommendationSettings(@Valid @RequestBody RecommendationSettingsDto request) {
        UUID userId = ownershipGuard.requireCurrentUserId();
        return ResponseEntity.ok(settingsService.updateRecommendationSettings(userId, request));
    }

    @PutMapping("/me/notifications")
    public ResponseEntity<NotificationSettingsDto> updateNotificationSettings(@Valid @RequestBody NotificationSettingsDto request) {
        UUID userId = ownershipGuard.requireCurrentUserId();
        return ResponseEntity.ok(settingsService.updateNotificationSettings(userId, request));
    }

    @GetMapping("/system")
    @PreAuthorize("hasRole('ADMIN')")
    public ResponseEntity<SystemSettingsDto> getSystemSettings() {
        return ResponseEntity.ok(settingsService.getSystemSettings());
    }

    @PutMapping("/system")
    @PreAuthorize("hasRole('ADMIN')")
    public ResponseEntity<SystemSettingsDto> updateSystemSettings(@Valid @RequestBody SystemSettingsDto request) {
        UUID adminId = ownershipGuard.requireCurrentUserId();
        return ResponseEntity.ok(settingsService.updateSystemSettings(adminId, request));
    }
}
