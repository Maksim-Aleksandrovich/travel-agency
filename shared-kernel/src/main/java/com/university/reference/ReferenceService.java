package com.university.reference;

import com.university.reference.dto.ReferenceDto;
import jakarta.persistence.EntityNotFoundException;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.List;

@Service
public class ReferenceService {

    private final MealTypeRepository mealTypeRepository;
    private final TransportTypeRepository transportTypeRepository;
    private ReferenceUsageHandler usageHandler;

    public ReferenceService(MealTypeRepository mealTypeRepository,
                            TransportTypeRepository transportTypeRepository) {
        this.mealTypeRepository = mealTypeRepository;
        this.transportTypeRepository = transportTypeRepository;
    }

    @Autowired(required = false)
    public void setUsageHandler(ReferenceUsageHandler usageHandler) {
        this.usageHandler = usageHandler;
    }

    // --- MEAL TYPES (Типы питания) ---

    @Transactional(readOnly = true)
    public List<MealType> getAllMealTypes() {
        return mealTypeRepository.findAll();
    }

    @Transactional(readOnly = true)
    public MealType getMealTypeById(Long id) {
        return mealTypeRepository.findById(id)
                .orElseThrow(() -> new EntityNotFoundException("MealType not found with id: " + id));
    }

    @Transactional
    public MealType createMealType(ReferenceDto dto) {
        String code = dto.getCode().trim().toUpperCase();
        if (mealTypeRepository.findByCode(code).isPresent()) {
            throw new IllegalStateException("Тип питания с кодом '" + code + "' уже существует");
        }
        MealType mealType = MealType.builder()
                .code(code)
                .name(dto.getName().trim())
                .build();
        return mealTypeRepository.save(mealType);
    }

    @Transactional
    public MealType updateMealType(Long id, ReferenceDto dto) {
        MealType existing = getMealTypeById(id);
        String code = dto.getCode().trim().toUpperCase();
        mealTypeRepository.findByCode(code)
                .filter(other -> !other.getId().equals(id))
                .ifPresent(other -> {
                    throw new IllegalStateException("Тип питания с кодом '" + code + "' уже существует");
                });
        existing.setCode(code);
        existing.setName(dto.getName().trim());
        return mealTypeRepository.save(existing);
    }

    @Transactional
    public void deleteMealType(Long id, Long replacementMealTypeId) {
        if (!mealTypeRepository.existsById(id)) {
            throw new EntityNotFoundException("MealType not found with id: " + id);
        }
        if (replacementMealTypeId != null && replacementMealTypeId.equals(id)) {
            throw new IllegalArgumentException("Нельзя заменить тип питания на самого себя");
        }
        if (usageHandler != null) {
            usageHandler.beforeDeleteMealType(id, replacementMealTypeId);
        }
        mealTypeRepository.deleteById(id);
    }

    // --- TRANSPORT TYPES (Типы транспорта) ---

    @Transactional(readOnly = true)
    public List<TransportType> getAllTransportTypes() {
        return transportTypeRepository.findAll();
    }

    @Transactional(readOnly = true)
    public TransportType getTransportTypeById(Long id) {
        return transportTypeRepository.findById(id)
                .orElseThrow(() -> new EntityNotFoundException("TransportType not found with id: " + id));
    }

    @Transactional
    public TransportType createTransportType(ReferenceDto dto) {
        String code = dto.getCode().trim().toUpperCase();
        if (transportTypeRepository.findByCode(code).isPresent()) {
            throw new IllegalStateException("Тип транспорта с кодом '" + code + "' уже существует");
        }
        TransportType transportType = TransportType.builder()
                .code(code)
                .name(dto.getName().trim())
                .build();
        return transportTypeRepository.save(transportType);
    }

    @Transactional
    public TransportType updateTransportType(Long id, ReferenceDto dto) {
        TransportType existing = getTransportTypeById(id);
        String code = dto.getCode().trim().toUpperCase();
        transportTypeRepository.findByCode(code)
                .filter(other -> !other.getId().equals(id))
                .ifPresent(other -> {
                    throw new IllegalStateException("Тип транспорта с кодом '" + code + "' уже существует");
                });
        existing.setCode(code);
        existing.setName(dto.getName().trim());
        return transportTypeRepository.save(existing);
    }

    @Transactional
    public void deleteTransportType(Long id, Long replacementTransportTypeId) {
        if (!transportTypeRepository.existsById(id)) {
            throw new EntityNotFoundException("TransportType not found with id: " + id);
        }
        if (replacementTransportTypeId != null && replacementTransportTypeId.equals(id)) {
            throw new IllegalArgumentException("Нельзя заменить тип транспорта на самого себя");
        }
        if (usageHandler != null) {
            usageHandler.beforeDeleteTransportType(id, replacementTransportTypeId);
        }
        transportTypeRepository.deleteById(id);
    }
}
