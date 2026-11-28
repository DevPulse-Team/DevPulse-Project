package com.devpulse.check.controller;

import com.devpulse.auth.security.CurrentUser;
import com.devpulse.auth.security.UserPrincipal;
import com.devpulse.check.dto.CheckResultDto;
import com.devpulse.check.model.CheckStatus;
import com.devpulse.check.service.CheckHistoryService;
import com.devpulse.common.response.PageResponse;
import org.springframework.data.domain.Pageable;
import org.springframework.data.domain.Sort;
import org.springframework.data.web.PageableDefault;
import org.springframework.format.annotation.DateTimeFormat;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.time.Instant;
import java.util.UUID;

@RestController
@RequestMapping("/api/v1/monitors/{monitorId}/checks")
public class CheckHistoryController {

    private final CheckHistoryService checkHistoryService;

    public CheckHistoryController(CheckHistoryService checkHistoryService) {
        this.checkHistoryService = checkHistoryService;
    }

    @GetMapping
    public ResponseEntity<PageResponse<CheckResultDto>> getChecks(
            @PathVariable UUID monitorId,
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE_TIME) Instant from,
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE_TIME) Instant to,
            @RequestParam(required = false) CheckStatus status,
            @PageableDefault(size = 50, sort = "checkedAt", direction = Sort.Direction.DESC) Pageable pageable,
            @CurrentUser UserPrincipal currentUser
    ) {
        PageResponse<CheckResultDto> response = checkHistoryService.getChecksForMonitor(
                monitorId, from, to, status, pageable, currentUser
        );
        return ResponseEntity.ok(response);
    }
}
