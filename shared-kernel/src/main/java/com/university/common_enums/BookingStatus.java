package com.university.common_enums;

public enum BookingStatus {
    PENDING,     // Ожидает обработки / подтверждения
    CONFIRMED,   // Подтверждено
    PAID,        // Оплачено
    CANCELLED,   // Отменено
    COMPLETED    // Завершено (тур пройден)
}