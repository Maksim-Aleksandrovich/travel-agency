package com.university.payment;

import com.university.common_enums.BookingStatus;
import com.university.common_enums.PaymentMethod;
import com.university.common_enums.Role;
import com.university.payment.dto.PaymentCreateDto;
import com.university.payment.dto.PaymentResponseDto;
import com.university.reservation.Document;
import com.university.reservation.DocumentRepository;
import com.university.reservation.Reservation;
import com.university.reservation.ReservationRepository;
import com.university.user.User;
import com.university.user.UserService;
import com.university.user.security.SecurityUtils;
import jakarta.persistence.EntityNotFoundException;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.security.access.AccessDeniedException;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.time.LocalDate;
import java.time.format.DateTimeFormatter;
import java.util.List;

@Service
public class PaymentService {

    private static final Logger log = LoggerFactory.getLogger(PaymentService.class);
    private static final DateTimeFormatter DATE_FMT = DateTimeFormatter.ofPattern("yyyy-MM-dd");
    private static final DateTimeFormatter TIME_FMT = DateTimeFormatter.ofPattern("HH:mm:ss");

    private final PaymentRepository paymentRepository;
    private final ReservationRepository reservationRepository;
    private final DocumentRepository documentRepository;
    private final UserService userService;

    public PaymentService(PaymentRepository paymentRepository,
                          ReservationRepository reservationRepository,
                          DocumentRepository documentRepository,
                          UserService userService) {
        this.paymentRepository = paymentRepository;
        this.reservationRepository = reservationRepository;
        this.documentRepository = documentRepository;
        this.userService = userService;
    }

    /**
     * Registers a staff-confirmed payment and generates a receipt document.
     */
    @Transactional
    public PaymentResponseDto processPayment(PaymentCreateDto dto) {
        if (dto.getAmount() == null || dto.getAmount().compareTo(BigDecimal.ZERO) <= 0) {
            throw new IllegalArgumentException("Сумма платежа должна быть больше нуля");
        }
        if (dto.getReservationId() == null) {
            throw new IllegalArgumentException("Необходимо указать бронирование для платежа");
        }

        User currentUser = SecurityUtils.getCurrentUser();
        if (currentUser.getRole() == Role.CLIENT) {
            throw new AccessDeniedException("Клиент должен использовать клиентский платёжный поток");
        }
        User registeredBy = userService.getUserById(currentUser.getId());

        Reservation reservation = reservationRepository.findByIdForUpdate(dto.getReservationId())
                .orElseThrow(() -> new EntityNotFoundException("Reservation not found with id: " + dto.getReservationId()));

        PaymentMethod method = dto.getPaymentMethod() != null ? dto.getPaymentMethod() : PaymentMethod.CASH;
        return executePayment(reservation, dto.getAmount(), registeredBy, method, false);
    }

    /**
     * Executes a client test-gateway payment for the full remaining balance of their own booking.
     * Amount is always calculated on the backend; frontend prices are never trusted.
     */
    @Transactional
    public PaymentResponseDto payAsClientTestFlow(Long reservationId) {
        if (reservationId == null) {
            throw new IllegalArgumentException("Необходимо указать бронирование для оплаты");
        }

        User currentUser = SecurityUtils.getCurrentUser();
        User actor = userService.getUserById(currentUser.getId());

        Reservation reservation = reservationRepository.findByIdForUpdate(reservationId)
                .orElseThrow(() -> new EntityNotFoundException("Reservation not found with id: " + reservationId));

        assertCanAccessReservation(reservation);

        BigDecimal totalPrice = reservation.getTotalPrice().setScale(2, RoundingMode.HALF_UP);
        BigDecimal alreadyPaid = paymentRepository.sumAmountByReservationId(reservation.getId())
                .setScale(2, RoundingMode.HALF_UP);
        BigDecimal remaining = totalPrice.subtract(alreadyPaid);

        if (remaining.compareTo(BigDecimal.ZERO) <= 0) {
            throw new IllegalStateException("Бронирование уже полностью оплачено");
        }

        return executePayment(reservation, remaining, actor, PaymentMethod.ONLINE_GATEWAY, true);
    }

