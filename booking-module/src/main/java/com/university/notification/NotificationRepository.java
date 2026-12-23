package com.university.notification;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import org.springframework.stereotype.Repository;

import java.util.List;

@Repository
public interface NotificationRepository extends JpaRepository<Notification, Long> {

    // Получение всех уведомлений пользователя с сортировкой (новые сначала)
    List<Notification> findByUserIdOrderByCreatedAtDesc(Long userId);

    // Получение непрочитанных уведомлений с сортировкой
    List<Notification> findByUserIdAndIsReadFalseOrderByCreatedAtDesc(Long userId);

    // История переписки по уведомлениям между персоналом и конкретным клиентом
    List<Notification> findByClientIdAndSenderIdIsNotNullOrderByCreatedAtAsc(Long clientId);

    // История переписки между двумя сотрудниками/администраторами
    @Query("SELECT n FROM Notification n WHERE n.senderId IS NOT NULL " +
            "AND ((n.user.id = :userA AND n.senderId = :userB) " +
            "OR (n.user.id = :userB AND n.senderId = :userA)) " +
            "ORDER BY n.createdAt ASC")
    List<Notification> findPeerConversation(@Param("userA") Long userA, @Param("userB") Long userB);

    void deleteByUserId(Long userId);
}
