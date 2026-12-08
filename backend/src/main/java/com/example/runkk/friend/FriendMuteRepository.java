package com.example.runkk.friend;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.transaction.annotation.Transactional;

public interface FriendMuteRepository extends JpaRepository<FriendMute, Long> {

    /** ownerId 회원이 targetId 친구의 알림을 꺼 두었는지 */
    boolean existsByOwnerIdAndTargetId(Long ownerId, Long targetId);

    @Transactional
    void deleteByOwnerIdAndTargetId(Long ownerId, Long targetId);
}
