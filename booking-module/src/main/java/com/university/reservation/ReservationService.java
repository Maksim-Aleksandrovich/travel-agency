package com.university.reservation;

import com.university.common_enums.BookingStatus;
import com.university.common_enums.Role;
import com.university.notification.Notification;
import com.university.notification.NotificationRepository;
import com.university.payment.PaymentRepository;
import com.university.reservation.dto.DocumentResponseDto;
import com.university.reservation.dto.ReservationCreateDto;
import com.university.reservation.dto.ReservationResponseDto;
import com.university.reservation.dto.TouristCreateDto;
import com.university.reservation.mapper.ReservationMapper;
import com.university.reservation.mapper.TouristMapper;
import com.university.tour.Tour;
import com.university.tour.TourRepository;
import com.university.user.User;
import com.university.user.UserService;
import com.university.user.security.SecurityUtils;
import jakarta.persistence.EntityNotFoundException;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.security.access.AccessDeniedException;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.time.LocalDate;
import java.util.HashSet;
import java.util.List;
import java.util.Optional;
import java.util.Set;

@Service
public class ReservationService {

    private static final Logger log = LoggerFactory.getLogger(ReservationService.class);

    private final ReservationRepository reservationRepository;
    private final TouristRepository touristRepository;
    private final DocumentRepository documentRepository;
    private final PaymentRepository paymentRepository;
    private final TourRepository tourRepository;
    private final UserService userService;
    private final NotificationRepository notificationRepository;
    private final ReservationMapper reservationMapper;
    private final TouristMapper touristMapper;

    public ReservationService(ReservationRepository reservationRepository,
                              TouristRepository touristRepository,
                              DocumentRepository documentRepository,
                              PaymentRepository paymentRepository,
                              TourRepository tourRepository,
                              UserService userService,
                              NotificationRepository notificationRepository,
                              ReservationMapper reservationMapper,
                              TouristMapper touristMapper) {
        this.reservationRepository = reservationRepository;
        this.touristRepository = touristRepository;
        this.documentRepository = documentRepository;
        this.paymentRepository = paymentRepository;
        this.tourRepository = tourRepository;
        this.userService = userService;
        this.notificationRepository = notificationRepository;
        this.reservationMapper = reservationMapper;
        this.touristMapper = touristMapper;
    }

    @Transactional
    public ReservationResponseDto getReservationDtoById(Long id) {
        Reservation reservation = getReservationById(id);
        return reservationMapper.toResponseDto(reservation, touristRepository.findByReservationId(id));
    }

    @Transactional
    public List<ReservationResponseDto> getAllReservationDtos() {
        List<Reservation> all = reservationRepository.findAll();
        synchronizeCompletedReservations(all);
        return all.stream()
                .map(r -> reservationMapper.toResponseDto(r, touristRepository.findByReservationId(r.getId())))
                .toList();
    }

    @Transactional
    public List<ReservationResponseDto> getClientReservationDtos(Long clientId) {
        return getClientReservations(clientId).stream()
                .map(r -> reservationMapper.toResponseDto(r, touristRepository.findByReservationId(r.getId())))
                .toList();
    }

    @Transactional
    public Reservation getReservationById(Long id) {
        Reservation reservation = reservationRepository.findById(id)
                .orElseThrow(() -> new EntityNotFoundException("Reservation not found with id: " + id));
        assertCanAccessReservation(reservation);
        syncCompletedStatusIfEligible(reservation);
        return reservation;
    }

    @Transactional
    public List<Reservation> getAllReservations() {
        List<Reservation> all = reservationRepository.findAll();
        synchronizeCompletedReservations(all);
        return all;
    }

    @Transactional
    public List<Reservation> getClientReservations(Long clientId) {
        User currentUser = SecurityUtils.getCurrentUser();
        if (currentUser.getRole() == Role.CLIENT && !currentUser.getId().equals(clientId)) {
            throw new AccessDeniedException("Нет доступа к бронированиям другого клиента");
        }
        List<Reservation> clientReservations = reservationRepository.findByClientId(clientId);
        synchronizeCompletedReservations(clientReservations);
        return clientReservations;
    }

