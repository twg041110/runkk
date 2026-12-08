package com.example.runkk.course;

import java.math.BigDecimal;
import java.util.Collection;
import java.util.List;
import java.util.Optional;

import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import com.example.runkk.member.Member;

/** 코스 관련 저장소 모음 */
public final class CourseRepositories {

    private CourseRepositories() {
    }

    public interface CourseRepository extends JpaRepository<Course, Long> {

        /** 비어 있는(null) 조건은 무시하고 찾는다 */
        @Query("""
                select c from Course c
                where (:region is null or c.region = :region)
                  and (:difficulty is null or c.difficulty = :difficulty)
                  and (:maxKm is null or c.distanceKm <= :maxKm)
                  and (:keyword is null or c.name like concat('%', :keyword, '%') or c.startPlace like concat('%', :keyword, '%'))
                order by c.courseId
                """)
        Page<Course> search(@Param("region") String region, @Param("difficulty") Member.Level difficulty,
                @Param("maxKm") BigDecimal maxKm, @Param("keyword") String keyword, Pageable pageable);

        /** 같은 이름의 코스가 이미 있는지 (회원이 코스를 등록할 때 이름이 겹치지 않게) */
        boolean existsByName(String name);

        /**
         * 운영자 코스(등록한 회원이 없는 코스) 중에 같은 이름이 있는지 (courses.json을 두 번 넣지 않으려고).
         * 회원이 등록한 코스는 세지 않는다. 회원이 같은 이름을 먼저 써도 운영자 코스가 빠지지 않게.
         */
        boolean existsByNameAndCreatorIsNull(String name);
    }

    public interface CourseFeatureRepository extends JpaRepository<CourseFeature, Long> {

        List<CourseFeature> findByCourseCourseIdIn(Collection<Long> courseIds);

        @Modifying
        @Query("delete from CourseFeature f where f.course.courseId = :courseId")
        void deleteByCourse(@Param("courseId") Long courseId);
    }

    public interface CourseReviewRepository extends JpaRepository<CourseReview, Long> {

        /** hidden: 내가 차단한 사람들 (그 사람의 후기는 빼요. 없으면 없는 번호 하나를 넣어요) */
        @Query(value = "select r from CourseReview r join fetch r.member where r.course.courseId = :courseId and r.member.memberId not in :hidden and r.reviewId not in :reported order by r.createdAt desc",
                countQuery = "select count(r) from CourseReview r where r.course.courseId = :courseId and r.member.memberId not in :hidden and r.reviewId not in :reported")
        Page<CourseReview> findByCourse(@Param("courseId") Long courseId, @Param("hidden") Collection<Long> hidden,
                @Param("reported") Collection<Long> reported,
                Pageable pageable);

        /** 이 사람이 이 코스에 후기를 썼는지 (코스마다 한 번만 쓸 수 있어서) */
        boolean existsByCourseCourseIdAndMemberMemberId(Long courseId, Long memberId);

        /** [코스번호, 평균별점, 후기수] */
        @Query("select r.course.courseId, avg(r.rating), count(r) from CourseReview r where r.course.courseId in :ids group by r.course.courseId")
        List<Object[]> stats(@Param("ids") Collection<Long> courseIds);

        @Modifying
        @Query("delete from CourseReview r where r.course.courseId = :courseId")
        void deleteByCourse(@Param("courseId") Long courseId);
    }

    public interface SavedCourseRepository extends JpaRepository<SavedCourse, Long> {

        Optional<SavedCourse> findByMemberMemberIdAndCourseCourseId(Long memberId, Long courseId);

        @Query("select s.course.courseId from SavedCourse s where s.member.memberId = :memberId and s.course.courseId in :ids")
        List<Long> savedIds(@Param("memberId") Long memberId, @Param("ids") Collection<Long> courseIds);

        @Query(value = "select s from SavedCourse s join fetch s.course where s.member.memberId = :memberId order by s.savedAt desc",
                countQuery = "select count(s) from SavedCourse s where s.member.memberId = :memberId")
        Page<SavedCourse> findMine(@Param("memberId") Long memberId, Pageable pageable);

        @Modifying
        @Query("delete from SavedCourse s where s.member.memberId = :memberId and s.course.courseId = :courseId")
        int deleteMine(@Param("memberId") Long memberId, @Param("courseId") Long courseId);

        @Modifying
        @Query("delete from SavedCourse s where s.course.courseId = :courseId")
        void deleteByCourse(@Param("courseId") Long courseId);

        /** 회원 탈퇴: 그 회원이 저장한 코스를 모두 지워요 */
        @Modifying
        @Query("delete from SavedCourse s where s.member.memberId = :memberId")
        void deleteByMember(@Param("memberId") Long memberId);
    }
}
