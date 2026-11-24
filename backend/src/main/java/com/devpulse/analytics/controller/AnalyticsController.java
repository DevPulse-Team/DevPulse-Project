package com.devpulse.analytics.controller;

import com.devpulse.analytics.dto.*;
import com.devpulse.analytics.service.AnalyticsService;
import com.devpulse.auth.security.CurrentUser;
import com.devpulse.auth.security.UserPrincipal;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.util.List;
import java.util.UUID;

@RestController
@RequestMapping("/api/v1/analytics")
public class AnalyticsController {

    private final AnalyticsService analyticsService;

    public AnalyticsController(AnalyticsService analyticsService) {
        this.analyticsService = analyticsService;
    }

    @GetMapping("/summary")
    public ResponseEntity<AnalyticsSummaryDto> getSummary(
            @RequestParam(required = false, defaultValue = "24h") String range,
            @RequestParam(required = false) UUID monitorId,
            @RequestParam(required = false) String scope,
            @CurrentUser UserPrincipal currentUser
    ) {
        return ResponseEntity.ok(analyticsService.getSummary(range, monitorId, scope, currentUser));
    }

    @GetMapping("/availability")
    public ResponseEntity<List<AvailabilityPointDto>> getAvailability(
            @RequestParam(required = false, defaultValue = "24h") String range,
            @RequestParam(required = false) UUID monitorId,
            @RequestParam(required = false) String scope,
            @CurrentUser UserPrincipal currentUser
    ) {
        return ResponseEntity.ok(analyticsService.getAvailabilitySeries(range, monitorId, scope, currentUser));
    }

    @GetMapping("/latency")
    public ResponseEntity<List<LatencyPointDto>> getLatency(
            @RequestParam(required = false, defaultValue = "24h") String range,
            @RequestParam(required = false) UUID monitorId,
            @RequestParam(required = false) String scope,
            @CurrentUser UserPrincipal currentUser
    ) {
        return ResponseEntity.ok(analyticsService.getLatencySeries(range, monitorId, scope, currentUser));
    }

    @GetMapping("/error-rate")
    public ResponseEntity<List<ErrorRatePointDto>> getErrorRate(
            @RequestParam(required = false, defaultValue = "24h") String range,
            @RequestParam(required = false) UUID monitorId,
            @RequestParam(required = false) String scope,
            @CurrentUser UserPrincipal currentUser
    ) {
        return ResponseEntity.ok(analyticsService.getErrorRateSeries(range, monitorId, scope, currentUser));
    }

    @GetMapping("/slowest-monitors")
    public ResponseEntity<List<SlowestMonitorDto>> getSlowestMonitors(
            @RequestParam(required = false, defaultValue = "24h") String range,
            @RequestParam(required = false, defaultValue = "5") int limit,
            @CurrentUser UserPrincipal currentUser
    ) {
        return ResponseEntity.ok(analyticsService.getSlowestMonitors(range, limit, currentUser));
    }
}
