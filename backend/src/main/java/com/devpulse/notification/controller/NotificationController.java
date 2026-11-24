package com.devpulse.notification.controller;

import com.devpulse.auth.security.CurrentUser;
import com.devpulse.auth.security.UserPrincipal;
import com.devpulse.common.response.PageResponse;
import com.devpulse.notification.dto.NotificationDto;
import com.devpulse.notification.dto.UnreadCountResponse;
import com.devpulse.notification.service.NotificationService;
import org.springframework.data.domain.Pageable;
import org.springframework.data.domain.Sort;
import org.springframework.data.web.PageableDefault;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.util.Map;
import java.util.UUID;

@RestController
@RequestMapping("/api/v1/notifications")
public class NotificationController {

    private final NotificationService notificationService;

    public NotificationController(NotificationService notificationService) {
        this.notificationService = notificationService;
    }

    @GetMapping
    public ResponseEntity<PageResponse<NotificationDto>> getNotifications(
            @RequestParam(name = "unreadOnly", required = false) Boolean unreadOnly,
            @PageableDefault(size = 20, sort = "createdAt", direction = Sort.Direction.DESC) Pageable pageable,
            @CurrentUser UserPrincipal currentUser
    ) {
        return ResponseEntity.ok(notificationService.getNotifications(unreadOnly, pageable, currentUser));
    }

    @GetMapping("/unread-count")
    public ResponseEntity<UnreadCountResponse> getUnreadCount(@CurrentUser UserPrincipal currentUser) {
        return ResponseEntity.ok(notificationService.getUnreadCount(currentUser));
    }

    @PostMapping("/{id}/read")
    public ResponseEntity<Void> markAsRead(@PathVariable UUID id, @CurrentUser UserPrincipal currentUser) {
        notificationService.markAsRead(id, currentUser);
        return ResponseEntity.noContent().build();
    }

    @PostMapping("/read-all")
    public ResponseEntity<Map<String, Integer>> markAllAsRead(@CurrentUser UserPrincipal currentUser) {
        return ResponseEntity.ok(notificationService.markAllAsRead(currentUser));
    }
}
