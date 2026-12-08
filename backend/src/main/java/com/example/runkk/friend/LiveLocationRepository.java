package com.example.runkk.friend;

import java.time.LocalDateTime;
import java.util.Collection;
import java.util.List;

import org.springframework.data.jpa.repository.JpaRepository;

public interface LiveLocationRepository extends JpaRepository<LiveLocation, Long> {

    /** 이 사람들 중 since 뒤에 위치를 보낸 사람 */
    List<LiveLocation> findByMemberIdInAndUpdatedAtGreaterThanEqual(Collection<Long> memberIds, LocalDateTime since);
}