    @Transactional
    public Reservation createReservation(ReservationCreateDto dto) {
        if (dto.getTourId() == null) {
            throw new IllegalArgumentException("Тур должен быть указан");
        }

        User currentUser = SecurityUtils.getCurrentUser();
        User client;
        User createdByEmployee = null;

        if (currentUser.getRole() == Role.CLIENT) {
            client = userService.getUserById(currentUser.getId());
        } else {
            if (dto.getClientId() == null) {
                throw new IllegalArgumentException("Необходимо указать ID клиента");
            }
            client = userService.getUserById(dto.getClientId());
            if (!Boolean.TRUE.equals(client.getIsActive())) {
                throw new IllegalStateException("Нельзя создать бронирование для деактивированного клиента");
            }
            createdByEmployee = currentUser;
        }

        // Пессимистическая блокировка тура защищает от race condition при одновременном бронировании
        Tour tour = tourRepository.findByIdForUpdate(dto.getTourId())
                .orElseThrow(() -> new EntityNotFoundException("Tour not found with id: " + dto.getTourId()));

        if (!Boolean.TRUE.equals(tour.getIsActive())) {
            throw new IllegalStateException("Тур неактивен и недоступен для бронирования");
        }

        List<TouristCreateDto> initialTourists = dto.getTourists() != null ? dto.getTourists() : List.of();
        int seatsToReserve = initialTourists.size();
        int minRequiredSeats = Math.max(1, seatsToReserve);

        if (tour.getAvailableSeats() < minRequiredSeats) {
            throw new IllegalStateException("Недостаточно свободных мест в туре. Доступно: " + tour.getAvailableSeats());
        }

        if (seatsToReserve > 0) {
            validateUniquePassports(initialTourists);
            tour.setAvailableSeats(tour.getAvailableSeats() - seatsToReserve);
            tourRepository.save(tour);
        }

        Reservation reservation = reservationMapper.toEntity(dto, tour, client, createdByEmployee, seatsToReserve);
        Reservation saved = reservationRepository.save(reservation);

        for (TouristCreateDto tDto : initialTourists) {
            Tourist tourist = touristMapper.toEntity(tDto, saved);
            if (tourist.getFullName() == null || tourist.getFullName().isBlank()) {
                throw new IllegalArgumentException("Необходимо указать ФИО туриста");
            }
            touristRepository.save(tourist);
        }

        log.info("Reservation created: reservationId={}, tourId={}, clientId={}, seatsReserved={}",
                saved.getId(), tour.getId(), client.getId(), seatsToReserve);
        return saved;
    }

    @Transactional
    public ReservationResponseDto createReservationDto(ReservationCreateDto dto) {
        Reservation saved = createReservation(dto);
        return reservationMapper.toResponseDto(saved, touristRepository.findByReservationId(saved.getId()));
    }

    @Transactional
    public ReservationResponseDto updateStatusDto(Long reservationId, BookingStatus newStatus) {
        return updateStatusDto(reservationId, newStatus, null);
    }

    @Transactional
    public ReservationResponseDto updateStatusDto(Long reservationId, BookingStatus newStatus, String reason) {
        Reservation saved = updateStatus(reservationId, newStatus, reason);
        return reservationMapper.toResponseDto(saved, touristRepository.findByReservationId(saved.getId()));
    }

    @Transactional
    public ReservationResponseDto cancelReservationDto(Long reservationId) {
        return cancelReservationDto(reservationId, null);
    }

    @Transactional
    public ReservationResponseDto cancelReservationDto(Long reservationId, String reason) {
        Reservation saved = cancelReservation(reservationId, reason);
        return reservationMapper.toResponseDto(saved, touristRepository.findByReservationId(saved.getId()));
    }

    @Transactional
    public void deleteReservation(Long id) {
        Reservation reservation = reservationRepository.findByIdForUpdate(id)
                .orElseThrow(() -> new EntityNotFoundException("Reservation not found with id: " + id));
        assertCanAccessReservation(reservation);
        syncCompletedStatusIfEligible(reservation);

        User currentUser = SecurityUtils.getCurrentUser();
        if (currentUser.getRole() == Role.CLIENT
                && reservation.getStatus() != BookingStatus.PENDING
                && reservation.getStatus() != BookingStatus.CANCELLED) {
            throw new IllegalStateException("Клиент может удалить только заявку в статусе Ожидает или Отменена");
        }

        if (!paymentRepository.findByReservationId(id).isEmpty()) {
            throw new IllegalStateException("Нельзя удалить бронирование с зарегистрированными платежами; используйте отмену");
        }

        if (reservation.getStatus() != BookingStatus.CANCELLED && reservation.getTour() != null) {
            Tour tour = tourRepository.findByIdForUpdate(reservation.getTour().getId())
                    .orElseThrow(() -> new EntityNotFoundException("Tour not found"));
            int occupiedSeats = touristRepository.countByReservationId(id);
            if (occupiedSeats > 0) {
                tour.setAvailableSeats(Math.min(tour.getTotalSeats(), tour.getAvailableSeats() + occupiedSeats));
                tourRepository.save(tour);
            }
        }

        reservationRepository.delete(reservation);
        log.info("Reservation deleted: reservationId={}", id);
    }

