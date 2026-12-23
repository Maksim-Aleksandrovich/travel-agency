package com.university.tour.dto;

import com.university.tour.validation.ValidDateRange;
import jakarta.validation.constraints.DecimalMin;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Positive;
import jakarta.validation.constraints.Size;
import lombok.Getter;
import lombok.Setter;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.List;

@Getter
@Setter
@ValidDateRange
public class TourRequestDto {

    @NotBlank(message = "Название тура обязательно")
    @Size(max = 200, message = "Название тура не должно превышать 200 символов")
    private String title;

    @Size(max = 5000, message = "Описание тура слишком длинное")
    private String description;

    @NotBlank(message = "Направление обязательно")
    @Size(max = 150, message = "Направление не должно превышать 150 символов")
    private String destination;

    private Long hotelId;
    private Long mealTypeId;
    private Long transportTypeId;

    @NotNull(message = "Цена тура обязательна")
    @DecimalMin(value = "0.01", message = "Цена тура должна быть больше нуля")
    private BigDecimal price;

    @NotNull(message = "Дата начала тура обязательна")
    private LocalDate startDate;

    @NotNull(message = "Дата окончания тура обязательна")
    private LocalDate endDate;

    @NotNull(message = "Количество мест обязательно")
    @Positive(message = "Количество мест должно быть положительным")
    private Integer totalSeats;

    @NotNull(message = "Необходимо указать, требуется ли виза")
    private Boolean visaRequired;

    private Boolean isActive;

    private List<String> photos;
}
