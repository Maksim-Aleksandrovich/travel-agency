package com.university.tour;

import jakarta.persistence.LockModeType;
import org.springframework.data.jpa.repository.EntityGraph;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Lock;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import org.springframework.stereotype.Repository;

import java.math.BigDecimal;
import java.util.List;
import java.util.Optional;

@Repository
public interface TourRepository extends JpaRepository<Tour, Long> {

    @Lock(LockModeType.PESSIMISTIC_WRITE)
    @Query("SELECT t FROM Tour t WHERE t.id = :id")
    Optional<Tour> findByIdForUpdate(@Param("id") Long id);

    @Override
    @EntityGraph(attributePaths = {"hotel", "mealType", "transportType"})
    List<Tour> findAll();

    @Override
    @EntityGraph(attributePaths = {"hotel", "mealType", "transportType"})
    Optional<Tour> findById(Long id);

    @EntityGraph(attributePaths = {"hotel", "mealType", "transportType"})
    List<Tour> findByIsActiveTrue();

    @EntityGraph(attributePaths = {"hotel", "mealType", "transportType"})
    List<Tour> findByDestinationIgnoreCase(String destination);

    @EntityGraph(attributePaths = {"hotel", "mealType", "transportType"})
    List<Tour> findByDestinationContainingIgnoreCaseAndIsActiveTrue(String destination);

    List<Tour> findByTitleContainingIgnoreCaseAndIsActiveTrue(String title);

    List<Tour> findByPriceBetweenAndIsActiveTrue(BigDecimal minPrice, BigDecimal maxPrice);

    // --- ДОБАВЛЕННЫЕ МЕТОДЫ ---

    // 1. Поиск всех туров, привязанных к конкретному отелю (нужно для проверки при удалении отеля)
    List<Tour> findByHotelId(Long hotelId);

    // 2. Поиск туров по названию для админки (без фильтра по isActive, чтобы админ видел всё)
    List<Tour> findByTitleContainingIgnoreCase(String title);

    List<Tour> findByMealTypeId(Long mealTypeId);
    List<Tour> findByTransportTypeId(Long transportTypeId);
}