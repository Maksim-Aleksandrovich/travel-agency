package com.university.notification;

import com.university.common_enums.Role;
import com.university.reservation.Reservation;
import com.university.reservation.ReservationRepository;
import com.university.tour.Tour;
import com.university.tour.TourRepository;
import com.university.user.User;
import com.university.user.UserRepository;
import com.university.user.UserService;
import com.university.user.security.SecurityUtils;
import jakarta.persistence.EntityNotFoundException;
import org.springframework.security.access.AccessDeniedException;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.*;

@Service
public class NotificationService {

    private final NotificationRepository notificationRepository;
    private final UserService userService;
    private final UserRepository userRepository;
    private final ReservationRepository reservationRepository;
    private final TourRepository tourRepository;

    public NotificationService(NotificationRepository notificationRepository,
                               UserService userService,
                               UserRepository userRepository,
                               ReservationRepository reservationRepository,
                               TourRepository tourRepository) {
        this.notificationRepository = notificationRepository;
        this.userService = userService;
        this.userRepository = userRepository;
        this.reservationRepository = reservationRepository;
        this.tourRepository = tourRepository;
    }

    @Transactional(readOnly = true)
    public List<NotificationDto> getUserNotifications(Long userId) {
        assertCanAccessUserNotifications(userId);
        return toDtos(notificationRepository.findByUserIdOrderByCreatedAtDesc(userId));
    }

    @Transactional(readOnly = true)
    public List<NotificationDto> getUnreadUserNotifications(Long userId) {
        assertCanAccessUserNotifications(userId);
        return toDtos(notificationRepository.findByUserIdAndIsReadFalseOrderByCreatedAtDesc(userId));
    }

    @Transactional(readOnly = true)
    public List<NotificationDto> getClientConversation(Long clientId) {
        User currentUser = SecurityUtils.getCurrentUser();
        if (currentUser.getRole() == Role.CLIENT && !currentUser.getId().equals(clientId)) {
            throw new AccessDeniedException("Нет доступа к переписке другого клиента");
        }
        User client = userService.getUserById(clientId);
        if (client.getRole() != Role.CLIENT) {
            throw new IllegalArgumentException("История клиентской переписки доступна только для клиента");
        }
        return toDtos(notificationRepository.findByClientIdAndSenderIdIsNotNullOrderByCreatedAtAsc(clientId));
    }

    @Transactional(readOnly = true)
    public List<NotificationDto> getPeerConversation(Long peerUserId) {
        User currentUser = SecurityUtils.getCurrentUser();
        if (currentUser.getRole() == Role.CLIENT) {
            throw new AccessDeniedException("Клиентам недоступны служебные переписки");
        }
        User peer = userService.getUserById(peerUserId);
        if (peer.getRole() == Role.CLIENT) {
            throw new AccessDeniedException("Для диалога с клиентом используйте клиентскую переписку");
        }
        return toDtos(notificationRepository.findPeerConversation(currentUser.getId(), peerUserId));
    }

    /**
     * Used by internal booking flows for system-generated notifications (no human sender).
     */
    @Transactional
    public Notification sendNotification(Long userId, String message) {
        if (message == null || message.isBlank()) {
            throw new IllegalArgumentException("Текст уведомления не может быть пустым");
        }
        User user = userService.getUserById(userId);

        Notification notification = Notification.builder()
                .user(user)
                .message(message.trim())
                .isRead(false)
                .build();

        return notificationRepository.save(notification);
    }

    /**
     * Enforces allowed notification conversations:
     * - EMPLOYEE / ADMIN -> CLIENT, EMPLOYEE, ADMIN
     * - CLIENT -> EMPLOYEE or ADMIN (reply only after receiving at least one message from EMPLOYEE/ADMIN)
     * - CLIENT -> CLIENT is strictly forbidden
     */
    @Transactional
    public NotificationDto sendDirectMessage(NotificationController.CreateNotificationRequest request) {
        if (request.message() == null || request.message().isBlank()) {
            throw new IllegalArgumentException("Текст сообщения не может быть пустым");
        }

        User currentUser = SecurityUtils.getCurrentUser();
        Long reservationId = request.reservationId();
        Long tourId = request.tourId();

        if (currentUser.getRole() == Role.CLIENT) {
            if (request.userId() != null) {
                User requestedTarget = userService.getUserById(request.userId());
                if (requestedTarget.getRole() == Role.CLIENT) {
                    throw new AccessDeniedException("Клиенты не могут отправлять сообщения другим клиентам");
                }
                if ((requestedTarget.getRole() != Role.EMPLOYEE && requestedTarget.getRole() != Role.ADMIN)
                        || !Boolean.TRUE.equals(requestedTarget.getIsActive())) {
                    throw new AccessDeniedException("Недопустимый получатель ответа");
                }
            }

            List<Notification> thread = notificationRepository
                    .findByClientIdAndSenderIdIsNotNullOrderByCreatedAtAsc(currentUser.getId());

            Set<Long> senderIds = new HashSet<>();
            for (Notification n : thread) {
                if (n.getSenderId() != null) senderIds.add(n.getSenderId());
            }
            Map<Long, User> userCache = new HashMap<>();
            if (!senderIds.isEmpty()) {
                userRepository.findAllById(senderIds).forEach(u -> userCache.put(u.getId(), u));
            }

            User latestStaffSender = null;
            Long latestResId = null;
            Long latestTourId = null;
            for (int i = thread.size() - 1; i >= 0; i--) {
                Notification n = thread.get(i);
                User s = userCache.get(n.getSenderId());
                if (s != null && (s.getRole() == Role.EMPLOYEE || s.getRole() == Role.ADMIN)
                        && Boolean.TRUE.equals(s.getIsActive())) {
                    if (latestStaffSender == null) {
                        latestStaffSender = s;
                    }
                    if (latestResId == null && n.getReservationId() != null) {
                        latestResId = n.getReservationId();
                    }
                    if (latestTourId == null && n.getTourId() != null) {
                        latestTourId = n.getTourId();
                    }
                }
            }

            if (latestStaffSender == null) {
                throw new AccessDeniedException("Ответить можно только после первого сообщения от менеджера или администратора");
            }

            User recipientStaff = request.userId() != null
                    ? userService.getUserById(request.userId())
                    : latestStaffSender;

            if (reservationId == null && tourId == null) {
                reservationId = latestResId;
                tourId = latestTourId;
            }
            ContextResolution ctx = resolveAndValidateContext(currentUser.getId(), reservationId, tourId);

            Notification reply = Notification.builder()
                    .user(recipientStaff)
                    .senderId(currentUser.getId())
                    .clientId(currentUser.getId())
                    .reservationId(ctx.reservationId())
                    .tourId(ctx.tourId())
                    .message(request.message().trim())
                    .isRead(false)
                    .build();

            return toDto(notificationRepository.save(reply));
        }

        if (request.userId() == null) {
            throw new IllegalArgumentException("Получатель (userId) обязателен");
        }

        User recipient = userService.getUserById(request.userId());
        Long clientId = recipient.getRole() == Role.CLIENT ? recipient.getId() : null;
        ContextResolution ctx = resolveAndValidateContext(clientId, reservationId, tourId);

        Notification notification = Notification.builder()
                .user(recipient)
                .senderId(currentUser.getId())
                .clientId(clientId)
                .reservationId(ctx.reservationId())
                .tourId(ctx.tourId())
                .message(request.message().trim())
                .isRead(false)
                .build();

        return toDto(notificationRepository.save(notification));
    }

