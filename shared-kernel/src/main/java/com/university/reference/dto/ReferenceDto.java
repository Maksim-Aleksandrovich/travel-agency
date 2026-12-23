package com.university.reference.dto;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;
import lombok.Getter;
import lombok.Setter;

@Getter
@Setter
public class ReferenceDto {

    @NotBlank(message = "Код справочника обязателен")
    @Size(max = 50, message = "Код не должен превышать 50 символов")
    private String code;

    @NotBlank(message = "Название справочника обязательно")
    @Size(max = 150, message = "Название не должно превышать 150 символов")
    private String name;
}
