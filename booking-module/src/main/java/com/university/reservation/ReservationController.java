package com.university.reservation;

import com.university.common_enums.BookingStatus;
import com.university.reservation.dto.DocumentResponseDto;
import com.university.reservation.dto.ReservationCreateDto;
import com.university.reservation.dto.ReservationResponseDto;
import com.university.reservation.dto.TouristCreateDto;
import com.university.reservation.dto.TouristResponseDto;
import com.university.reservation.mapper.TouristMapper;
import jakarta.validation.Valid;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.*;

import java.util.List;

@RestController
@RequestMapping("/api/reservations")
public class ReservationController {

    private final ReservationService reservationService;
    private final TouristMapper touristMapper;

    public ReservationController(ReservationService reservationService, TouristMapper touristMapper) {
        this.reservationService = reservationService;
        this.touristMapper = touristMapper;
    }

    @GetMapping
    @PreAuthorize("hasAnyRole('EMPLOYEE', 'ADMIN')")
    public ResponseEntity<List<ReservationResponseDto>> getAllReservations() {
        return ResponseEntity.ok(reservationService.getAllReservationDtos());
    }

    @GetMapping("/{id}")
    @PreAuthorize("isAuthenticated()")
    public ResponseEntity<ReservationResponseDto> getReservationById(@PathVariable Long id) {
        return ResponseEntity.ok(reservationService.getReservationDtoById(id));
    }

    @GetMapping("/client/{clientId}")
    @PreAuthorize("hasAnyRole('EMPLOYEE', 'ADMIN') or #clientId == principal.id")
    public ResponseEntity<List<ReservationResponseDto>> getClientReservations(@PathVariable Long clientId) {
        return ResponseEntity.ok(reservationService.getClientReservationDtos(clientId));
    }

    @PostMapping
    @PreAuthorize("hasAnyRole('CLIENT', 'EMPLOYEE', 'ADMIN')")
    public ResponseEntity<ReservationResponseDto> createReservation(@Valid @RequestBody ReservationCreateDto dto) {
        ReservationResponseDto created = reservationService.createReservationDto(dto);
        return ResponseEntity.status(HttpStatus.CREATED).body(created);
    }

    @DeleteMapping("/{id}")
    @PreAuthorize("hasAnyRole('CLIENT', 'EMPLOYEE', 'ADMIN')")
    public ResponseEntity<Void> deleteReservation(@PathVariable Long id) {
        reservationService.deleteReservation(id);
        return ResponseEntity.noContent().build();
    }

    @PatchMapping("/{id}/status")
    @PreAuthorize("hasAnyRole('EMPLOYEE', 'ADMIN')")
    public ResponseEntity<ReservationResponseDto> updateStatus(
            @PathVariable Long id,
            @RequestParam BookingStatus status,
            @RequestParam(required = false) String reason) {
        ReservationResponseDto updated = reservationService.updateStatusDto(id, status, reason);
        return ResponseEntity.ok(updated);
    }

    @PatchMapping("/{id}/cancel")
    @PreAuthorize("isAuthenticated()")
    public ResponseEntity<ReservationResponseDto> cancelReservation(
            @PathVariable Long id,
            @RequestParam(required = false) String reason) {
        ReservationResponseDto cancelled = reservationService.cancelReservationDto(id, reason);
        return ResponseEntity.ok(cancelled);
    }

    // --- Туристы в бронировании ---

    @GetMapping("/{reservationId}/tourists")
    @PreAuthorize("isAuthenticated()")
    public ResponseEntity<List<TouristResponseDto>> getTourists(@PathVariable Long reservationId) {
        List<Tourist> tourists = reservationService.getTouristsByReservation(reservationId);
        List<TouristResponseDto> responseDtos = tourists.stream()
                .map(touristMapper::toResponseDto)
                .toList();
        return ResponseEntity.ok(responseDtos);
    }

    @PostMapping("/{reservationId}/tourists")
    @PreAuthorize("isAuthenticated()")
    public ResponseEntity<TouristResponseDto> addTourist(
            @PathVariable Long reservationId,
            @Valid @RequestBody TouristCreateDto dto) {
        Tourist added = reservationService.addTouristToReservation(reservationId, dto);
        return ResponseEntity.status(HttpStatus.CREATED).body(touristMapper.toResponseDto(added));
    }

    @PutMapping("/{reservationId}/tourists/{touristId}")
    @PreAuthorize("isAuthenticated()")
    public ResponseEntity<TouristResponseDto> updateTourist(
            @PathVariable Long reservationId,
            @PathVariable Long touristId,
            @Valid @RequestBody TouristCreateDto dto) {
        Tourist updated = reservationService.updateTourist(reservationId, touristId, dto);
        return ResponseEntity.ok(touristMapper.toResponseDto(updated));
    }

    @DeleteMapping("/{reservationId}/tourists/{touristId}")
    @PreAuthorize("isAuthenticated()")
    public ResponseEntity<Void> removeTourist(
            @PathVariable Long reservationId,
            @PathVariable Long touristId) {
        reservationService.removeTourist(reservationId, touristId);
        return ResponseEntity.noContent().build();
    }

    // --- Документы к бронированию ---

    @GetMapping("/{reservationId}/documents")
    @PreAuthorize("isAuthenticated()")
    public ResponseEntity<List<DocumentResponseDto>> getDocuments(@PathVariable Long reservationId) {
        return ResponseEntity.ok(reservationService.getDocumentsByReservation(reservationId));
    }

    @PostMapping("/{reservationId}/contract")
    @PreAuthorize("isAuthenticated()")
    public ResponseEntity<DocumentResponseDto> generateContract(@PathVariable Long reservationId) {
        return ResponseEntity.ok(reservationService.generateOrGetContract(reservationId));
    }

    @PostMapping("/{reservationId}/documents")
    @PreAuthorize("isAuthenticated()")
    public ResponseEntity<Document> addDocument(@PathVariable Long reservationId, @RequestBody Document document) {
        Document added = reservationService.addDocumentToReservation(reservationId, document);
        return ResponseEntity.status(HttpStatus.CREATED).body(added);
    }

    @DeleteMapping("/documents/{documentId}")
    @PreAuthorize("hasAnyRole('EMPLOYEE', 'ADMIN')")
    public ResponseEntity<Void> removeDocument(@PathVariable Long documentId) {
        reservationService.removeDocument(documentId);
        return ResponseEntity.noContent().build();
    }

    @GetMapping("/tour/{tourId}/tourists")
    @PreAuthorize("hasAnyRole('EMPLOYEE', 'ADMIN')")
    public ResponseEntity<List<TouristResponseDto>> getTouristsForTour(@PathVariable Long tourId) {
        List<Tourist> tourists = reservationService.getTouristsForTour(tourId);
        List<TouristResponseDto> responseDtos = tourists.stream()
                .map(touristMapper::toResponseDto)
                .toList();

        return ResponseEntity.ok(responseDtos);
    }
}
