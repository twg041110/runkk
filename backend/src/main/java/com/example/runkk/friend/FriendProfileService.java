package com.example.runkk.friend;

import java.math.BigDecimal;
import java.math.RoundingMode;

import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import com.example.runkk.common.ApiException;
import com.example.runkk.member.Member;
import com.example.runkk.member.MemberService;
import com.example.runkk.run.RunRepositories.RunRecordRepository;

/**
 * 친구 상세 보기 (앱 친구 탭에서 친구 줄을 누르면 나오는 화면)
 * - 친구(수락된 관계)만 볼 수 있다.
 * - 친구 코드는 주지 않는다. 친구 코드는 본인만 본다.
 * - 그 친구가 지금까지 달린 거리 · 횟수 · 평균 페이스를 같이 준다.
 * - "이 친구 알림 끄기"를 켜고 끈다 (FriendMute).
 */
@Service
@Transactional(readOnly = true)
public class FriendProfileService {

    private final FriendRepository friends;
    private final FriendMuteRepository mutes;
    private final MemberService memberService;
    private final RunRecordRepository runs;

    public FriendProfileService(FriendRepository friends, FriendMuteRepository mutes, MemberService memberService,
            RunRecordRepository runs) {
        this.friends = friends;
        this.mutes = mutes;
        this.memberService = memberService;
        this.runs = runs;
    }

    /** avgPaceSec: 1km에 걸린 초. 달린 기록이 없으면 null. muted: 내가 이 친구 알림을 꺼 두었는지 */
    public record FriendProfile(Long memberId, Long friendshipId, String nickname, String profileImageUrl, String bio,
            String region, Member.Level level, BigDecimal totalDistanceKm, long runCount, Integer avgPaceSec,
            boolean muted) {
    }

    public record MuteState(boolean muted) {
    }

    public FriendProfile profile(Long me, Long friendId) {
        memberService.getActive(me);
        Friend f = friendship(me, friendId);
        Member m = memberService.getOther(friendId);

        BigDecimal km = BigDecimal.ZERO;
        long count = 0;
        long sec = 0;
        for (Object[] row : runs.totalsOf(friendId)) {
            km = row[0] == null ? BigDecimal.ZERO : (BigDecimal) row[0];
            count = row[1] == null ? 0 : ((Number) row[1]).longValue();
            sec = row[2] == null ? 0 : ((Number) row[2]).longValue();
        }
        Integer pace = km.signum() > 0
                ? BigDecimal.valueOf(sec).divide(km, 0, RoundingMode.HALF_UP).intValue()
                : null;
        return new FriendProfile(m.getMemberId(), f.getFriendshipId(), m.getNickname(), m.getProfileImageUrl(),
                m.getBio(), m.getRegion(), m.getLevel(), km, count, pace,
                mutes.existsByOwnerIdAndTargetId(me, friendId));
    }

    /** 이 친구 알림 끄기 / 다시 켜기 */
    @Transactional
    public MuteState setMuted(Long me, Long friendId, boolean muted) {
        memberService.getActive(me);
        friendship(me, friendId);
        boolean now = mutes.existsByOwnerIdAndTargetId(me, friendId);
        if (muted && !now) {
            mutes.save(new FriendMute(me, friendId));
        } else if (!muted && now) {
            mutes.deleteByOwnerIdAndTargetId(me, friendId);
        }
        return new MuteState(muted);
    }

    private Friend friendship(Long me, Long friendId) {
        return friends.findBetween(me, friendId).stream().filter(f -> f.getStatus() == Friend.Status.ACCEPTED)
                .findFirst().orElseThrow(() -> ApiException.forbidden("친구만 볼 수 있어요."));
    }
}