    @Transactional
    public Reservation updateStatus(Long reservationId, BookingStatus newStatus) {
        return updateStatus(reservationId, newStatus, null);
    }

    @Transactional
    public Reservation updateStatus(Long reservationId, BookingStatus newStatus, String reason) {
        if (newStatus == null) {
            throw new IllegalArgumentException("Новый статус должен быть указан");
        }
        Reservation reservation = reservationRepository.findByIdForUpdate(reservationId)
                .orElseThrow(() -> new EntityNotFoundException("Reservation not found with id: " + reservationId));
        syncCompletedStatusIfEligible(reservation);

        BookingStatus oldStatus = reservation.getStatus();
        if (oldStatus == newStatus) {
            return reservation;
        }

        if (oldStatus == BookingStatus.COMPLETED) {
            throw new IllegalStateException("Нельзя изменить статус завершённого бронирования");
        }

        String normalizedReason = null;
        if (newStatus == BookingStatus.CANCELLED) {
            normalizedReason = validateStaffCancellationReason(reason);
        }

        if (newStatus == BookingStatus.COMPLETED) {
            if (oldStatus != BookingStatus.PAID) {
                throw new IllegalStateException("Завершить можно только полностью оплаченное бронирование");
            }
            BigDecimal totalPrice = reservation.getTotalPrice() != null
                    ? reservation.getTotalPrice().setScale(2, RoundingMode.HALF_UP)
                    : BigDecimal.ZERO;
            BigDecimal paid = paymentRepository.sumAmountByReservationId(reservationId);
            BigDecimal paidScaled = paid != null ? paid.setScale(2, RoundingMode.HALF_UP) : BigDecimal.ZERO;
            if (totalPrice.compareTo(BigDecimal.ZERO) <= 0 || paidScaled.compareTo(totalPrice) < 0) {
                throw new IllegalStateException("Нельзя завершить бронирование без полной оплаты");
            }
        }

        Tour tour = tourRepository.findByIdForUpdate(reservation.getTour().getId())
                .orElseThrow(() -> new EntityNotFoundException("Tour not found"));
        int occupiedSeats = touristRepository.countByReservationId(reservationId);

        if (oldStatus != BookingStatus.CANCELLED && newStatus == BookingStatus.CANCELLED) {
            if (occupiedSeats > 0) {
                tour.setAvailableSeats(Math.min(tour.getTotalSeats(), tour.getAvailableSeats() + occupiedSeats));
                tourRepository.save(tour);
            }
        } else if (oldStatus == BookingStatus.CANCELLED && newStatus != BookingStatus.CANCELLED) {
            if (!Boolean.TRUE.equals(tour.getIsActive())) {
                throw new IllegalStateException("Нельзя реактивировать бронирование для неактивного тура");
            }
            if (tour.getAvailableSeats() < occupiedSeats) {
                throw new IllegalStateException("Недостаточно свободных мест для повторной активации бронирования");
            }
            if (occupiedSeats > 0) {
                tour.setAvailableSeats(tour.getAvailableSeats() - occupiedSeats);
                tourRepository.save(tour);
            }
        }

        reservation.setStatus(newStatus);
        Reservation saved = reservationRepository.save(reservation);
        notifyClientStatusChange(saved, newStatus, normalizedReason);
        log.info("Reservation status changed: reservationId={}, oldStatus={}, newStatus={}",
                reservationId, oldStatus, newStatus);
        return saved;
    }

    @Transactional
    public Reservation cancelReservation(Long reservationId) {
        return cancelReservation(reservationId, null);
    }