    @Transactional
    public NotificationDto markAsRead(Long notificationId) {
        Notification notification = notificationRepository.findById(notificationId)
                .orElseThrow(() -> new EntityNotFoundException("Notification not found with id: " + notificationId));

        assertCanAccessUserNotifications(notification.getUser().getId());
        notification.setIsRead(true);
        return toDto(notificationRepository.save(notification));
    }

    @Transactional
    public void markAllAsReadForUser(Long userId) {
        assertCanAccessUserNotifications(userId);
        List<Notification> unreadNotifications = notificationRepository.findByUserIdAndIsReadFalseOrderByCreatedAtDesc(userId);
        for (Notification notification : unreadNotifications) {
            notification.setIsRead(true);
        }
        notificationRepository.saveAll(unreadNotifications);
    }

    private ContextResolution resolveAndValidateContext(Long clientId, Long reservationId, Long tourId) {
        Long resolvedResId = reservationId;
        Long resolvedTourId = tourId;

        if (resolvedResId != null) {
            Reservation res = reservationRepository.findById(resolvedResId)
                    .orElseThrow(() -> new EntityNotFoundException("Заявка не найдена: " + resolvedResId));
            if (clientId != null && res.getClient() != null && !res.getClient().getId().equals(clientId)) {
                throw new AccessDeniedException("Заявка не принадлежит указанному клиенту");
            }
            if (resolvedTourId == null && res.getTour() != null) {
                resolvedTourId = res.getTour().getId();
            }
        }
        if (resolvedTourId != null && !tourRepository.existsById(resolvedTourId)) {
            throw new EntityNotFoundException("Тур не найден: " + resolvedTourId);
        }
        return new ContextResolution(resolvedResId, resolvedTourId);
    }

    private record ContextResolution(Long reservationId, Long tourId) {}

    private NotificationDto toDto(Notification n) {
        return toDtos(List.of(n)).get(0);
    }

    private List<NotificationDto> toDtos(List<Notification> list) {
        if (list.isEmpty()) return List.of();

        Set<Long> senderIds = new HashSet<>();
        Set<Long> tourIds = new HashSet<>();
        for (Notification n : list) {
            if (n.getSenderId() != null) senderIds.add(n.getSenderId());
            if (n.getTourId() != null) tourIds.add(n.getTourId());
        }

        Map<Long, User> sendersMap = new HashMap<>();
        if (!senderIds.isEmpty()) {
            userRepository.findAllById(senderIds).forEach(u -> sendersMap.put(u.getId(), u));
        }

        Map<Long, Tour> toursMap = new HashMap<>();
        if (!tourIds.isEmpty()) {
            tourRepository.findAllById(tourIds).forEach(t -> toursMap.put(t.getId(), t));
        }

        return list.stream().map(n -> {
            User sender = n.getSenderId() != null ? sendersMap.get(n.getSenderId()) : null;
            String senderName = sender != null
                    ? (sender.getFirstName() + " " + (sender.getLastName() != null ? sender.getLastName() : "")).trim()
                    : "Система";
            String senderRole = sender != null ? sender.getRole().name() : "SYSTEM";
            Tour tour = n.getTourId() != null ? toursMap.get(n.getTourId()) : null;
            return new NotificationDto(
                    n.getId(),
                    n.getUser() != null ? n.getUser().getId() : null,
                    n.getSenderId(),
                    senderName,
                    senderRole,
                    n.getClientId(),
                    n.getReservationId(),
                    n.getTourId(),
                    tour != null ? tour.getTitle() : null,
                    n.getMessage(),
                    n.getIsRead(),
                    n.getCreatedAt()
            );
        }).toList();
    }

    private void assertCanAccessUserNotifications(Long targetUserId) {
        User currentUser = SecurityUtils.getCurrentUser();
        if (currentUser.getRole() != Role.ADMIN && !currentUser.getId().equals(targetUserId)) {
            throw new AccessDeniedException("Нет доступа к уведомлениям другого пользователя");
        }
    }
}
