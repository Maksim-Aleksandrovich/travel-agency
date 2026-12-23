package com.university.hotel;

import com.university.hotel.dto.HotelDto;
import com.university.tour.TourService;
import jakarta.validation.Valid;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.*;

import java.util.List;

@RestController
@RequestMapping("/api/hotels")
public class HotelController {

    private final HotelService hotelService;
    private final TourService tourService;

    public HotelController(HotelService hotelService, TourService tourService) {
        this.hotelService = hotelService;
        this.tourService = tourService;
    }

    @GetMapping
    public ResponseEntity<List<Hotel>> getAllHotels() {
        return ResponseEntity.ok(hotelService.getAllHotels());
    }

    @GetMapping("/{id}")
    public ResponseEntity<Hotel> getHotelById(@PathVariable Long id) {
        return ResponseEntity.ok(hotelService.getHotelById(id));
    }

    @GetMapping("/search")
    public ResponseEntity<List<Hotel>> searchHotelsByCity(@RequestParam String city) {
        return ResponseEntity.ok(hotelService.searchByCity(city));
    }

    @PostMapping
    @PreAuthorize("hasAnyRole('EMPLOYEE', 'ADMIN')")
    public ResponseEntity<Hotel> createHotel(@Valid @RequestBody HotelDto dto) {
        Hotel createdHotel = hotelService.createHotel(dto);
        return ResponseEntity.status(HttpStatus.CREATED).body(createdHotel);
    }

    @PutMapping("/{id}")
    @PreAuthorize("hasAnyRole('EMPLOYEE', 'ADMIN')")
    public ResponseEntity<Hotel> updateHotel(@PathVariable Long id, @Valid @RequestBody HotelDto dto) {
        Hotel updatedHotel = hotelService.updateHotel(id, dto);
        return ResponseEntity.ok(updatedHotel);
    }

    @DeleteMapping("/{id}")
    @PreAuthorize("hasAnyRole('EMPLOYEE', 'ADMIN')")
    public ResponseEntity<Void> deleteHotel(
            @PathVariable Long id,
            @RequestParam(required = false) Long newHotelId) {
        tourService.deleteHotelWithReassignment(id, newHotelId);
        return ResponseEntity.noContent().build();
    }
}
