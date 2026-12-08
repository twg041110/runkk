package com.example.runkk.friend;

import java.time.LocalDateTime;
import java.util.List;
import java.util.Map;
import java.util.function.Function;
import java.util.stream.Collectors;

import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import com.example.runkk.member.Member;
import com.example.runkk.member.MemberService;
import com.example.runkk.member.MemberSettings;
import com.example.runkk.member.MemberSettingsRepository;
import com.example.runkk.notification.Notification;
import com.example.runkk.notification.NotificationService;
import com.example.runkk.safety.BlockRepository;

import jakarta.validation.constraints.DecimalMax;
import jakarta.validation.constraints.DecimalMin;
import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotNull;

/**
 * 달리는 중 친구 위치 보기
 * - 설정 "달리는 중 친구에게 내 위치 보이기"(shareRunLocation)를 켠 사람의 위치만 저장한다. 기본은 꺼짐.
 * - 친구(수락된 관계)에게만 보여 주고, 차단한 사이면 보여 주지 않는다.
 * - 마지막 위치를 받은 지 STALE_SECONDS가 넘으면 달리기를 멈춘 것으로 보고 보여 주지 않는다.
 * - 달리기를 시작하면(첫 위치가 올라오면) 친구들에게 "OO님이 달리기 시작했어요" 알림을 보낸다.
 */
@Service
@Transactional(readOnly = true)
public class LiveLocationService {

    /** 이 시간(초) 동안 새 위치가 없으면 지도에서 뺀다 (앱은 10초쯤마다 보낸다) */
    static final long STALE_SECONDS = 120;

    /** 같은 친구의 달리기 시작 알림은 이 시간(분) 안에 한 번만 보낸다 (짧게 여러 번 시작해도 알림이 쌓이지 않게) */
    static final long START_NOTICE_GAP_MINUTES = 30;

    private final LiveLocationRepository locations;
    private final FriendRepository friends;
    private final MemberSettingsRepository settings;
    private final BlockRepository blocks;
    private final MemberService memberService;
    private final NotificationService notifications;
    private final FriendMuteRepository mutes;

    public LiveLocationService(LiveLocationRepository locations, FriendRepository friends,
            MemberSettingsRepository settings, BlockRepository blocks, MemberService memberService,
            NotificationService notifications, FriendMuteRepository mutes) {
        this.locations = locations;
        this.friends = friends;
        this.settings = settings;
        this.blocks = blocks;
        this.memberService = memberService;
        this.notifications = notifications;
        this.mutes = mutes;
    }

    public record UpdateRequest(
            @NotNull(message = "위치가 필요해요.") @DecimalMin(value = "-90", message = "위치를 확인해 주세요.") @DecimalMax(value = "90", message = "위치를 확인해 주세요.") Double lat,
            @NotNull(message = "위치가 필요해요.") @DecimalMin(value = "-180", message = "위치를 확인해 주세요.") @DecimalMax(value = "180", message = "위치를 확인해 주세요.") Double lng,
            // 지금까지 달린 거리(m) · 시간(초). 예전 앱은 안 보내서 없어도 된다
            @Min(value = 0, message = "거리를 확인해 주세요.") @Max(value = 1_000_000, message = "거리를 확인해 주세요.") Integer distanceM,
            @Min(value = 0, message = "시간을 확인해 주세요.") @Max(value = 604_800, message = "시간을 확인해 주세요.") Integer elapsedSec) {
    }

    /** 지도에 그릴 친구 한 명 */
    public record FriendLocation(Long memberId, String nickname, String profileImageUrl, Double lat, Double lng,
            Integer distanceM, Integer elapsedSec, LocalDateTime updatedAt) {
    }

