package com.example.runkk.course;

import java.math.BigDecimal;
import java.time.LocalDateTime;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.function.Function;
import java.util.stream.Collectors;

import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import com.example.runkk.common.ApiException;
import com.example.runkk.course.CourseRepositories.CourseRepository;
import com.example.runkk.friend.Friend;
import com.example.runkk.friend.FriendRepository;
import com.example.runkk.member.Member;
import com.example.runkk.run.RunRecord;
import com.example.runkk.run.RunRepositories.RunRecordRepository;
import com.example.runkk.safety.BlockRepository;

/**
 * 이 코스를 달린 친구 (저장한 코스 상세의 "이 코스를 달린 친구" 칸)
 * - 내 친구(수락된 관계)가 이 코스로 달린 기록만 모은다. 차단한 사이는 뺀다.
 * - 친구마다 한 줄: 달린 횟수, 가장 최근에 달린 날, 완주한 기록 중 가장 빠른 시간.
 */
@Service
@Transactional(readOnly = true)
public class CourseFriendService {

    /** 달성률이 이 값(%) 이상이면 완주로 본다 */
    private static final BigDecimal FINISHED = new BigDecimal("100");

    private final CourseRepository courses;
    private final FriendRepository friends;
    private final RunRecordRepository runs;
    private final BlockRepository blocks;

    public CourseFriendService(CourseRepository courses, FriendRepository friends, RunRecordRepository runs,
            BlockRepository blocks) {
        this.courses = courses;
        this.friends = friends;
        this.runs = runs;
        this.blocks = blocks;
    }

    /** 친구 한 명. bestDurationSec · bestPaceSec는 완주한 기록이 없으면 null */
    public record FriendRun(Long memberId, String nickname, String profileImageUrl, int runCount,
            LocalDateTime lastRunAt, Integer bestDurationSec, Integer bestPaceSec) {
    }

    public List<FriendRun> friendRuns(Long me, Long courseId) {
        if (!courses.existsById(courseId)) {
            throw ApiException.notFound("코스를 찾을 수 없어요.");
        }
        // 친구 관계에서 "내가 아닌 쪽"이 친구다
        Map<Long, Member> friendMap = friends.findAllOf(me, Friend.Status.ACCEPTED).stream()
                .map(f -> f.getRequester().getMemberId().equals(me) ? f.getReceiver() : f.getRequester())
                .filter(m -> m.getStatus() == Member.Status.ACTIVE)
                .filter(m -> !blocks.blockedEitherWay(me, m.getMemberId()))
                .collect(Collectors.toMap(Member::getMemberId, Function.identity(), (a, b) -> a));
        if (friendMap.isEmpty()) {
            return List.of();
        }
        // 최근 기록부터 온다. 친구별로 묶는다
        Map<Long, List<RunRecord>> byFriend = new LinkedHashMap<>();
        for (RunRecord r : runs.findByCourseAndMembers(courseId, friendMap.keySet())) {
            byFriend.computeIfAbsent(r.getMember().getMemberId(), k -> new ArrayList<>()).add(r);
        }
        List<FriendRun> result = new ArrayList<>();
        byFriend.forEach((friendId, records) -> {
            Member m = friendMap.get(friendId);
            RunRecord best = records.stream()
                    .filter(r -> r.getCompletionRate() != null && r.getCompletionRate().compareTo(FINISHED) >= 0)
                    .min(Comparator.comparing(RunRecord::getDurationSec))
                    .orElse(null);
            result.add(new FriendRun(friendId, m.getNickname(), m.getProfileImageUrl(), records.size(),
                    records.get(0).getStartedAt(), best == null ? null : best.getDurationSec(),
                    best == null ? null : best.getAvgPaceSec()));
        });
        return result; // 가장 최근에 달린 친구가 먼저
    }
}
