package com.university.payment.dto;

import com.university.common_enums.BookingStatus;
import com.university.common_enums.PaymentMethod;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;

import java.math.BigDecimal;
import java.time.LocalDateTime;

@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class PaymentResponseDto {
    private Long id;
    private Long reservationId;
    private BigDecimal amount;
    private PaymentMethod paymentMethod;
    private LocalDateTime paymentDate;
    private Long registeredByUserId;
    private String registeredByName;
    private String registeredByEmail;
    private BigDecimal totalPrice;
    private BigDecimal paidAmount;
    private BigDecimal remainingAmount;
    private BookingStatus reservationStatus;
    private Long receiptDocumentId;
    private String receiptDocumentNumber;
}
