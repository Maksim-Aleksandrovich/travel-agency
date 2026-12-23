package com.university.reservation.dto;

import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Past;
import jakarta.validation.constraints.Pattern;
import lombok.Getter;
import lombok.Setter;

import java.time.LocalDate;

@Getter
@Setter
public class TouristCreateDto {

    private String fullName;
    private String firstName;
    private String lastName;

    @NotNull(message = "Номер паспорта обязателен")
    @Pattern(
            regexp = "^[A-Z]{2}\\d{7}$",
            message = "Паспорт должен содержать 2 заглавные буквы латиницы и 7 цифр (например, AB1234567)"
    )
    private String passportNumber;

    @NotNull(message = "Дата рождения обязательна")
    @Past(message = "Дата рождения должна быть в прошлом")
    private LocalDate birthDate;
}