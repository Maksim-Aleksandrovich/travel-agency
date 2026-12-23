package com.university.reservation;

import com.university.common_enums.BookingStatus;
import jakarta.persistence.LockModeType;
import org.springframework.data.jpa.repository.EntityGraph;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Lock;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import org.springframework.stereotype.Repository;

import java.util.List;
import java.util.Optional;

@Repository
public interface ReservationRepository extends JpaRepository<Reservation, Long> {

    @EntityGraph(attributePaths = {"client", "tour", "createdByEmployee"})
    List<Reservation> findByClientId(Long clientId);

    @Override
    @EntityGraph(attributePaths = {"client", "tour", "createdByEmployee"})
    List<Reservation> findAll();

    @Lock(LockModeType.PESSIMISTIC_WRITE)
    @Query("SELECT r FROM Reservation r WHERE r.id = :id")
    Optional<Reservation> findByIdForUpdate(@Param("id") Long id);

    @Query("SELECT COUNT(r) > 0 FROM Reservation r WHERE r.tour.id = :tourId AND r.status <> :excludedStatus")
    boolean existsActiveByTourId(@Param("tourId") Long tourId, @Param("excludedStatus") BookingStatus excludedStatus);

    boolean existsByTourId(Long tourId);

    boolean existsByClientIdOrCreatedByEmployeeId(Long clientId, Long createdByEmployeeId);
}
