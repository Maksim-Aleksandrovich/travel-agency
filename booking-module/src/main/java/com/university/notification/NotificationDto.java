package com.university.notification;

import java.time.LocalDateTime;

public record NotificationDto(
        Long id,
        Long userId,
        Long senderId,
        String senderName,
        String senderRole,
        Long clientId,
        Long reservationId,
        Long tourId,
        String tourTitle,
        String message,
        Boolean isRead,
        LocalDateTime createdAt
) {
}
