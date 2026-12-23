package com.university.reservation;

import com.university.notification.NotificationRepository;
import com.university.payment.PaymentRepository;
import com.university.tour.TourUsageHandler;
import com.university.user.UserUsageHandler;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Transactional;

/**
 * Verifies foreign-key dependencies in booking-module before hard-deleting tours or users.
 */
@Component
public class BookingUsageHandlerImpl implements TourUsageHandler, UserUsageHandler {

    private final ReservationRepository reservationRepository;
    private final PaymentRepository paymentRepository;
    private final NotificationRepository notificationRepository;

    public BookingUsageHandlerImpl(ReservationRepository reservationRepository,
                                   PaymentRepository paymentRepository,
                                   NotificationRepository notificationRepository) {
        this.reservationRepository = reservationRepository;
        this.paymentRepository = paymentRepository;
        this.notificationRepository = notificationRepository;
    }

    @Override
    @Transactional(readOnly = true)
    public void assertTourCanBeDeleted(Long tourId) {
        if (reservationRepository.existsByTourId(tourId)) {
            throw new IllegalStateException(
                    "Невозможно удалить тур: к нему привязаны существующие бронирования. Сначала удалите связанные заявки.");
        }
    }

    @Override
    @Transactional
    public void assertUserCanBeDeleted(Long userId) {
        if (reservationRepository.existsByClientIdOrCreatedByEmployeeId(userId, userId)) {
            throw new IllegalStateException(
                    "Невозможно удалить пользователя: у него есть бронирования. Сначала удалите связанные заявки без платежей.");
        }
        if (paymentRepository.existsByRegisteredByUserId(userId)) {
            throw new IllegalStateException(
                    "Невозможно удалить пользователя: он зарегистрирован в истории платежей.");
        }
        notificationRepository.deleteByUserId(userId);
    }
}
