package com.devpulse.alert.controller;

import com.devpulse.alert.dto.AlertDto;
import com.devpulse.alert.dto.AlertRuleDto;
import com.devpulse.alert.dto.UpdateAlertRuleRequest;
import com.devpulse.alert.model.AlertStatus;
import com.devpulse.alert.model.Severity;
import com.devpulse.alert.service.AlertService;
import com.devpulse.auth.security.CurrentUser;
import com.devpulse.auth.security.UserPrincipal;
import com.devpulse.common.response.PageResponse;
import jakarta.validation.Valid;
import org.springframework.data.domain.Pageable;
import org.springframework.data.domain.Sort;
import org.springframework.data.web.PageableDefault;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.time.Instant;
import java.util.List;
import java.util.UUID;

@RestController
@RequestMapping("/api/v1")
public class AlertController {

    private final AlertService alertService;

    public AlertController(AlertService alertService) {
        this.alertService = alertService;
    }

    @GetMapping("/alerts")
    public ResponseEntity<PageResponse<AlertDto>> listAlerts(
            @RequestParam(name = "status", required = false) List<AlertStatus> status,
            @RequestParam(name = "severity", required = false) Severity severity,
            @RequestParam(name = "monitorId", required = false) UUID monitorId,
            @RequestParam(name = "from", required = false) Instant from,
            @RequestParam(name = "to", required = false) Instant to,
            @RequestParam(name = "scope", required = false) String scope,
            @PageableDefault(size = 20, sort = "firstTriggeredAt", direction = Sort.Direction.DESC) Pageable pageable,
            @CurrentUser UserPrincipal currentUser
    ) {
        return ResponseEntity.ok(alertService.listAlerts(status, severity, monitorId, from, to, pageable, currentUser, scope));
    }

    @GetMapping("/alerts/{id}")
    public ResponseEntity<AlertDto> getAlert(
            @PathVariable UUID id,
            @CurrentUser UserPrincipal currentUser
    ) {
        return ResponseEntity.ok(alertService.getAlert(id, currentUser));
    }

    @PostMapping("/alerts/{id}/acknowledge")
    public ResponseEntity<AlertDto> acknowledgeAlert(
            @PathVariable UUID id,
            @CurrentUser UserPrincipal currentUser
    ) {
        return ResponseEntity.ok(alertService.acknowledgeAlert(id, currentUser));
    }

    @PostMapping("/alerts/{id}/resolve")
    public ResponseEntity<AlertDto> resolveAlert(
            @PathVariable UUID id,
            @CurrentUser UserPrincipal currentUser
    ) {
        return ResponseEntity.ok(alertService.resolveAlert(id, currentUser));
    }

    @GetMapping("/monitors/{id}/alert-rules")
    public ResponseEntity<List<AlertRuleDto>> getAlertRules(
            @PathVariable UUID id,
            @CurrentUser UserPrincipal currentUser
    ) {
        return ResponseEntity.ok(alertService.getAlertRules(id, currentUser));
    }

    @PutMapping("/monitors/{id}/alert-rules/{ruleId}")
    public ResponseEntity<AlertRuleDto> updateAlertRule(
            @PathVariable UUID id,
            @PathVariable UUID ruleId,
            @Valid @RequestBody UpdateAlertRuleRequest request,
            @CurrentUser UserPrincipal currentUser
    ) {
        return ResponseEntity.ok(alertService.updateAlertRule(id, ruleId, request, currentUser));
    }
}