    private PaymentResponseDto executePayment(Reservation reservation,
                                              BigDecimal requestedAmount,
                                              User actor,
                                              PaymentMethod paymentMethod,
                                              boolean isTestClientPayment) {
        if (reservation.getStatus() == BookingStatus.PENDING) {
            throw new IllegalStateException("Оплата недоступна: бронирование ещё не подтверждено менеджером");
        }
        if (reservation.getStatus() == BookingStatus.CANCELLED || reservation.getStatus() == BookingStatus.COMPLETED) {
            throw new IllegalStateException("Нельзя провести платёж для отменённого или завершённого бронирования");
        }
        if (reservation.getStatus() == BookingStatus.PAID) {
            throw new IllegalStateException("Бронирование уже полностью оплачено");
        }

        BigDecimal totalPrice = reservation.getTotalPrice().setScale(2, RoundingMode.HALF_UP);
        if (totalPrice.compareTo(BigDecimal.ZERO) <= 0) {
            throw new IllegalStateException("Стоимость бронирования должна быть больше нуля (добавьте туристов)");
        }

        BigDecimal amount = requestedAmount.setScale(2, RoundingMode.HALF_UP);
        BigDecimal alreadyPaid = paymentRepository.sumAmountByReservationId(reservation.getId())
                .setScale(2, RoundingMode.HALF_UP);
        BigDecimal remainingBefore = totalPrice.subtract(alreadyPaid);

        if (amount.compareTo(remainingBefore) > 0) {
            throw new IllegalStateException("Сумма платежа (" + amount + ") превышает остаток долга (" + remainingBefore + ")");
        }

        PaymentMethod resolvedMethod = paymentMethod != null ? paymentMethod : PaymentMethod.CASH;

        Payment payment = Payment.builder()
                .reservation(reservation)
                .amount(amount)
                .paymentMethod(resolvedMethod)
                .registeredByUser(actor)
                .build();

        Payment savedPayment = paymentRepository.save(payment);

        BigDecimal newPaidAmount = alreadyPaid.add(amount);
        BigDecimal remainingAfter = totalPrice.subtract(newPaidAmount);

        if (remainingAfter.compareTo(BigDecimal.ZERO) == 0) {
            boolean tourEnded = reservation.getTour() != null
                    && reservation.getTour().getEndDate() != null
                    && reservation.getTour().getEndDate().isBefore(LocalDate.now());
            reservation.setStatus(tourEnded ? BookingStatus.COMPLETED : BookingStatus.PAID);
            reservationRepository.save(reservation);
        }

        Document receipt = generateAndSaveReceipt(reservation, savedPayment, isTestClientPayment);

        log.info("Payment processed: paymentId={}, reservationId={}, amount={}, paidTotal={}, receipt={}",
                savedPayment.getId(), reservation.getId(), amount, newPaidAmount, receipt.getDocumentNumber());

        return toResponseDto(savedPayment, totalPrice, newPaidAmount, remainingAfter,
                reservation.getStatus(), receipt.getId(), receipt.getDocumentNumber());
    }

    private Document generateAndSaveReceipt(Reservation reservation, Payment payment, boolean isTestClientPayment) {
        String docNumber = String.format("RCP-%d-%d", reservation.getId(), payment.getId());
        String clientName = reservation.getClient() != null
                ? (reservation.getClient().getFirstName() + " " + reservation.getClient().getLastName()).trim()
                : "Клиент";
        String clientEmail = reservation.getClient() != null ? reservation.getClient().getEmail() : "";
        String tourTitle = reservation.getTour() != null ? reservation.getTour().getTitle() : "Тур";
        String dateStr = payment.getPaymentDate().format(DATE_FMT);
        String timeStr = payment.getPaymentDate().format(TIME_FMT);
        String modeLabel = isTestClientPayment ? "PAID (TEST PAYMENT)" : reservation.getStatus().name();
        String methodLabel = formatPaymentMethod(payment.getPaymentMethod());

        String receiptContent = String.join("\n",
                "КВИТАНЦИЯ ОБ ОПЛАТЕ / PAYMENT RECEIPT",
                "Номер документа: " + docNumber,
                "Номер бронирования: #" + reservation.getId(),
                "Клиент: " + clientName + (clientEmail.isBlank() ? "" : " (" + clientEmail + ")"),
                "Тур: " + tourTitle,
                "Сумма оплаты: " + payment.getAmount().setScale(2, RoundingMode.HALF_UP) + " BYN",
                "Способ оплаты: " + methodLabel,
                "Дата оплаты: " + dateStr,
                "Время оплаты: " + timeStr,
                "Статус оплаты: " + modeLabel
        );

        Document doc = Document.builder()
                .reservation(reservation)
                .documentType("PAYMENT_RECEIPT")
                .documentNumber(docNumber)
                .filePath("receipts/" + docNumber + ".txt")
                .content(receiptContent)
                .build();

        return documentRepository.save(doc);
    }

    @Transactional(readOnly = true)
    public PaymentResponseDto getPaymentById(Long id) {
        Payment payment = paymentRepository.findWithDetailsById(id)
                .orElseThrow(() -> new EntityNotFoundException("Payment not found with id: " + id));
        assertCanAccessReservation(payment.getReservation());

        BigDecimal totalPrice = payment.getReservation().getTotalPrice().setScale(2, RoundingMode.HALF_UP);
        BigDecimal paid = paymentRepository.sumAmountByReservationId(payment.getReservation().getId())
                .setScale(2, RoundingMode.HALF_UP);
        BigDecimal remaining = totalPrice.subtract(paid).max(BigDecimal.ZERO);

        return toResponseDto(payment, totalPrice, paid, remaining, payment.getReservation().getStatus(), null, null);
    }

