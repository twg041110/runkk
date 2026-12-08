package com.example.runkk.friend;

import java.time.LocalDateTime;
import java.util.List;

import org.springframework.context.event.EventListener;
import org.springframework.stereotype.Component;

import com.example.runkk.member.MemberWithdrawnEvent;
import com.example.runkk.run.RunInvite;
import com.example.runkk.run.RunRepositories.RunInviteRepository;

/**
 * 회원이 탈퇴하면 친구 쪽에 남은 것을 정리해요.
 * - 친구 관계 · 주고받은 친구 요청: 지워요 (상대 친구 목록에 "탈퇴한 회원"이 남지 않게)
 * - 아직 지나지 않은 같이 달리기 약속: 취소로 바꿔요
 * - 달리는 중 위치: 지워요
 * 탈퇴와 같은 트랜잭션에서 돌아서, 여기서 실패하면 탈퇴도 되돌아가요.
 */
@Component
public class WithdrawCleanup {

    private final FriendRepository friends;
    private final RunInviteRepository invites;
    private final LiveLocationRepository locations;

    public WithdrawCleanup(FriendRepository friends, RunInviteRepository invites, LiveLocationRepository locations) {
        this.friends = friends;
        this.invites = invites;
        this.locations = locations;
    }

    @EventListener
    public void onWithdrawn(MemberWithdrawnEvent event) {
        Long memberId = event.memberId();
        friends.deleteAll(friends.findAllWith(memberId));
        invites.findOpenWith(memberId, List.of(RunInvite.Status.PENDING, RunInvite.Status.ACCEPTED), LocalDateTime.now())
                .forEach(i -> i.setStatus(RunInvite.Status.CANCELED));
        if (locations.existsById(memberId)) {
            locations.deleteById(memberId);
        }
    }
}
