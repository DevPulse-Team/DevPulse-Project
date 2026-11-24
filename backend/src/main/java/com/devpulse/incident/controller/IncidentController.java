package com.devpulse.incident.controller;

import com.devpulse.alert.model.Severity;
import com.devpulse.auth.security.CurrentUser;
import com.devpulse.auth.security.UserPrincipal;
import com.devpulse.common.response.PageResponse;
import com.devpulse.incident.dto.IncidentDetailDto;
import com.devpulse.incident.dto.IncidentDto;
import com.devpulse.incident.model.IncidentCause;
import com.devpulse.incident.model.IncidentStatus;
import com.devpulse.incident.service.IncidentService;
import org.springframework.data.domain.Pageable;
import org.springframework.data.domain.Sort;
import org.springframework.data.web.PageableDefault;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.time.Instant;
import java.util.List;
import java.util.UUID;

@RestController
@RequestMapping("/api/v1/incidents")
public class IncidentController {

    private final IncidentService incidentService;

    public IncidentController(IncidentService incidentService) {
        this.incidentService = incidentService;
    }

    @GetMapping
    public ResponseEntity<PageResponse<IncidentDto>> listIncidents(
            @RequestParam(name = "status", required = false) List<IncidentStatus> status,
            @RequestParam(name = "severity", required = false) Severity severity,
            @RequestParam(name = "monitorId", required = false) UUID monitorId,
            @RequestParam(name = "cause", required = false) IncidentCause cause,
            @RequestParam(name = "from", required = false) Instant from,
            @RequestParam(name = "to", required = false) Instant to,
            @RequestParam(name = "scope", required = false) String scope,
            @PageableDefault(size = 20, sort = "startedAt", direction = Sort.Direction.DESC) Pageable pageable,
            @CurrentUser UserPrincipal currentUser
    ) {
        return ResponseEntity.ok(incidentService.listIncidents(status, severity, monitorId, cause, from, to, pageable, currentUser, scope));
    }

    @GetMapping("/{id}")
    public ResponseEntity<IncidentDetailDto> getIncident(
            @PathVariable UUID id,
            @CurrentUser UserPrincipal currentUser
    ) {
        return ResponseEntity.ok(incidentService.getIncident(id, currentUser));
    }

    @PostMapping("/{id}/acknowledge")
    public ResponseEntity<IncidentDetailDto> acknowledgeIncident(
            @PathVariable UUID id,
            @CurrentUser UserPrincipal currentUser
    ) {
        return ResponseEntity.ok(incidentService.acknowledgeIncident(id, currentUser));
    }

    @PostMapping("/{id}/resolve")
    public ResponseEntity<IncidentDetailDto> resolveIncident(
            @PathVariable UUID id,
            @CurrentUser UserPrincipal currentUser
    ) {
        return ResponseEntity.ok(incidentService.resolveIncident(id, currentUser));
    }

    @GetMapping("/{id}/similar")
    public ResponseEntity<List<IncidentDto>> getSimilarIncidents(
            @PathVariable UUID id,
            @RequestParam(name = "limit", defaultValue = "5") int limit,
            @CurrentUser UserPrincipal currentUser
    ) {
        return ResponseEntity.ok(incidentService.getSimilarIncidents(id, limit, currentUser));
    }
}