    @Transactional
    public Reservation cancelReservation(Long reservationId, String reason) {
        Reservation reservation = reservationRepository.findByIdForUpdate(reservationId)
                .orElseThrow(() -> new EntityNotFoundException("Reservation not found with id: " + reservationId));
        assertCanAccessReservation(reservation);
        syncCompletedStatusIfEligible(reservation);

        if (reservation.getStatus() == BookingStatus.COMPLETED) {
            throw new IllegalStateException("Нельзя отменить завершённое бронирование");
        }
        if (reservation.getStatus() == BookingStatus.CANCELLED) {
            return reservation;
        }

        String normalizedReason = validateStaffCancellationReason(reason);

        if (reservation.getTour() != null) {
            Tour tour = tourRepository.findByIdForUpdate(reservation.getTour().getId())
                    .orElseThrow(() -> new EntityNotFoundException("Tour not found"));
            int occupiedSeats = touristRepository.countByReservationId(reservationId);
            if (occupiedSeats > 0) {
                tour.setAvailableSeats(Math.min(tour.getTotalSeats(), tour.getAvailableSeats() + occupiedSeats));
                tourRepository.save(tour);
            }
        }

        reservation.setStatus(BookingStatus.CANCELLED);
        Reservation saved = reservationRepository.save(reservation);
        notifyClientStatusChange(saved, BookingStatus.CANCELLED, normalizedReason);
        log.info("Reservation cancelled: reservationId={}", reservationId);
        return saved;
    }

    private String validateStaffCancellationReason(String reason) {
        User currentUser = SecurityUtils.getCurrentUser();
        boolean isStaff = currentUser != null
                && (currentUser.getRole() == Role.EMPLOYEE || currentUser.getRole() == Role.ADMIN);
        String trimmed = reason != null ? reason.trim() : "";
        if (isStaff && trimmed.isEmpty()) {
            throw new IllegalArgumentException("Необходимо указать причину отклонения заявки");
        }
        return trimmed.isEmpty() ? null : trimmed;
    }

    private void notifyClientStatusChange(Reservation reservation, BookingStatus status, String reason) {
        if (reservation == null || reservation.getClient() == null) {
            return;
        }
        User currentUser = SecurityUtils.getCurrentUser();
        boolean isStaffActor = currentUser != null
                && (currentUser.getRole() == Role.EMPLOYEE || currentUser.getRole() == Role.ADMIN);

        String tourTitle = reservation.getTour() != null && reservation.getTour().getTitle() != null
                ? reservation.getTour().getTitle()
                : "Тур";
        String message = null;
        if (status == BookingStatus.CONFIRMED) {
            message = String.format(
                    "Ваша заявка #%d по туру «%s» подтверждена. Вы можете сформировать договор и перейти к оплате.",
                    reservation.getId(), tourTitle
            );
        } else if (status == BookingStatus.CANCELLED && isStaffActor) {
            message = String.format(
                    "Заявка #%d по туру «%s» отклонена. Причина: %s",
                    reservation.getId(), tourTitle, reason != null && !reason.isBlank() ? reason : "Не указана"
            );
        }

        if (message == null) {
            return;
        }

        Notification notification = Notification.builder()
                .user(reservation.getClient())
                .senderId(isStaffActor ? currentUser.getId() : null)
                .clientId(reservation.getClient().getId())
                .reservationId(reservation.getId())
                .tourId(reservation.getTour() != null ? reservation.getTour().getId() : null)
                .message(message)
                .isRead(false)
                .build();
        notificationRepository.save(notification);
    }

    // --- Менеджмент туристов в бронировании ---

    @Transactional(readOnly = true)
    public List<Tourist> getTouristsByReservation(Long reservationId) {
        Reservation reservation = reservationRepository.findById(reservationId)
                .orElseThrow(() -> new EntityNotFoundException("Reservation not found with id: " + reservationId));
        assertCanAccessReservation(reservation);
        return touristRepository.findByReservationId(reservationId);
    }

    @Transactional(readOnly = true)
    public List<Tourist> getTouristsForTour(Long tourId) {
        return touristRepository.findActiveByTourId(tourId, BookingStatus.CANCELLED);
    }

