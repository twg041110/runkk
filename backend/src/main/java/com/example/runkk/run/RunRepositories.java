package com.example.runkk.run;

import java.math.BigDecimal;
import java.time.LocalDateTime;
import java.util.Collection;
import java.util.List;

import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

/** 러닝 관련 저장소 모음 */
public final class RunRepositories {

    private RunRepositories() {
    }

    public interface RunRecordRepository extends JpaRepository<RunRecord, Long> {

        Page<RunRecord> findByMemberMemberIdOrderByStartedAtDesc(Long memberId, Pageable pageable);

        /** 회원 탈퇴: 그 회원의 러닝 기록을 모두 지워요 (경로 점 · 글 첨부를 먼저 정리한 뒤에 불러요) */
        @Modifying
        @Query("delete from RunRecord r where r.member.memberId = :memberId")
        void deleteByMember(@Param("memberId") Long memberId);

        List<RunRecord> findByMemberMemberIdAndStartedAtGreaterThanEqualOrderByStartedAtAsc(Long memberId,
                LocalDateTime from);

        /** 크루 가입 조건 확인: 일정 거리 이상 달린 횟수 */
        long countByMemberMemberIdAndDistanceKmGreaterThanEqual(Long memberId, BigDecimal minKm);

        /** [회원번호, 거리 합계, 횟수] — 친구 랭킹 */
        @Query("""
                select r.member.memberId, sum(r.distanceKm), count(r) from RunRecord r
                where r.member.memberId in :ids and r.startedAt >= :from
                group by r.member.memberId
                """)
        List<Object[]> sumByMembers(@Param("ids") Collection<Long> memberIds, @Param("from") LocalDateTime from);

        /** [거리 합계, 횟수, 시간 합계(초)] 한 줄 — 친구 상세 보기의 누적 기록 */
        @Query("select sum(r.distanceKm), count(r), sum(r.durationSec) from RunRecord r where r.member.memberId = :memberId")
        List<Object[]> totalsOf(@Param("memberId") Long memberId);

        /** 이 사람들이 이 코스로 달린 기록 (최근 것부터) — 이 코스를 달린 친구 */
        @Query("""
                select r from RunRecord r join fetch r.member
                where r.course.courseId = :courseId and r.member.memberId in :ids
                order by r.startedAt desc
                """)
        List<RunRecord> findByCourseAndMembers(@Param("courseId") Long courseId,
                @Param("ids") Collection<Long> memberIds);

        /** [코스번호, 이번 주 달린 사람 수] */
        @Query("""
                select r.course.courseId, count(distinct r.member.memberId) from RunRecord r
                where r.course.courseId in :ids and r.startedAt >= :from
                group by r.course.courseId
                """)
        List<Object[]> runnersByCourses(@Param("ids") Collection<Long> courseIds, @Param("from") LocalDateTime from);

        @Modifying
        @Query("update RunRecord r set r.meetup = null where r.meetup.meetupId in :ids")
        void detachMeetups(@Param("ids") Collection<Long> meetupIds);

        /** 코스가 지워질 때: 러닝 기록은 남기고 코스 연결만 끊는다 */
        @Modifying
        @Query("update RunRecord r set r.course = null where r.course.courseId = :courseId")
        void detachCourse(@Param("courseId") Long courseId);
    }

    public interface RoutePointRepository extends JpaRepository<RoutePoint, Long> {

        List<RoutePoint> findByRecordRecordIdOrderByRecordedAtAscPointIdAsc(Long recordId);

        @Modifying
        @Query("delete from RoutePoint p where p.record.recordId = :recordId")
        void deleteByRecord(@Param("recordId") Long recordId);

        /** 회원 탈퇴: 그 회원이 달린 경로(위치)를 모두 지워요 */
        @Modifying
        @Query("delete from RoutePoint p where p.record.recordId in (select r.recordId from RunRecord r where r.member.memberId = :memberId)")
        void deleteByMember(@Param("memberId") Long memberId);
    }

    public interface RunInviteRepository extends JpaRepository<RunInvite, Long> {

        @Query("select i from RunInvite i join fetch i.inviter left join fetch i.course where i.invitee.memberId = :memberId and i.status in :statuses order by i.runAt asc")
        List<RunInvite> findReceived(@Param("memberId") Long memberId,
                @Param("statuses") Collection<RunInvite.Status> statuses);

        @Query("select i from RunInvite i join fetch i.invitee left join fetch i.course where i.inviter.memberId = :memberId and i.status in :statuses order by i.runAt asc")
        List<RunInvite> findSent(@Param("memberId") Long memberId,
                @Param("statuses") Collection<RunInvite.Status> statuses);

        /** member 가 보냈거나 받은 약속 중 아직 지나지 않은 것 (탈퇴할 때 취소하는 데 써요) */
        @Query("select i from RunInvite i where (i.inviter.memberId = :memberId or i.invitee.memberId = :memberId) and i.status in :statuses and i.runAt >= :now")
        List<RunInvite> findOpenWith(@Param("memberId") Long memberId,
                @Param("statuses") Collection<RunInvite.Status> statuses, @Param("now") LocalDateTime now);

        /** 코스가 지워질 때: 약속은 남기고 코스 연결만 끊는다 */
        @Modifying
        @Query("update RunInvite i set i.course = null where i.course.courseId = :courseId")
        void detachCourse(@Param("courseId") Long courseId);
    }
}
