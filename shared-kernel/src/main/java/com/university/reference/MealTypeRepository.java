package com.university.reference;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import java.util.Optional;

@Repository
public interface MealTypeRepository extends JpaRepository<MealType, Long> {

    // Поиск по коду (уже был)
    Optional<MealType> findByCode(String code);

    // Проверка существования по коду (нужно для валидации при создании/обновлении)
    boolean existsByCode(String code);

    // Поиск по имени без учета регистра
    Optional<MealType> findByNameIgnoreCase(String name);
}