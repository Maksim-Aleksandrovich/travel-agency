package com.university.reservation.dto;

import jakarta.validation.Valid;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;
import lombok.Getter;
import lombok.Setter;

import java.util.List;

@Getter
@Setter
public class ReservationCreateDto {
    private Long clientId;

    @NotNull(message = "Тур должен быть указан")
    private Long tourId;

    @Size(max = 2000, message = "Примечание не должно превышать 2000 символов")
    private String changeRequestNotes;

    @Valid
    private List<TouristCreateDto> tourists;
}
