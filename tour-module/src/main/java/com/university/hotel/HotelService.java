package com.university.hotel;

import com.university.hotel.dto.HotelDto;
import jakarta.persistence.EntityNotFoundException;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.List;

@Service
public class HotelService {

    private final HotelRepository hotelRepository;

    public HotelService(HotelRepository hotelRepository) {
        this.hotelRepository = hotelRepository;
    }

    @Transactional(readOnly = true)
    public List<Hotel> getAllHotels() {
        return hotelRepository.findAll();
    }

    @Transactional(readOnly = true)
    public Hotel getHotelById(Long id) {
        return hotelRepository.findById(id)
                .orElseThrow(() -> new EntityNotFoundException("Hotel not found with id: " + id));
    }

    @Transactional(readOnly = true)
    public List<Hotel> searchByCity(String city) {
        return hotelRepository.findByCityIgnoreCase(city);
    }

    @Transactional
    public Hotel createHotel(HotelDto dto) {
        Hotel hotel = Hotel.builder()
                .name(dto.getName().trim())
                .stars(dto.getStars())
                .city(dto.getCity().trim())
                .country(dto.getCountry().trim())
                .description(dto.getDescription())
                .build();
        return hotelRepository.save(hotel);
    }

    @Transactional
    public Hotel updateHotel(Long id, HotelDto dto) {
        Hotel existingHotel = getHotelById(id);

        existingHotel.setName(dto.getName().trim());
        existingHotel.setStars(dto.getStars());
        existingHotel.setCity(dto.getCity().trim());
        existingHotel.setCountry(dto.getCountry().trim());
        existingHotel.setDescription(dto.getDescription());

        return hotelRepository.save(existingHotel);
    }
}
