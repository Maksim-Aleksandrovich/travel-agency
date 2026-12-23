package com.university.payment;

import org.springframework.data.jpa.repository.EntityGraph;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import org.springframework.stereotype.Repository;

import java.math.BigDecimal;
import java.util.List;
import java.util.Optional;

@Repository
public interface PaymentRepository extends JpaRepository<Payment, Long> {

    @EntityGraph(attributePaths = {"reservation", "registeredByUser"})
    List<Payment> findByReservationId(Long reservationId);

    @Override
    @EntityGraph(attributePaths = {"reservation", "registeredByUser"})
    List<Payment> findAll();

    @EntityGraph(attributePaths = {"reservation", "registeredByUser"})
    Optional<Payment> findWithDetailsById(Long id);

    @Query("SELECT COALESCE(SUM(p.amount), 0) FROM Payment p WHERE p.reservation.id = :reservationId")
    BigDecimal sumAmountByReservationId(@Param("reservationId") Long reservationId);

    boolean existsByRegisteredByUserId(Long registeredByUserId);
}