    @Transactional
    public Tourist addTouristToReservation(Long reservationId, TouristCreateDto dto) {
        Reservation reservation = reservationRepository.findByIdForUpdate(reservationId)
                .orElseThrow(() -> new EntityNotFoundException("Reservation not found with id: " + reservationId));
        assertCanAccessReservation(reservation);
        syncCompletedStatusIfEligible(reservation);

        if (reservation.getStatus() == BookingStatus.CANCELLED || reservation.getStatus() == BookingStatus.COMPLETED) {
            throw new IllegalStateException("Нельзя добавить туриста в отменённое или завершённое бронирование");
        }

        String fullName = touristMapper.resolveFullName(dto);
        if (fullName.isBlank()) {
            throw new IllegalArgumentException("Необходимо указать ФИО туриста");
        }

        String normalizedPassport = dto.getPassportNumber().trim().toUpperCase();
        if (touristRepository.existsByReservationIdAndPassportNumberIgnoreCase(reservationId, normalizedPassport)) {
            throw new IllegalStateException("Турист с таким номером паспорта уже добавлен в это бронирование");
        }

        Tour tour = tourRepository.findByIdForUpdate(reservation.getTour().getId())
                .orElseThrow(() -> new EntityNotFoundException("Tour not found"));

        if (!Boolean.TRUE.equals(tour.getIsActive())) {
            throw new IllegalStateException("Тур неактивен");
        }
        if (tour.getAvailableSeats() <= 0) {
            throw new IllegalStateException("В туре закончились свободные места для добавления туриста");
        }

        int currentCount = touristRepository.countByReservationId(reservationId);
        BigDecimal unitPrice = resolveUnitPrice(reservation, tour, currentCount);

        tour.setAvailableSeats(tour.getAvailableSeats() - 1);
        tourRepository.save(tour);

        Tourist tourist = touristMapper.toEntity(dto, reservation);
        Tourist savedTourist = touristRepository.save(tourist);

        reservation.setTotalPrice(unitPrice.multiply(BigDecimal.valueOf(currentCount + 1L)).setScale(2, RoundingMode.HALF_UP));
        reservationRepository.save(reservation);

        log.info("Tourist added: reservationId={}, touristId={}", reservationId, savedTourist.getId());
        return savedTourist;
    }

    @Transactional
    public Tourist updateTourist(Long reservationId, Long touristId, TouristCreateDto dto) {
        Reservation reservation = reservationRepository.findByIdForUpdate(reservationId)
                .orElseThrow(() -> new EntityNotFoundException("Reservation not found with id: " + reservationId));
        assertCanAccessReservation(reservation);
        syncCompletedStatusIfEligible(reservation);

        if (reservation.getStatus() == BookingStatus.CANCELLED || reservation.getStatus() == BookingStatus.COMPLETED) {
            throw new IllegalStateException("Нельзя изменять данные туриста в отменённом или завершённом бронировании");
        }

        Tourist tourist = touristRepository.findById(touristId)
                .orElseThrow(() -> new EntityNotFoundException("Tourist not found with id: " + touristId));

        if (!tourist.getReservation().getId().equals(reservationId)) {
            throw new AccessDeniedException("Турист не принадлежит указанному бронированию");
        }

        String fullName = touristMapper.resolveFullName(dto);
        if (!fullName.isBlank()) {
            tourist.setFullName(fullName);
        }
        if (dto.getPassportNumber() != null && !dto.getPassportNumber().isBlank()) {
            String normalizedPassport = dto.getPassportNumber().trim().toUpperCase();
            if (touristRepository.existsByReservationIdAndPassportNumberIgnoreCaseAndIdNot(
                    reservationId, normalizedPassport, touristId)) {
                throw new IllegalStateException("Турист с таким номером паспорта уже существует в этом бронировании");
            }
            tourist.setPassportNumber(normalizedPassport);
        }
        if (dto.getBirthDate() != null) {
            tourist.setBirthDate(dto.getBirthDate());
        }

        return touristRepository.save(tourist);
    }

