package com.example.runkk.friend;

import java.time.LocalDateTime;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.Table;
import jakarta.persistence.UniqueConstraint;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;

/**
 * "이 친구 알림 끄기". ownerId 회원이 targetId 친구가 보내는 알림(같이 달리기 신청 · 수락, 달리기 시작)을 안 받는다.
 * 친구 사이는 그대로이고 알림만 안 만든다. 줄이 있으면 꺼 둔 것이다.
 */
@Entity
@Table(name = "friend_mute", uniqueConstraints = @UniqueConstraint(columnNames = { "ownerId", "targetId" }))
@Getter
@Setter
@NoArgsConstructor
public class FriendMute {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long muteId;

    /** 알림을 끈 사람 */
    @Column(nullable = false)
    private Long ownerId;

    /** 알림이 꺼진 친구 */
    @Column(nullable = false)
    private Long targetId;

    @Column(nullable = false)
    private LocalDateTime createdAt = LocalDateTime.now();

    public FriendMute(Long ownerId, Long targetId) {
        this.ownerId = ownerId;
        this.targetId = targetId;
    }
}
