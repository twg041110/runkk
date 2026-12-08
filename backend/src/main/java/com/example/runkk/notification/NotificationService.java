package com.example.runkk.notification;

import java.time.LocalDateTime;
import java.time.LocalTime;
import java.time.ZoneId;

import org.springframework.beans.factory.annotation.Value;
import org.springframework.data.domain.PageRequest;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.transaction.support.TransactionSynchronization;
import org.springframework.transaction.support.TransactionSynchronizationManager;

import com.example.runkk.common.ApiException;
import com.example.runkk.common.PageResponse;
import com.example.runkk.member.Member;
import com.example.runkk.member.MemberService;
import com.example.runkk.member.MemberSettings;

@Service
@Transactional(readOnly = true)
public class NotificationService {

    private static final ZoneId SEOUL = ZoneId.of("Asia/Seoul");

    private final NotificationRepository repo;
    private final MemberService memberService;
    private final ExpoPushClient push;
    private final long loginDays; // 로그인이 유지되는 날 수 (토큰 만료와 같은 값)

    public NotificationService(NotificationRepository repo, MemberService memberService, ExpoPushClient push,
            @Value("${runkk.jwt.expire-days:14}") long loginDays) {
        this.repo = repo;
        this.memberService = memberService;
        this.push = push;
        this.loginDays = loginDays;
    }

    public record Item(Long notificationId, Notification.Type type, String title, String content, Long targetId,
            boolean read, LocalDateTime createdAt) {

        static Item of(Notification n) {
            return new Item(n.getNotificationId(), n.getType(), n.getTitle(), n.getContent(), n.getTargetId(),
                    n.isRead(), n.getCreatedAt());
        }
    }

    /**
     * 알림 만들기. 받는 사람이 푸시 알림 받기를 껐거나 그 종류의 알림을 꺼 두었으면 만들지 않는다.
     * 만들면 폰에도 푸시 알림을 보낸다. 단 방해 금지 시간에는 푸시 없이 앱 알림 목록에만 쌓인다(빨간 점은 뜸).
     * 14일 넘게 앱을 열지 않은 사람(폰의 로그인이 풀림)에게도 푸시를 보내지 않는다.
     * 다른 기능(친구 요청, 댓글 등)의 저장과 같은 트랜잭션 안에서 불린다.
     */
    @Transactional
    public void send(Member receiver, Notification.Type type, String title, String content, Long targetId) {
        if (receiver == null || !receiver.isActive()) {
            return;
        }
        MemberSettings settings = memberService.settingsOf(receiver);
        if (!settings.isPushEnabled() || !wants(settings, type)) {
            return;
        }
        Notification n = new Notification();
        n.setMember(receiver);
        n.setType(type);
        n.setTitle(title);
        n.setContent(content);
        n.setTargetId(targetId);
        repo.save(n);

        String token = receiver.getPushToken();
        LocalDateTime lastOpened = receiver.getLastLoginAt();
        boolean signedIn = lastOpened != null && lastOpened.isAfter(LocalDateTime.now().minusDays(loginDays));
        if (token != null && signedIn && !inQuietTime(settings, LocalTime.now(SEOUL))) {
            // 원래 요청(친구 요청 등)이 저장된 뒤에만 보낸다 (중간에 실패해서 취소되면 푸시도 안 감)
            TransactionSynchronizationManager.registerSynchronization(new TransactionSynchronization() {
                @Override
                public void afterCommit() {
                    push.send(token, title, content);
                }
            });
        }
    }

    /**
     * 지금이 방해 금지 시간인지. 시작 ~ 종료 사이면 true (종료 시각은 빼고).
     * 22:00 ~ 07:00처럼 자정을 넘기는 시간도 된다. 꺼져 있거나(비어 있음) 시작과 종료가 같으면 false
     */
    static boolean inQuietTime(MemberSettings s, LocalTime now) {
        LocalTime start = s.getQuietStart();
        LocalTime end = s.getQuietEnd();
        if (start == null || end == null || start.equals(end)) {
            return false;
        }
        if (start.isBefore(end)) {
            return !now.isBefore(start) && now.isBefore(end);
        }
        return !now.isBefore(start) || now.isBefore(end);
    }

    /** send와 같지만, 이 사람에게 같은 종류 · 같은 대상의 알림을 이미 보냈으면 다시 보내지 않는다 */
    @Transactional
    public void sendOnce(Member receiver, Notification.Type type, String title, String content, Long targetId) {
        if (receiver != null && repo.existsByMemberMemberIdAndTypeAndTargetId(receiver.getMemberId(), type, targetId)) {
            return;
        }
        send(receiver, type, title, content, targetId);
    }

    /** send와 같지만, 내용까지 똑같은 알림을 이미 보냈으면 다시 보내지 않는다 */
    @Transactional
    public void sendUnlessSame(Member receiver, Notification.Type type, String title, String content, Long targetId) {
        if (receiver != null && repo.existsByMemberMemberIdAndTypeAndTargetIdAndContent(receiver.getMemberId(), type,
                targetId, content)) {
            return;
        }
        send(receiver, type, title, content, targetId);
    }

    /** send와 같지만, 같은 종류 · 같은 대상의 알림을 최근 minutes분 안에 보냈으면 다시 보내지 않는다 */
    @Transactional
    public void sendUnlessRecent(Member receiver, Notification.Type type, String title, String content, Long targetId,
            long minutes) {
        if (receiver != null && repo.existsByMemberMemberIdAndTypeAndTargetIdAndCreatedAtAfter(receiver.getMemberId(),
                type, targetId, java.time.LocalDateTime.now().minusMinutes(minutes))) {
            return;
        }
        send(receiver, type, title, content, targetId);
    }

    private static boolean wants(MemberSettings s, Notification.Type type) {
        return switch (type) {
            case FRIEND_REQUEST, FRIEND_ACCEPTED -> s.isNotifyFriendRequest();
            case RUN_INVITE, RUN_INVITE_ACCEPTED, FRIEND_RUN_START -> s.isNotifyRunInvite();
            case CREW_JOIN_REQUEST, CREW_APPROVED -> s.isNotifyCrewMember();
            case CREW_NOTICE -> s.isNotifyCrewNotice();
            case CREW_MEETUP -> s.isNotifyCrewSchedule();
            case COMMENT -> s.isNotifyComment();
            case LIKE -> s.isNotifyLike();
            case HOT_POST -> s.isNotifyHotPost();
        };
    }

    public PageResponse<Item> list(Long memberId, int page, int size) {
        return PageResponse.of(repo.findByMemberMemberIdOrderByCreatedAtDesc(memberId, PageRequest.of(page, size)),
                Item::of);
    }

    public long unreadCount(Long memberId) {
        return repo.countByMemberMemberIdAndIsReadFalse(memberId);
    }

    @Transactional
    public void read(Long memberId, Long notificationId) {
        Notification n = repo.findById(notificationId)
                .filter(found -> found.getMember().getMemberId().equals(memberId))
                .orElseThrow(() -> ApiException.notFound("알림을 찾을 수 없어요."));
        n.setRead(true);
    }

    @Transactional
    public void readAll(Long memberId) {
        repo.markAllRead(memberId);
    }
}
