package com.university.reservation.dto;

import lombok.Getter;
import lombok.Setter;
import java.time.LocalDate;

@Getter
@Setter
public class TouristResponseDto {
    private Long id;
    private String fullName;
    private String passportNumber;
    private LocalDate birthDate;
}