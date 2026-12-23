package com.university.hotel.dto;

import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;
import lombok.Getter;
import lombok.Setter;

@Getter
@Setter
public class HotelDto {

    @NotBlank(message = "Название отеля обязательно")
    @Size(max = 200, message = "Название отеля не должно превышать 200 символов")
    private String name;

    @NotNull(message = "Звёздность отеля обязательна")
    @Min(value = 1, message = "Звёздность отеля должна быть от 1 до 5")
    @Max(value = 5, message = "Звёздность отеля должна быть от 1 до 5")
    private Integer stars;

    @NotBlank(message = "Город обязателен")
    @Size(max = 100, message = "Название города не должно превышать 100 символов")
    private String city;

    @NotBlank(message = "Страна обязательна")
    @Size(max = 100, message = "Название страны не должно превышать 100 символов")
    private String country;

    @Size(max = 5000, message = "Описание отеля слишком длинное")
    private String description;
}
