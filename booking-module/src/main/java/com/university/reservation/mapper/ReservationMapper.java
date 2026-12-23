package com.university.reservation.mapper;

import com.university.common_enums.BookingStatus;
import com.university.reservation.Reservation;
import com.university.reservation.Tourist;
import com.university.reservation.dto.ReservationCreateDto;
import com.university.reservation.dto.ReservationResponseDto;
import com.university.reservation.dto.TouristResponseDto;
import com.university.tour.Tour;
import com.university.user.User;
import org.springframework.stereotype.Component;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.util.List;

@Component
public class ReservationMapper {

    private final TouristMapper touristMapper;

    public ReservationMapper(TouristMapper touristMapper) {
        this.touristMapper = touristMapper;
    }

    public Reservation toEntity(ReservationCreateDto dto, Tour tour, User client, User createdByEmployee, int touristCount) {
        Reservation reservation = new Reservation();
        reservation.setTour(tour);
        reservation.setClient(client);
        reservation.setCreatedByEmployee(createdByEmployee);
        reservation.setStatus(BookingStatus.PENDING);
        reservation.setChangeRequestNotes(dto.getChangeRequestNotes());
        BigDecimal price = tour.getPrice()
                .multiply(BigDecimal.valueOf(touristCount))
                .setScale(2, RoundingMode.HALF_UP);
        reservation.setTotalPrice(price);
        return reservation;
    }

    public ReservationResponseDto toResponseDto(Reservation reservation, List<Tourist> tourists) {
        if (reservation == null) return null;

        Tour tour = reservation.getTour();
        User client = reservation.getClient();

        List<TouristResponseDto> touristDtos = tourists != null
                ? tourists.stream().map(touristMapper::toResponseDto).toList()
                : List.of();

        return ReservationResponseDto.builder()
                .id(reservation.getId())
                .tourId(tour != null ? tour.getId() : null)
                .tourTitle(tour != null ? tour.getTitle() : null)
                .tourPrice(tour != null ? tour.getPrice() : null)
                .tourStartDate(tour != null ? tour.getStartDate() : null)
                .tourEndDate(tour != null ? tour.getEndDate() : null)
                .clientId(client != null ? client.getId() : null)
                .clientFirstName(client != null ? client.getFirstName() : null)
                .clientLastName(client != null ? client.getLastName() : null)
                .clientEmail(client != null ? client.getEmail() : null)
                .clientPhone(client != null ? client.getPhone() : null)
                .status(reservation.getStatus())
                .totalPrice(reservation.getTotalPrice())
                .changeRequestNotes(reservation.getChangeRequestNotes())
                .createdAt(reservation.getCreatedAt())
                .tourists(touristDtos)
                .build();
    }
}
