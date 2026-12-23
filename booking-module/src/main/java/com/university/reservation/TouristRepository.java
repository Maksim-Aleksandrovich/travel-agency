package com.university.reservation;

import com.university.common_enums.BookingStatus;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import org.springframework.stereotype.Repository;

import java.util.List;

@Repository
public interface TouristRepository extends JpaRepository<Tourist, Long> {
    List<Tourist> findByReservationId(Long reservationId);

    int countByReservationId(Long reservationId);

    boolean existsByReservationIdAndPassportNumberIgnoreCase(Long reservationId, String passportNumber);

    boolean existsByReservationIdAndPassportNumberIgnoreCaseAndIdNot(Long reservationId, String passportNumber, Long id);

    @Query("SELECT t FROM Tourist t WHERE t.reservation.tour.id = :tourId AND t.reservation.status <> :cancelledStatus")
    List<Tourist> findActiveByTourId(@Param("tourId") Long tourId, @Param("cancelledStatus") BookingStatus cancelledStatus);
}