    /** 달리는 중 내 위치를 올린다. 위치 공개를 꺼 둔 사람이 보내면 저장하지 않고, 남아 있던 위치도 지운다 */
    @Transactional
    public void update(Long me, UpdateRequest req) {
        Member member = memberService.getActive(me);
        if (!memberService.settingsOf(member).isShareRunLocation()) {
            locations.deleteById(me);
            return;
        }
        LiveLocation loc = locations.findById(me).orElseGet(() -> new LiveLocation(me));
        // 남아 있는 위치가 없거나 오래됐으면 지금 막 달리기를 시작한 것이다
        boolean started = loc.getUpdatedAt() == null
                || loc.getUpdatedAt().isBefore(LocalDateTime.now().minusSeconds(STALE_SECONDS));
        loc.setLat(req.lat());
        loc.setLng(req.lng());
        loc.setDistanceM(req.distanceM());
        loc.setElapsedSec(req.elapsedSec());
        loc.setUpdatedAt(LocalDateTime.now());
        locations.save(loc);
        if (started) {
            notifyFriends(member);
        }
    }

    /** 내 친구들에게 달리기 시작 알림. 차단한 사이는 빼고, 받는 사람이 알림을 꺼 두었으면 NotificationService가 안 만든다 */
    private void notifyFriends(Member me) {
        Long myId = me.getMemberId();
        friends.findAllOf(myId, Friend.Status.ACCEPTED).stream()
                .map(f -> f.getRequester().getMemberId().equals(myId) ? f.getReceiver() : f.getRequester())
                .filter(m -> m.getStatus() == Member.Status.ACTIVE)
                .filter(m -> !blocks.blockedEitherWay(myId, m.getMemberId()))
                // "이 친구 알림 끄기"를 해 둔 친구에게는 안 보낸다
                .filter(m -> !mutes.existsByOwnerIdAndTargetId(m.getMemberId(), myId))
                .forEach(m -> notifications.sendUnlessRecent(m, Notification.Type.FRIEND_RUN_START,
                        me.getNickname() + "님이 달리기 시작했어요", null, myId, START_NOTICE_GAP_MINUTES));
    }

    /** 달리기가 끝나면 내 위치를 지운다 */
    @Transactional
    public void stop(Long me) {
        locations.deleteById(me);
    }

    /** 지금 달리는 중인 내 친구들의 위치 */
    public List<FriendLocation> friendLocations(Long me) {
        // 친구 관계에서 "내가 아닌 쪽"이 친구다
        Map<Long, Member> friendMap = friends.findAllOf(me, Friend.Status.ACCEPTED).stream()
                .map(f -> f.getRequester().getMemberId().equals(me) ? f.getReceiver() : f.getRequester())
                .filter(m -> m.getStatus() == Member.Status.ACTIVE)
                .collect(Collectors.toMap(Member::getMemberId, Function.identity(), (a, b) -> a));
        if (friendMap.isEmpty()) {
            return List.of();
        }
        List<LiveLocation> recent = locations.findByMemberIdInAndUpdatedAtGreaterThanEqual(friendMap.keySet(),
                LocalDateTime.now().minusSeconds(STALE_SECONDS));
        if (recent.isEmpty()) {
            return List.of();
        }
        // 위치를 올린 뒤에 공개를 끈 사람은 뺀다
        Map<Long, MemberSettings> settingMap = settings
                .findAllById(recent.stream().map(LiveLocation::getMemberId).toList()).stream()
                .collect(Collectors.toMap(MemberSettings::getMemberId, Function.identity()));
        return recent.stream()
                .filter(l -> settingMap.containsKey(l.getMemberId())
                        && settingMap.get(l.getMemberId()).isShareRunLocation())
                .filter(l -> !blocks.blockedEitherWay(me, l.getMemberId()))
                .map(l -> {
                    Member m = friendMap.get(l.getMemberId());
                    return new FriendLocation(m.getMemberId(), m.getNickname(), m.getProfileImageUrl(), l.getLat(),
                            l.getLng(), l.getDistanceM(), l.getElapsedSec(), l.getUpdatedAt());
                })
                .toList();
    }
}
