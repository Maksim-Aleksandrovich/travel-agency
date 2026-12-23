package com.university.tour;

import com.university.hotel.Hotel;
import com.university.hotel.HotelRepository;
import com.university.reference.MealType;
import com.university.reference.MealTypeRepository;
import com.university.reference.ReferenceUsageHandler;
import com.university.reference.TransportType;
import com.university.reference.TransportTypeRepository;
import com.university.tour.dto.TourRequestDto;
import jakarta.persistence.EntityNotFoundException;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.util.ArrayList;
import java.util.List;

@Service
public class TourService implements ReferenceUsageHandler {

    private final TourRepository tourRepository;
    private final MealTypeRepository mealTypeRepository;
    private final TransportTypeRepository transportTypeRepository;
    private final HotelRepository hotelRepository;
    private TourUsageHandler tourUsageHandler;

    public TourService(TourRepository tourRepository,
                       MealTypeRepository mealTypeRepository,
                       TransportTypeRepository transportTypeRepository,
                       HotelRepository hotelRepository) {
        this.tourRepository = tourRepository;
        this.mealTypeRepository = mealTypeRepository;
        this.transportTypeRepository = transportTypeRepository;
        this.hotelRepository = hotelRepository;
    }

    @Autowired(required = false)
    public void setTourUsageHandler(TourUsageHandler tourUsageHandler) {
        this.tourUsageHandler = tourUsageHandler;
    }

    @Transactional(readOnly = true)
    public List<Tour> getAllTours() {
        List<Tour> tours = tourRepository.findAll();
        tours.forEach(t -> t.getPhotos().size());
        return tours;
    }

    @Transactional(readOnly = true)
    public List<Tour> getActiveTours() {
        List<Tour> tours = tourRepository.findByIsActiveTrue();
        tours.forEach(t -> t.getPhotos().size());
        return tours;
    }

    @Transactional(readOnly = true)
    public Tour getTourById(Long id) {
        Tour tour = tourRepository.findById(id)
                .orElseThrow(() -> new EntityNotFoundException("Tour not found with id: " + id));
        tour.getPhotos().size();
        return tour;
    }

    @Transactional(readOnly = true)
    public List<Tour> searchByDestination(String destination) {
        List<Tour> tours = tourRepository.findByDestinationContainingIgnoreCaseAndIsActiveTrue(destination);
        tours.forEach(t -> t.getPhotos().size());
        return tours;
    }

    @Transactional
    public Tour createTour(TourRequestDto dto) {
        validateTourDatesAndPrice(dto);

        int totalSeats = dto.getTotalSeats() != null ? dto.getTotalSeats() : 15;
        Tour tour = Tour.builder()
                .title(dto.getTitle().trim())
                .description(dto.getDescription())
                .destination(dto.getDestination().trim())
                .price(dto.getPrice().setScale(2, RoundingMode.HALF_UP))
                .startDate(dto.getStartDate())
                .endDate(dto.getEndDate())
                .totalSeats(totalSeats)
                .availableSeats(totalSeats)
                .visaRequired(Boolean.TRUE.equals(dto.getVisaRequired()))
                .isActive(dto.getIsActive() != null ? dto.getIsActive() : true)
                .photos(dto.getPhotos() != null ? new ArrayList<>(dto.getPhotos()) : new ArrayList<>())
                .hotel(resolveHotel(dto.getHotelId()))
                .mealType(resolveMealType(dto.getMealTypeId()))
                .transportType(resolveTransportType(dto.getTransportTypeId()))
                .build();

        return tourRepository.save(tour);
    }

    @Transactional
    public Tour updateTour(Long id, TourRequestDto dto) {
        validateTourDatesAndPrice(dto);
        Tour existingTour = tourRepository.findByIdForUpdate(id)
                .orElseThrow(() -> new EntityNotFoundException("Tour not found with id: " + id));

        existingTour.setTitle(dto.getTitle().trim());
        existingTour.setDescription(dto.getDescription());
        existingTour.setDestination(dto.getDestination().trim());
        existingTour.setPrice(dto.getPrice().setScale(2, RoundingMode.HALF_UP));
        existingTour.setStartDate(dto.getStartDate());
        existingTour.setEndDate(dto.getEndDate());

        if (dto.getPhotos() != null) {
            existingTour.setPhotos(new ArrayList<>(dto.getPhotos()));
        }
        if (dto.getVisaRequired() != null) {
            existingTour.setVisaRequired(dto.getVisaRequired());
        }
        if (dto.getIsActive() != null) {
            existingTour.setIsActive(dto.getIsActive());
        }

        existingTour.setHotel(resolveHotel(dto.getHotelId()));
        existingTour.setMealType(resolveMealType(dto.getMealTypeId()));
        existingTour.setTransportType(resolveTransportType(dto.getTransportTypeId()));

        if (dto.getTotalSeats() != null && !dto.getTotalSeats().equals(existingTour.getTotalSeats())) {
            int currentTotal = existingTour.getTotalSeats() != null ? existingTour.getTotalSeats() : 15;
            int currentAvailable = existingTour.getAvailableSeats() != null ? existingTour.getAvailableSeats() : 15;
            int bookedSeats = currentTotal - currentAvailable;

            int newTotal = dto.getTotalSeats();
            if (newTotal < bookedSeats) {
                throw new IllegalStateException(
                        "Нельзя уменьшить вместимость ниже количества уже забронированных мест (" + bookedSeats + ")");
            }
            existingTour.setTotalSeats(newTotal);
            existingTour.setAvailableSeats(newTotal - bookedSeats);
        }

        return tourRepository.save(existingTour);
    }

