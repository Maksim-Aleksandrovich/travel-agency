package com.university.reference;

import com.university.reference.dto.ReferenceDto;
import jakarta.validation.Valid;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.*;

import java.util.List;

@RestController
@RequestMapping("/api/references")
public class ReferenceController {

    private final ReferenceService referenceService;

    public ReferenceController(ReferenceService referenceService) {
        this.referenceService = referenceService;
    }

    // --- MEAL TYPES (Типы питания) ---

    @GetMapping("/meals")
    public List<MealType> getAllMealTypes() {
        return referenceService.getAllMealTypes();
    }

    @GetMapping("/meals/{id}")
    public MealType getMealTypeById(@PathVariable Long id) {
        return referenceService.getMealTypeById(id);
    }

    @PostMapping("/meals")
    @PreAuthorize("hasRole('ADMIN')")
    public ResponseEntity<MealType> createMealType(@Valid @RequestBody ReferenceDto dto) {
        MealType created = referenceService.createMealType(dto);
        return ResponseEntity.status(HttpStatus.CREATED).body(created);
    }

    @PutMapping("/meals/{id}")
    @PreAuthorize("hasRole('ADMIN')")
    public MealType updateMealType(@PathVariable Long id, @Valid @RequestBody ReferenceDto dto) {
        return referenceService.updateMealType(id, dto);
    }

    @DeleteMapping("/meals/{id}")
    @PreAuthorize("hasRole('ADMIN')")
    public ResponseEntity<Void> deleteMealType(
            @PathVariable Long id,
            @RequestParam(required = false) Long newMealTypeId) {
        referenceService.deleteMealType(id, newMealTypeId);
        return ResponseEntity.noContent().build();
    }

    // --- TRANSPORT TYPES (Типы транспорта) ---

    @GetMapping("/transport")
    public List<TransportType> getAllTransportTypes() {
        return referenceService.getAllTransportTypes();
    }

    @GetMapping("/transport/{id}")
    public TransportType getTransportTypeById(@PathVariable Long id) {
        return referenceService.getTransportTypeById(id);
    }

    @PostMapping("/transport")
    @PreAuthorize("hasRole('ADMIN')")
    public ResponseEntity<TransportType> createTransportType(@Valid @RequestBody ReferenceDto dto) {
        TransportType created = referenceService.createTransportType(dto);
        return ResponseEntity.status(HttpStatus.CREATED).body(created);
    }

    @PutMapping("/transport/{id}")
    @PreAuthorize("hasRole('ADMIN')")
    public TransportType updateTransportType(@PathVariable Long id, @Valid @RequestBody ReferenceDto dto) {
        return referenceService.updateTransportType(id, dto);
    }

    @DeleteMapping("/transport/{id}")
    @PreAuthorize("hasRole('ADMIN')")
    public ResponseEntity<Void> deleteTransportType(
            @PathVariable Long id,
            @RequestParam(required = false) Long newTransportTypeId) {
        referenceService.deleteTransportType(id, newTransportTypeId);
        return ResponseEntity.noContent().build();
    }
}
