package com.university.reservation.dto;

import com.university.common_enums.BookingStatus;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.util.List;

@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class ReservationResponseDto {
    private Long id;
    private Long tourId;
    private String tourTitle;
    private BigDecimal tourPrice;
    private LocalDate tourStartDate;
    private LocalDate tourEndDate;
    private Long clientId;
    private String clientFirstName;
    private String clientLastName;
    private String clientEmail;
    private String clientPhone;
    private BookingStatus status;
    private BigDecimal totalPrice;
    private String changeRequestNotes;
    private LocalDateTime createdAt;
    private List<TouristResponseDto> tourists;
}
