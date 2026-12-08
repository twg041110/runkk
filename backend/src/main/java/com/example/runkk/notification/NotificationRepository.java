package com.example.runkk.notification;

import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

public interface NotificationRepository extends JpaRepository<Notification, Long> {

    Page<Notification> findByMemberMemberIdOrderByCreatedAtDesc(Long memberId, Pageable pageable);

    long countByMemberMemberIdAndIsReadFalse(Long memberId);

    /** 이 사람에게 이 종류 · 이 대상의 알림을 이미 보냈는지 (HOT 게시글 알림을 한 번만 보내려고) */
    boolean existsByMemberMemberIdAndTypeAndTargetId(Long memberId, Notification.Type type, Long targetId);

    /** 내용까지 똑같은 알림이 이미 있는지 (같은 사람이 좋아요를 취소했다 다시 눌렀을 때 또 보내지 않으려고) */
    boolean existsByMemberMemberIdAndTypeAndTargetIdAndContent(Long memberId, Notification.Type type, Long targetId,
            String content);

    /** 이 사람에게 이 종류 · 이 대상의 알림을 since 뒤에 보낸 적이 있는지 (같은 알림을 짧은 시간에 여러 번 보내지 않으려고) */
    boolean existsByMemberMemberIdAndTypeAndTargetIdAndCreatedAtAfter(Long memberId, Notification.Type type,
            Long targetId, java.time.LocalDateTime since);

    @Modifying
    @Query("update Notification n set n.isRead = true where n.member.memberId = :memberId and n.isRead = false")
    int markAllRead(@Param("memberId") Long memberId);
}
