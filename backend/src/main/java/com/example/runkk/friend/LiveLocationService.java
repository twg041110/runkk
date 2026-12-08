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
import com.example.runkk.safety.BlockRepository;

import jakarta.validation.constraints.DecimalMax;
import jakarta.validation.constraints.DecimalMin;
import jakarta.validation.constraints.NotNull;

/**
 * 달리는 중 친구 위치 보기
 * - 설정 "달리는 중 친구에게 내 위치 보이기"(shareRunLocation)를 켠 사람의 위치만 저장한다. 기본은 꺼짐.
 * - 친구(수락된 관계)에게만 보여 주고, 차단한 사이면 보여 주지 않는다.
 * - 마지막 위치를 받은 지 STALE_SECONDS가 넘으면 달리기를 멈춘 것으로 보고 보여 주지 않는다.
 */
@Service
@Transactional(readOnly = true)
public class LiveLocationService {

    /** 이 시간(초) 동안 새 위치가 없으면 지도에서 뺀다 (앱은 10초쯤마다 보낸다) */
    static final long STALE_SECONDS = 120;

    private final LiveLocationRepository locations;
    private final FriendRepository friends;
    private final MemberSettingsRepository settings;
    private final BlockRepository blocks;
    private final MemberService memberService;

    public LiveLocationService(LiveLocationRepository locations, FriendRepository friends,
            MemberSettingsRepository settings, BlockRepository blocks, MemberService memberService) {
        this.locations = locations;
        this.friends = friends;
        this.settings = settings;
        this.blocks = blocks;
        this.memberService = memberService;
    }

    public record UpdateRequest(
            @NotNull(message = "위치가 필요해요.") @DecimalMin(value = "-90", message = "위치를 확인해 주세요.") @DecimalMax(value = "90", message = "위치를 확인해 주세요.") Double lat,
            @NotNull(message = "위치가 필요해요.") @DecimalMin(value = "-180", message = "위치를 확인해 주세요.") @DecimalMax(value = "180", message = "위치를 확인해 주세요.") Double lng) {
    }

    /** 지도에 그릴 친구 한 명 */
    public record FriendLocation(Long memberId, String nickname, String profileImageUrl, Double lat, Double lng,
            LocalDateTime updatedAt) {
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
        loc.setLat(req.lat());
        loc.setLng(req.lng());
        loc.setUpdatedAt(LocalDateTime.now());
        locations.save(loc);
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
                            l.getLng(), l.getUpdatedAt());
                })
                .toList();
    }
}