    @Transactional
    public Tour setTourActive(Long id, boolean isActive) {
        Tour existingTour = tourRepository.findByIdForUpdate(id)
                .orElseThrow(() -> new EntityNotFoundException("Tour not found with id: " + id));
        existingTour.setIsActive(isActive);
        Tour saved = tourRepository.save(existingTour);
        if (saved.getHotel() != null) saved.getHotel().getName();
        if (saved.getMealType() != null) saved.getMealType().getCode();
        if (saved.getTransportType() != null) saved.getTransportType().getCode();
        saved.getPhotos().size();
        return saved;
    }

    /**
     * Permanently deletes a tour from the database after verifying no reservations reference it.
     */
    @Transactional
    public void deleteTour(Long id) {
        Tour tour = tourRepository.findByIdForUpdate(id)
                .orElseThrow(() -> new EntityNotFoundException("Tour not found with id: " + id));
        if (tourUsageHandler != null) {
            tourUsageHandler.assertTourCanBeDeleted(id);
        }
        tour.getPhotos().clear();
        tourRepository.delete(tour);
    }

    @Transactional
    public void deleteHotelWithReassignment(Long hotelId, Long newHotelId) {
        if (!hotelRepository.existsById(hotelId)) {
            throw new EntityNotFoundException("Hotel not found with id: " + hotelId);
        }
        if (newHotelId != null && newHotelId.equals(hotelId)) {
            throw new IllegalArgumentException("Нельзя заменить отель на самого себя");
        }

        List<Tour> linkedTours = tourRepository.findByHotelId(hotelId);
        if (!linkedTours.isEmpty()) {
            if (newHotelId == null) {
                throw new IllegalStateException(
                        "Невозможно удалить отель: к нему привязаны туры (" + linkedTours.size() + "). Укажите отель для замены.");
            }
            Hotel replacement = hotelRepository.findById(newHotelId)
                    .orElseThrow(() -> new EntityNotFoundException("Replacement hotel not found with id: " + newHotelId));
            for (Tour tour : linkedTours) {
                tour.setHotel(replacement);
            }
            tourRepository.saveAll(linkedTours);
        }
        hotelRepository.deleteById(hotelId);
    }

    @Override
    @Transactional
    public void beforeDeleteMealType(Long mealTypeId, Long replacementMealTypeId) {
        List<Tour> linkedTours = tourRepository.findByMealTypeId(mealTypeId);
        if (!linkedTours.isEmpty()) {
            if (replacementMealTypeId == null) {
                throw new IllegalStateException(
                        "Невозможно удалить тип питания: к нему привязаны туры (" + linkedTours.size() + "). Укажите замену.");
            }
            MealType replacement = mealTypeRepository.findById(replacementMealTypeId)
                    .orElseThrow(() -> new EntityNotFoundException("Replacement meal type not found with id: " + replacementMealTypeId));
            for (Tour tour : linkedTours) {
                tour.setMealType(replacement);
            }
            tourRepository.saveAll(linkedTours);
        }
    }

    @Override
    @Transactional
    public void beforeDeleteTransportType(Long transportTypeId, Long replacementTransportTypeId) {
        List<Tour> linkedTours = tourRepository.findByTransportTypeId(transportTypeId);
        if (!linkedTours.isEmpty()) {
            if (replacementTransportTypeId == null) {
                throw new IllegalStateException(
                        "Невозможно удалить тип транспорта: к нему привязаны туры (" + linkedTours.size() + "). Укажите замену.");
            }
            TransportType replacement = transportTypeRepository.findById(replacementTransportTypeId)
                    .orElseThrow(() -> new EntityNotFoundException("Replacement transport type not found with id: " + replacementTransportTypeId));
            for (Tour tour : linkedTours) {
                tour.setTransportType(replacement);
            }
            tourRepository.saveAll(linkedTours);
        }
    }

    private void validateTourDatesAndPrice(TourRequestDto dto) {
        if (dto.getPrice() == null || dto.getPrice().compareTo(BigDecimal.ZERO) <= 0) {
            throw new IllegalArgumentException("Цена тура должна быть больше нуля");
        }
        if (dto.getStartDate() != null && dto.getEndDate() != null && !dto.getEndDate().isAfter(dto.getStartDate())) {
            throw new IllegalArgumentException("Дата окончания тура должна быть позже даты начала");
        }
    }

    private Hotel resolveHotel(Long hotelId) {
        if (hotelId == null) return null;
        return hotelRepository.findById(hotelId)
                .orElseThrow(() -> new EntityNotFoundException("Hotel not found with id: " + hotelId));
    }

    private MealType resolveMealType(Long mealTypeId) {
        if (mealTypeId == null) return null;
        return mealTypeRepository.findById(mealTypeId)
                .orElseThrow(() -> new EntityNotFoundException("MealType not found with id: " + mealTypeId));
    }

    private TransportType resolveTransportType(Long transportTypeId) {
        if (transportTypeId == null) return null;
        return transportTypeRepository.findById(transportTypeId)
                .orElseThrow(() -> new EntityNotFoundException("TransportType not found with id: " + transportTypeId));
    }
}
