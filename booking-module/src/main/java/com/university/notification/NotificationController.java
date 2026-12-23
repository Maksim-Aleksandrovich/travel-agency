package com.university.notification;

import com.university.user.security.SecurityUtils;
import jakarta.validation.Valid;
import jakarta.validation.constraints.NotBlank;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.*;

import java.util.List;

@RestController
@RequestMapping("/api/notifications")
public class NotificationController {

    private final NotificationService notificationService;

    public NotificationController(NotificationService notificationService) {
        this.notificationService = notificationService;
    }

    @GetMapping("/me")
    @PreAuthorize("isAuthenticated()")
    public ResponseEntity<List<NotificationDto>> getMyNotifications() {
        return ResponseEntity.ok(notificationService.getUserNotifications(SecurityUtils.getCurrentUserId()));
    }

    @GetMapping("/conversation/{clientId}")
    @PreAuthorize("hasAnyRole('EMPLOYEE', 'ADMIN') or #clientId == principal.id")
    public ResponseEntity<List<NotificationDto>> getClientConversation(@PathVariable Long clientId) {
        return ResponseEntity.ok(notificationService.getClientConversation(clientId));
    }

    @GetMapping("/peer/{peerUserId}")
    @PreAuthorize("hasAnyRole('EMPLOYEE', 'ADMIN')")
    public ResponseEntity<List<NotificationDto>> getPeerConversation(@PathVariable Long peerUserId) {
        return ResponseEntity.ok(notificationService.getPeerConversation(peerUserId));
    }

    @PatchMapping("/me/read-all")
    @PreAuthorize("isAuthenticated()")
    public ResponseEntity<Void> markMyNotificationsAsRead() {
        notificationService.markAllAsReadForUser(SecurityUtils.getCurrentUserId());
        return ResponseEntity.noContent().build();
    }

    @GetMapping("/user/{userId}")
    @PreAuthorize("hasRole('ADMIN') or #userId == principal.id")
    public ResponseEntity<List<NotificationDto>> getUserNotifications(@PathVariable Long userId) {
        return ResponseEntity.ok(notificationService.getUserNotifications(userId));
    }

    @GetMapping("/user/{userId}/unread")
    @PreAuthorize("hasRole('ADMIN') or #userId == principal.id")
    public ResponseEntity<List<NotificationDto>> getUnreadNotifications(@PathVariable Long userId) {
        return ResponseEntity.ok(notificationService.getUnreadUserNotifications(userId));
    }

    @PatchMapping("/{id}/read")
    @PreAuthorize("isAuthenticated()")
    public ResponseEntity<NotificationDto> markAsRead(@PathVariable Long id) {
        return ResponseEntity.ok(notificationService.markAsRead(id));
    }

    @PatchMapping("/user/{userId}/read-all")
    @PreAuthorize("hasRole('ADMIN') or #userId == principal.id")
    public ResponseEntity<Void> markAllAsRead(@PathVariable Long userId) {
        notificationService.markAllAsReadForUser(userId);
        return ResponseEntity.noContent().build();
    }

    @PostMapping
    @PreAuthorize("isAuthenticated()")
    public ResponseEntity<NotificationDto> createNotification(@Valid @RequestBody CreateNotificationRequest request) {
        NotificationDto created = notificationService.sendDirectMessage(request);
        return ResponseEntity.status(HttpStatus.CREATED).body(created);
    }

    public record CreateNotificationRequest(
            Long userId,
            @NotBlank(message = "Сообщение обязательно") String message,
            Long reservationId,
            Long tourId
    ) {}
}
