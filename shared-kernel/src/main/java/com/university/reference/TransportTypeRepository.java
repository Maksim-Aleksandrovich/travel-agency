package com.university.reference;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import java.util.Optional;

@Repository
public interface TransportTypeRepository extends JpaRepository<TransportType, Long> {

    // Поиск по коду
    Optional<TransportType> findByCode(String code);

    // Проверка существования по коду (для валидации)
    boolean existsByCode(String code);

    // Поиск по имени без учета регистра
    Optional<TransportType> findByNameIgnoreCase(String name);
}