    @Transactional(readOnly = true)
    public List<PaymentResponseDto> getPaymentsByReservation(Long reservationId) {
        Reservation reservation = reservationRepository.findById(reservationId)
                .orElseThrow(() -> new EntityNotFoundException("Reservation not found with id: " + reservationId));
        assertCanAccessReservation(reservation);

        BigDecimal totalPrice = reservation.getTotalPrice().setScale(2, RoundingMode.HALF_UP);
        BigDecimal paid = paymentRepository.sumAmountByReservationId(reservationId)
                .setScale(2, RoundingMode.HALF_UP);
        BigDecimal remaining = totalPrice.subtract(paid).max(BigDecimal.ZERO);

        return paymentRepository.findByReservationId(reservationId).stream()
                .map(p -> toResponseDto(p, totalPrice, paid, remaining, reservation.getStatus(), null, null))
                .toList();
    }

    @Transactional(readOnly = true)
    public List<PaymentResponseDto> getAllPayments() {
        List<Payment> allPayments = paymentRepository.findAll();
        java.util.Map<Long, BigDecimal> paidTotals = new java.util.HashMap<>();
        for (Payment p : allPayments) {
            if (p.getReservation() != null && p.getAmount() != null) {
                paidTotals.merge(p.getReservation().getId(), p.getAmount(), BigDecimal::add);
            }
        }
        return allPayments.stream()
                .map(p -> {
                    BigDecimal totalPrice = p.getReservation().getTotalPrice().setScale(2, RoundingMode.HALF_UP);
                    BigDecimal paid = paidTotals.getOrDefault(p.getReservation().getId(), BigDecimal.ZERO)
                            .setScale(2, RoundingMode.HALF_UP);
                    BigDecimal remaining = totalPrice.subtract(paid).max(BigDecimal.ZERO);
                    return toResponseDto(p, totalPrice, paid, remaining, p.getReservation().getStatus(), null, null);
                })
                .toList();
    }

    private void assertCanAccessReservation(Reservation reservation) {
        User currentUser = SecurityUtils.getCurrentUser();
        if (currentUser.getRole() == Role.CLIENT) {
            Long ownerId = reservation.getClient() != null ? reservation.getClient().getId() : null;
            if (!currentUser.getId().equals(ownerId)) {
                throw new AccessDeniedException("Нет доступа к платежам чужого бронирования");
            }
        }
    }

    private PaymentResponseDto toResponseDto(Payment payment,
                                             BigDecimal totalPrice,
                                             BigDecimal paidAmount,
                                             BigDecimal remainingAmount,
                                             BookingStatus reservationStatus,
                                             Long receiptDocumentId,
                                             String receiptDocumentNumber) {
        String registrarName = payment.getRegisteredByUser() != null
                ? ((payment.getRegisteredByUser().getFirstName() != null ? payment.getRegisteredByUser().getFirstName() : "")
                + " "
                + (payment.getRegisteredByUser().getLastName() != null ? payment.getRegisteredByUser().getLastName() : "")).trim()
                : "";
        return PaymentResponseDto.builder()
                .id(payment.getId())
                .reservationId(payment.getReservation().getId())
                .amount(payment.getAmount())
                .paymentMethod(payment.getPaymentMethod() != null ? payment.getPaymentMethod() : PaymentMethod.CASH)
                .paymentDate(payment.getPaymentDate())
                .registeredByUserId(payment.getRegisteredByUser() != null ? payment.getRegisteredByUser().getId() : null)
                .registeredByName(registrarName.isEmpty() ? null : registrarName)
                .registeredByEmail(payment.getRegisteredByUser() != null ? payment.getRegisteredByUser().getEmail() : null)
                .totalPrice(totalPrice)
                .paidAmount(paidAmount)
                .remainingAmount(remainingAmount)
                .reservationStatus(reservationStatus)
                .receiptDocumentId(receiptDocumentId)
                .receiptDocumentNumber(receiptDocumentNumber)
                .build();
    }

    private String formatPaymentMethod(PaymentMethod method) {
        if (method == null) {
            return "Наличные";
        }
        return switch (method) {
            case CASH -> "Наличные";
            case CARD -> "Банковская карта";
            case BANK_TRANSFER -> "Банковский перевод";
            case ERIP -> "ЕРИП / Расчёт";
            case ONLINE_GATEWAY -> "Онлайн-оплата";
        };
    }
}
