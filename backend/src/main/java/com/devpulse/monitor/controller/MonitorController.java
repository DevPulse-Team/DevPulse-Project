package com.devpulse.monitor.controller;

import com.devpulse.auth.security.CurrentUser;
import com.devpulse.auth.security.UserPrincipal;
import com.devpulse.common.response.PageResponse;
import com.devpulse.monitor.dto.CreateMonitorRequest;
import com.devpulse.monitor.dto.MonitorResponse;
import com.devpulse.monitor.dto.MonitorSummaryResponse;
import com.devpulse.monitor.dto.UpdateMonitorRequest;
import com.devpulse.monitor.model.MonitorStatus;
import com.devpulse.monitor.service.MonitorService;
import jakarta.validation.Valid;
import org.springframework.data.domain.Pageable;
import org.springframework.data.domain.Sort;
import org.springframework.data.web.PageableDefault;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.util.UUID;

@RestController
@RequestMapping("/api/v1/monitors")
public class MonitorController {

    private final MonitorService monitorService;

    public MonitorController(MonitorService monitorService) {
        this.monitorService = monitorService;
    }

    @PostMapping
    public ResponseEntity<MonitorResponse> createMonitor(
            @Valid @RequestBody CreateMonitorRequest request,
            @CurrentUser UserPrincipal currentUser
    ) {
        MonitorResponse response = monitorService.createMonitor(request, currentUser);
        return ResponseEntity.status(HttpStatus.CREATED).body(response);
    }

    @GetMapping
    public ResponseEntity<PageResponse<MonitorSummaryResponse>> listMonitors(
            @RequestParam(required = false) MonitorStatus status,
            @RequestParam(required = false) String search,
            @RequestParam(required = false) String q,
            @RequestParam(required = false) String scope,
            @PageableDefault(size = 20, sort = "createdAt", direction = Sort.Direction.DESC) Pageable pageable,
            @CurrentUser UserPrincipal currentUser
    ) {
        PageResponse<MonitorSummaryResponse> response = monitorService.listMonitors(
                status, (q != null && !q.isBlank() ? q : search), scope, pageable, currentUser
        );
        return ResponseEntity.ok(response);
    }

    @GetMapping("/{id}")
    public ResponseEntity<MonitorResponse> getMonitor(
            @PathVariable UUID id,
            @CurrentUser UserPrincipal currentUser
    ) {
        return ResponseEntity.ok(monitorService.getMonitor(id, currentUser));
    }

    @PutMapping("/{id}")
    public ResponseEntity<MonitorResponse> updateMonitor(
            @PathVariable UUID id,
            @Valid @RequestBody UpdateMonitorRequest request,
            @CurrentUser UserPrincipal currentUser
    ) {
        return ResponseEntity.ok(monitorService.updateMonitor(id, request, currentUser));
    }

    @DeleteMapping("/{id}")
    public ResponseEntity<Void> deleteMonitor(
            @PathVariable UUID id,
            @CurrentUser UserPrincipal currentUser
    ) {
        monitorService.deleteMonitor(id, currentUser);
        return ResponseEntity.noContent().build();
    }

    @PostMapping("/{id}/pause")
    public ResponseEntity<MonitorResponse> pauseMonitor(
            @PathVariable UUID id,
            @CurrentUser UserPrincipal currentUser
    ) {
        return ResponseEntity.ok(monitorService.pauseMonitor(id, currentUser));
    }

    @PostMapping("/{id}/resume")
    public ResponseEntity<MonitorResponse> resumeMonitor(
            @PathVariable UUID id,
            @CurrentUser UserPrincipal currentUser
    ) {
        return ResponseEntity.ok(monitorService.resumeMonitor(id, currentUser));
    }
}
