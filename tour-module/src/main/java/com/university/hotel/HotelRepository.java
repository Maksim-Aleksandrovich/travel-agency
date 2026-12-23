    package com.university.hotel;

    import org.springframework.data.jpa.repository.JpaRepository;
    import org.springframework.stereotype.Repository;

    import java.util.List;
    import java.util.Optional;

    @Repository
    public interface HotelRepository extends JpaRepository<Hotel, Long> {

        // Точный поиск отеля по названию и городу (нужен для предотвращения дубликатов и связывания в TourService)
        Optional<Hotel> findByNameAndCity(String name, String city);

        // Поиск по городу
        List<Hotel> findByCityIgnoreCase(String city);

        // Поиск по стране
        List<Hotel> findByCountryIgnoreCase(String country);

        // Поиск по количеству звёзд
        List<Hotel> findByStars(Integer stars);

        // Поиск по названию (частичное совпадение, без учета регистра)
        List<Hotel> findByNameContainingIgnoreCase(String name);
    }