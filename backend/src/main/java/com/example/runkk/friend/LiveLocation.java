package com.example.runkk.friend;

import java.time.LocalDateTime;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.Id;
import jakarta.persistence.Table;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;

/**
 * 달리는 중인 회원의 지금 위치. 회원마다 한 줄만 있고, 달리는 동안 앱이 계속 덮어쓴다.
 * 지나온 길을 쌓아 두지 않고 마지막 위치 하나만 둔다. 달리기가 끝나면 지운다.
 */
@Entity
@Table(name = "live_location")
@Getter
@Setter
@NoArgsConstructor
public class LiveLocation {

    @Id
    private Long memberId;

    @Column(nullable = false)
    private Double lat;

    @Column(nullable = false)
    private Double lng;

    /** 이번 달리기에서 지금까지 달린 거리(m)와 시간(초). 친구가 마커를 누르면 보여 준다. 예전 앱은 안 보내서 비어 있을 수 있다 */
    private Integer distanceM;

    private Integer elapsedSec;

    /** 마지막으로 위치를 받은 시각. 오래된 위치는 친구에게 보여 주지 않는다 */
    @Column(nullable = false)
    private LocalDateTime updatedAt;

    public LiveLocation(Long memberId) {
        this.memberId = memberId;
    }
}