    @Transactional
    public void removeTourist(Long reservationId, Long touristId) {
        Reservation reservation = reservationRepository.findByIdForUpdate(reservationId)
                .orElseThrow(() -> new EntityNotFoundException("Reservation not found with id: " + reservationId));
        assertCanAccessReservation(reservation);
        syncCompletedStatusIfEligible(reservation);

        if (reservation.getStatus() == BookingStatus.CANCELLED || reservation.getStatus() == BookingStatus.COMPLETED) {
            throw new IllegalStateException("Нельзя удалить туриста из отменённого или завершённого бронирования");
        }

        Tourist tourist = touristRepository.findById(touristId)
                .orElseThrow(() -> new EntityNotFoundException("Tourist not found with id: " + touristId));

        if (!tourist.getReservation().getId().equals(reservationId)) {
            throw new AccessDeniedException("Турист не принадлежит указанному бронированию");
        }

        int currentCount = touristRepository.countByReservationId(reservationId);
        Tour tour = tourRepository.findByIdForUpdate(reservation.getTour().getId())
                .orElseThrow(() -> new EntityNotFoundException("Tour not found"));

        BigDecimal unitPrice = resolveUnitPrice(reservation, tour, currentCount);
        BigDecimal newTotal = unitPrice.multiply(BigDecimal.valueOf(Math.max(0, currentCount - 1L)))
                .setScale(2, RoundingMode.HALF_UP);

        BigDecimal paid = paymentRepository.sumAmountByReservationId(reservationId);
        if (paid != null && paid.compareTo(newTotal) > 0) {
            throw new IllegalStateException("Нельзя удалить туриста: сумма уже внесённых платежей превышает новую стоимость");
        }

        tour.setAvailableSeats(Math.min(tour.getTotalSeats(), tour.getAvailableSeats() + 1));
        tourRepository.save(tour);

        touristRepository.delete(tourist);

        reservation.setTotalPrice(newTotal);
        reservationRepository.save(reservation);

        log.info("Tourist removed: reservationId={}, touristId={}", reservationId, touristId);
    }

    // --- Менеджмент документов в бронировании ---

    @Transactional(readOnly = true)
    public List<DocumentResponseDto> getDocumentsByReservation(Long reservationId) {
        Reservation reservation = reservationRepository.findById(reservationId)
                .orElseThrow(() -> new EntityNotFoundException("Reservation not found with id: " + reservationId));
        assertCanAccessReservation(reservation);
        return documentRepository.findByReservationId(reservationId).stream()
                .map(doc -> toDocumentResponseDto(doc, reservationId))
                .toList();
    }

