package com.university.reservation.mapper;

import com.university.reservation.Reservation;
import com.university.reservation.Tourist;
import com.university.reservation.dto.TouristCreateDto;
import com.university.reservation.dto.TouristResponseDto;
import org.springframework.stereotype.Component;

@Component
public class TouristMapper {

    public Tourist toEntity(TouristCreateDto dto, Reservation reservation) {
        if (dto == null) {
            return null;
        }

        Tourist tourist = new Tourist();
        tourist.setReservation(reservation);
        tourist.setFullName(resolveFullName(dto));
        tourist.setPassportNumber(dto.getPassportNumber() != null ? dto.getPassportNumber().trim().toUpperCase() : null);
        tourist.setBirthDate(dto.getBirthDate());

        return tourist;
    }

    public String resolveFullName(TouristCreateDto dto) {
        if (dto.getFullName() != null && !dto.getFullName().isBlank()) {
            return dto.getFullName().trim();
        }
        String first = dto.getFirstName() != null ? dto.getFirstName().trim() : "";
        String last = dto.getLastName() != null ? dto.getLastName().trim() : "";
        return (first + " " + last).trim();
    }

    public TouristResponseDto toResponseDto(Tourist tourist) {
        if (tourist == null) {
            return null;
        }

        TouristResponseDto dto = new TouristResponseDto();
        dto.setId(tourist.getId());
        dto.setFullName(tourist.getFullName());
        dto.setPassportNumber(tourist.getPassportNumber());
        dto.setBirthDate(tourist.getBirthDate());

        return dto;
    }
}
