package com.university.payment.dto;

import com.university.common_enums.PaymentMethod;
import jakarta.validation.constraints.DecimalMin;
import jakarta.validation.constraints.NotNull;
import lombok.Getter;
import lombok.Setter;

import java.math.BigDecimal;

@Getter
@Setter
public class PaymentCreateDto {

    @NotNull(message = "Необходимо указать бронирование для платежа")
    private Long reservationId;

    @NotNull(message = "Сумма платежа обязательна")
    @DecimalMin(value = "0.01", message = "Сумма платежа должна быть больше нуля")
    private BigDecimal amount;

    private PaymentMethod paymentMethod;
}