    /**
     * Generates and persists a tourist service contract for a confirmed (or paid/completed) booking,
     * reusing the existing Document entity without creating duplicate contract records.
     */
    @Transactional
    public DocumentResponseDto generateOrGetContract(Long reservationId) {
        Reservation reservation = reservationRepository.findByIdForUpdate(reservationId)
                .orElseThrow(() -> new EntityNotFoundException("Reservation not found with id: " + reservationId));
        assertCanAccessReservation(reservation);
        syncCompletedStatusIfEligible(reservation);

        BookingStatus status = reservation.getStatus();
        if (status == BookingStatus.PENDING || status == BookingStatus.CANCELLED) {
            throw new IllegalStateException(
                    "Договор оказания туристических услуг формируется только после подтверждения бронирования");
        }

        Optional<Document> existingContract = documentRepository
                .findFirstByReservationIdAndDocumentTypeOrderByIdAsc(reservationId, "SERVICE_CONTRACT");
        if (existingContract.isPresent()) {
            return toDocumentResponseDto(existingContract.get(), reservationId);
        }

        List<Tourist> tourists = touristRepository.findByReservationId(reservationId);
        User client = reservation.getClient();
        Tour tour = reservation.getTour();

        String docNumber = String.format("CTR-%d-%d", reservation.getId(), LocalDate.now().getYear());
        String clientFullName = client != null
                ? ((client.getFirstName() != null ? client.getFirstName() : "") + " "
                + (client.getLastName() != null ? client.getLastName() : "")).trim()
                : "Заказчик";
        if (clientFullName.isBlank()) {
            clientFullName = client != null && client.getEmail() != null ? client.getEmail() : "Заказчик";
        }
        String clientEmail = client != null && client.getEmail() != null ? client.getEmail() : "—";
        String clientPhone = client != null && client.getPhone() != null && !client.getPhone().isBlank()
                ? client.getPhone() : "—";

        String tourTitle = tour != null && tour.getTitle() != null ? tour.getTitle() : "Туристический пакет";
        String destination = tour != null && tour.getDestination() != null ? tour.getDestination() : "—";
        String dates = tour != null && tour.getStartDate() != null
                ? tour.getStartDate() + " — " + (tour.getEndDate() != null ? tour.getEndDate() : "—")
                : "—";
        String hotelInfo = tour != null && tour.getHotel() != null
                ? tour.getHotel().getName() + " (" + tour.getHotel().getStars() + "★, "
                + (tour.getHotel().getCity() != null ? tour.getHotel().getCity() : "") + ")"
                : "По программе тура";
        String mealInfo = tour != null && tour.getMealType() != null
                ? tour.getMealType().getName() + " (" + tour.getMealType().getCode() + ")"
                : "По программе тура";
        String transportInfo = tour != null && tour.getTransportType() != null
                ? tour.getTransportType().getName() + " (" + tour.getTransportType().getCode() + ")"
                : "По программе тура";
        String visaInfo = tour != null && Boolean.TRUE.equals(tour.getVisaRequired())
                ? "Требуется виза (оформляется отдельно)"
                : "Визовая поддержка не требуется / по правилам въезда";

        BigDecimal totalPrice = reservation.getTotalPrice() != null
                ? reservation.getTotalPrice().setScale(2, RoundingMode.HALF_UP)
                : BigDecimal.ZERO.setScale(2, RoundingMode.HALF_UP);
        BigDecimal paidAmount = paymentRepository.sumAmountByReservationId(reservationId);
        if (paidAmount == null) {
            paidAmount = BigDecimal.ZERO;
        }
        paidAmount = paidAmount.setScale(2, RoundingMode.HALF_UP);

        StringBuilder touristsBlock = new StringBuilder();
        if (tourists.isEmpty()) {
            touristsBlock.append("  — Туристы не указаны");
        } else {
            for (int i = 0; i < tourists.size(); i++) {
                Tourist t = tourists.get(i);
                touristsBlock.append(String.format(
                        "  %d. %s | Паспорт: %s | Дата рожд.: %s%n",
                        i + 1,
                        t.getFullName() != null ? t.getFullName() : "—",
                        t.getPassportNumber() != null ? t.getPassportNumber() : "—",
                        t.getBirthDate() != null ? t.getBirthDate().toString() : "—"));
            }
        }

        String contractContent = String.join("\n",
                "ДОГОВОР ОКАЗАНИЯ ТУРИСТИЧЕСКИХ УСЛУГ № " + docNumber,
                "Дата формирования: " + LocalDate.now(),
                "Бронирование: #" + reservation.getId() + " (Статус: " + status.name() + ")",
                "",
                "1. СТОРОНЫ ДОГОВОРА",
                "Исполнитель: Туристическое агентство «Travel Pro»",
                "Заказчик: " + clientFullName,
                "Email: " + clientEmail + " | Телефон: " + clientPhone,
                "",
                "2. ПАРАМЕТРЫ ТУРИСТИЧЕСКОГО ПРОДУКТА",
                "Тур: " + tourTitle,
                "Направление: " + destination,
                "Период поездки: " + dates,
                "Размещение: " + hotelInfo,
                "Питание: " + mealInfo,
                "Транспорт: " + transportInfo,
                "Визовый режим: " + visaInfo,
                "",
                "3. СПИСОК ТУРИСТОВ (" + tourists.size() + " чел.)",
                touristsBlock.toString().stripTrailing(),
                "",
                "4. СТОИМОСТЬ И ПОРЯДОК ОПЛАТЫ",
                "Общая стоимость услуг: " + totalPrice + " BYN",
                "Оплачено на момент формирования: " + paidAmount + " BYN",
                "Условия оплаты: оплата производится после подтверждения заявки единовременно либо поэтапно в рамках согласованного бронирования. По каждому проведённому платежу оформляется отдельная квитанция.",
                "",
                "5. ОСНОВНЫЕ УСЛОВИЯ ИСПОЛНЕНИЯ (УЧЕБНЫЙ ПРОЕКТ)",
                "5.1. Исполнитель обязуется организовать комплекс туристических услуг согласно выбранной программе тура.",
                "5.2. Заказчик обязуется предоставить достоверные паспортные данные туристов и произвести оплату до начала поездки.",
                "5.3. Отмена или изменение бронирования осуществляются через личный кабинет или менеджера агентства до наступления даты выезда."
        );

        Document contract = Document.builder()
                .reservation(reservation)
                .documentType("SERVICE_CONTRACT")
                .documentNumber(docNumber)
                .filePath("contracts/" + docNumber + ".pdf")
                .content(contractContent)
                .build();

        Document saved = documentRepository.save(contract);
        log.info("Service contract generated: documentId={}, number={}, reservationId={}",
                saved.getId(), docNumber, reservationId);
        return toDocumentResponseDto(saved, reservationId);
    }

    private DocumentResponseDto toDocumentResponseDto(Document doc, Long reservationId) {
        return DocumentResponseDto.builder()
                .id(doc.getId())
                .reservationId(reservationId)
                .documentType(doc.getDocumentType())
                .documentNumber(doc.getDocumentNumber())
                .filePath(doc.getFilePath())
                .content(doc.getContent())
                .createdAt(doc.getCreatedAt())
                .build();
    }

    @Transactional
    public Document addDocumentToReservation(Long reservationId, Document document) {
        Reservation reservation = reservationRepository.findById(reservationId)
                .orElseThrow(() -> new EntityNotFoundException("Reservation not found with id: " + reservationId));
        assertCanAccessReservation(reservation);
        document.setReservation(reservation);
        return documentRepository.save(document);
    }

    @Transactional
    public void removeDocument(Long documentId) {
        if (!documentRepository.existsById(documentId)) {
            throw new EntityNotFoundException("Document not found with id: " + documentId);
        }
        documentRepository.deleteById(documentId);
    }

    private void synchronizeCompletedReservations(List<Reservation> reservations) {
        if (reservations == null || reservations.isEmpty()) return;
        LocalDate today = LocalDate.now();
        for (Reservation reservation : reservations) {
            syncCompletedStatusIfEligible(reservation, today);
        }
    }

    private void syncCompletedStatusIfEligible(Reservation reservation) {
        syncCompletedStatusIfEligible(reservation, LocalDate.now());
    }

    private void syncCompletedStatusIfEligible(Reservation reservation, LocalDate today) {
        if (reservation == null || reservation.getId() == null) return;
        if (reservation.getStatus() != BookingStatus.PAID) return;

        Tour tour = reservation.getTour();
        if (tour == null || tour.getEndDate() == null || !tour.getEndDate().isBefore(today)) {
            return;
        }

        BigDecimal totalPrice = reservation.getTotalPrice();
        if (totalPrice == null || totalPrice.compareTo(BigDecimal.ZERO) <= 0) {
            return;
        }

        BigDecimal paid = paymentRepository.sumAmountByReservationId(reservation.getId());
        if (paid == null || paid.setScale(2, RoundingMode.HALF_UP)
                .compareTo(totalPrice.setScale(2, RoundingMode.HALF_UP)) < 0) {
            return;
        }

        reservation.setStatus(BookingStatus.COMPLETED);
        reservationRepository.save(reservation);
        log.info("Reservation automatically transitioned to COMPLETED: reservationId={}", reservation.getId());
    }

    private void assertCanAccessReservation(Reservation reservation) {
        User currentUser = SecurityUtils.getCurrentUser();
        if (currentUser.getRole() == Role.CLIENT) {
            Long ownerId = reservation.getClient() != null ? reservation.getClient().getId() : null;
            if (!currentUser.getId().equals(ownerId)) {
                throw new AccessDeniedException("Нет доступа к чужому бронированию");
            }
        }
    }

    private BigDecimal resolveUnitPrice(Reservation reservation, Tour tour, int currentCount) {
        if (currentCount > 0 && reservation.getTotalPrice() != null && reservation.getTotalPrice().compareTo(BigDecimal.ZERO) > 0) {
            return reservation.getTotalPrice().divide(BigDecimal.valueOf(currentCount), 2, RoundingMode.HALF_UP);
        }
        return tour.getPrice().setScale(2, RoundingMode.HALF_UP);
    }

    private void validateUniquePassports(List<TouristCreateDto> tourists) {
        Set<String> seen = new HashSet<>();
        for (TouristCreateDto t : tourists) {
            if (t.getPassportNumber() != null) {
                String p = t.getPassportNumber().trim().toUpperCase();
                if (!seen.add(p)) {
                    throw new IllegalStateException("Дублирующийся номер паспорта в заявке: " + p);
                }
            }
        }
    }
}
