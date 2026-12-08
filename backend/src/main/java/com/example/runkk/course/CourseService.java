package com.example.runkk.course;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.time.DayOfWeek;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.time.temporal.TemporalAdjusters;
import java.util.ArrayList;
import java.util.Arrays;
import java.util.HashMap;
import java.util.HashSet;
import java.util.List;
import java.util.Map;
import java.util.Objects;
import java.util.Set;
import java.util.stream.Collectors;

import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageRequest;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import com.example.runkk.common.ApiException;
import com.example.runkk.common.PageResponse;
import com.example.runkk.course.CourseRepositories.CourseFeatureRepository;
import com.example.runkk.course.CourseRepositories.CourseRepository;
import com.example.runkk.course.CourseRepositories.CourseReviewRepository;
import com.example.runkk.course.CourseRepositories.SavedCourseRepository;
import com.example.runkk.member.Member;
import com.example.runkk.member.MemberDto;
import com.example.runkk.member.MemberService;
import com.example.runkk.run.RunRepositories.RunInviteRepository;
import com.example.runkk.safety.BlockRepository;
import com.example.runkk.safety.Report;
import com.example.runkk.safety.ReportedContent;
import com.example.runkk.run.RunRepositories.RunRecordRepository;

import jakarta.validation.constraints.DecimalMax;
import jakarta.validation.constraints.DecimalMin;
import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;

@Service
@Transactional(readOnly = true)
public class CourseService {

    private final CourseRepository courses;
    private final CourseFeatureRepository features;
    private final CourseReviewRepository reviews;
    private final SavedCourseRepository saved;
    private final RunRecordRepository runs;
    private final RunInviteRepository invites;
    private final MemberService memberService;
    private final BlockRepository blocks;
    private final ReportedContent reported;

    public CourseService(CourseRepository courses, CourseFeatureRepository features, CourseReviewRepository reviews,
            SavedCourseRepository saved, RunRecordRepository runs, RunInviteRepository invites,
            MemberService memberService, BlockRepository blocks, ReportedContent reported) {
        this.reported = reported;
        this.blocks = blocks;
        this.courses = courses;
        this.features = features;
        this.reviews = reviews;
        this.saved = saved;
        this.runs = runs;
        this.invites = invites;
        this.memberService = memberService;
    }

    public record Feature(String type, String name) {
    }

    /** 목록 카드에 쓰는 코스 정보. 카드의 작은 경로 그림 · 추천 배지에 쓰도록 경로(routeData)와 추천 달도 같이 준다 */
    public record Summary(Long courseId, String name, String region, String startPlace, Double startLat,
            Double startLng, Member.Level difficulty, BigDecimal distanceKm, Integer expectedMinutes,
            Integer elevationM, boolean loop, String routeData, String recommendedMonth, List<Feature> features,
            double avgRating, long reviewCount, long weeklyRunners, boolean saved,
            /** 내가 등록한 코스인지 (로그인 안 했으면 false) */
            boolean mine) {
    }

    public record Detail(Long courseId, String name, String description, String region, String startPlace,
            Double startLat, Double startLng, Member.Level difficulty, BigDecimal distanceKm, Integer expectedMinutes,
            Integer elevationM, boolean loop, String beginnerTip, String routeData, String recommendedMonth,
            List<Feature> features, double avgRating, long reviewCount, long weeklyRunners, boolean saved,
            /** 내가 이 코스에 후기를 썼는지 (로그인 안 했으면 false) */
            boolean reviewed,
            /** 내가 등록한 코스인지 (로그인 안 했으면 false) */
            boolean mine) {
    }

    public record Review(Long reviewId, MemberDto.Simple member, int rating, String content,
            List<CourseReview.GoodPoint> goodPoints, LocalDateTime createdAt, boolean mine) {
    }

    public record ReviewRequest(
            @NotNull(message = "별점을 골라 주세요.") @Min(value = 1, message = "별점은 1~5점이에요.") @Max(value = 5, message = "별점은 1~5점이에요.") Integer rating,
            @Size(max = 1000, message = "후기는 1000자까지 쓸 수 있어요.") String content,
            /** 좋았던 점 (없어도 됨) */
            @Size(max = 6) List<CourseReview.GoodPoint> goodPoints) {
    }

    /** 회원이 앱에서 코스를 등록할 때 보내는 값. 지도 경로(route)는 없어도 된다 */
    public record CreateRequest(
            @NotBlank(message = "코스 이름을 적어 주세요.") @Size(max = 100, message = "코스 이름은 100자까지예요.") String name,
            @NotBlank(message = "출발하는 곳을 적어 주세요.") @Size(max = 100, message = "출발하는 곳은 100자까지예요.") String startPlace,
            @NotNull(message = "거리를 적어 주세요.") @DecimalMin(value = "0.5", message = "거리는 0.5km부터 100km까지예요.") @DecimalMax(value = "100", message = "거리는 0.5km부터 100km까지예요.") BigDecimal distanceKm,
            @NotNull(message = "난이도를 골라 주세요.") Member.Level difficulty,
            /** 출발점으로 돌아오는 순환 코스인지. 안 보내면 왕복(false) */
            Boolean loop,
            @Size(max = 500, message = "팁은 500자까지예요.") String beginnerTip,
            @Size(max = 50, message = "지역은 50자까지예요.") String region,
            /** 코스 특징 (예: SURFACE/평지). 없어도 됨 */
            @Size(max = 10, message = "특징은 10개까지예요.") List<Feature> features,
            /** 지도에 그릴 경로 [[위도, 경도], ...]. 내가 뛴 기록에서 고르면 앱이 보낸다 (없어도 됨) */
            @Size(max = 1000, message = "경로가 너무 길어요.") List<List<Double>> route) {
    }

    @Transactional
    public Detail create(Long me, CreateRequest req) {
        Member member = memberService.getActive(me);
        String name = req.name().trim();
        // 이름이 같으면 목록에서 구분이 안 되고, courses.json 코스와도 헷갈려서 막아요
        if (courses.existsByName(name)) {
            throw ApiException.conflict("같은 이름의 코스가 이미 있어요.");
        }
        Course c = new Course();
        c.setName(name);
        c.setStartPlace(req.startPlace().trim());
        c.setRegion(blankToNull(req.region()));
        c.setDistanceKm(req.distanceKm().setScale(2, RoundingMode.HALF_UP));
        c.setDifficulty(req.difficulty());
        c.setLoop(Boolean.TRUE.equals(req.loop()));
        c.setBeginnerTip(blankToNull(req.beginnerTip()));
        c.setCreator(member);
        if (req.route() != null && !req.route().isEmpty()) {
            c.setRouteData(toRouteData(req.route()));
            c.setStartLat(req.route().get(0).get(0));
            c.setStartLng(req.route().get(0).get(1));
        }
        courses.save(c);
        if (req.features() != null) {
            req.features().stream()
                    .filter(f -> f != null && blankToNull(f.type()) != null && blankToNull(f.name()) != null)
                    .forEach(f -> features.save(new CourseFeature(c, clip(f.type().trim(), 30), clip(f.name().trim(), 50))));
        }
        return detail(me, c.getCourseId());
    }

    /** 내가 등록한 코스만 지울 수 있다. 후기 · 저장 · 특징은 같이 지우고, 러닝 기록 · 약속은 남기고 코스 연결만 끊는다 */
    @Transactional
    public void delete(Long me, Long courseId) {
        Course c = get(courseId);
        if (c.getCreator() == null || !c.getCreator().getMemberId().equals(me)) {
            throw ApiException.forbidden("내가 등록한 코스만 지울 수 있어요.");
        }
        reviews.deleteByCourse(courseId);
        saved.deleteByCourse(courseId);
        features.deleteByCourse(courseId);
        runs.detachCourse(courseId);
        invites.detachCourse(courseId);
        courses.delete(c);
    }

    /** 경로를 courses.json과 같은 모양의 글자 "[[위도,경도],...]"로 바꾼다. 점이 2개 미만이거나 좌표가 이상하면 거절 */
    private static String toRouteData(List<List<Double>> route) {
        if (route.size() < 2) {
            throw ApiException.badRequest("경로는 점이 2개 이상이어야 해요.");
        }
        StringBuilder sb = new StringBuilder("[");
        for (List<Double> p : route) {
            if (p == null || p.size() != 2 || p.get(0) == null || p.get(1) == null || !Double.isFinite(p.get(0))
                    || !Double.isFinite(p.get(1)) || Math.abs(p.get(0)) > 90 || Math.abs(p.get(1)) > 180) {
                throw ApiException.badRequest("경로 좌표를 확인해 주세요.");
            }
            if (sb.length() > 1) {
                sb.append(',');
            }
            sb.append('[').append(p.get(0)).append(',').append(p.get(1)).append(']');
        }
        return sb.append(']').toString();
    }

    private static String clip(String s, int max) {
        return s.length() <= max ? s : s.substring(0, max);
    }

    public PageResponse<Summary> list(Long me, String region, Member.Level difficulty, BigDecimal maxKm,
            String keyword, int page, int size) {
        Page<Course> result = courses.search(blankToNull(region), difficulty, maxKm, blankToNull(keyword),
                PageRequest.of(page, size));
        Stats stats = stats(me, result.getContent().stream().map(Course::getCourseId).toList());
        return PageResponse.of(result, c -> toSummary(c, stats, me));
    }

    public Detail detail(Long me, Long courseId) {
        Course c = get(courseId);
        Stats s = stats(me, List.of(courseId));
        return new Detail(c.getCourseId(), c.getName(), c.getDescription(), c.getRegion(), c.getStartPlace(),
                c.getStartLat(), c.getStartLng(), c.getDifficulty(), c.getDistanceKm(), c.getExpectedMinutes(),
                c.getElevationM(), c.isLoop(), c.getBeginnerTip(), c.getRouteData(), c.getRecommendedMonth(),
                s.features(courseId), s.avg(courseId), s.count(courseId), s.runners(courseId), s.saved(courseId),
                me != null && reviews.existsByCourseCourseIdAndMemberMemberId(courseId, me), isMine(c, me));
    }

    public PageResponse<Review> reviews(Long me, Long courseId, int page, int size) {
        get(courseId);
        // 내가 차단한 사람의 후기는 목록에서 빼요 (별점 평균에는 그대로 들어가요)
        List<Long> hidden = me == null ? new ArrayList<>() : new ArrayList<>(blocks.findBlockedIds(me));
        if (hidden.isEmpty()) {
            hidden.add(-1L); // 'not in'에 빈 목록을 넣으면 DB마다 동작이 달라요
        }
        // 서로 다른 사람 4명에게 신고된 후기도 빼요
        List<Long> reportedIds = reported.hiddenIds(Report.TargetType.COURSE_REVIEW);
        return PageResponse.of(reviews.findByCourse(courseId, hidden, reportedIds, PageRequest.of(page, size)),
                r -> toReview(r, me));
    }

    @Transactional
    public Review addReview(Long me, Long courseId, ReviewRequest req) {
        Member member = memberService.getActive(me);
        Course course = get(courseId);
        // 한 사람은 한 코스에 후기를 한 번만 (지우면 다시 쓸 수 있어요)
        if (reviews.existsByCourseCourseIdAndMemberMemberId(courseId, me)) {
            throw ApiException.conflict("이미 이 코스에 후기를 남겼어요.");
        }
        CourseReview r = new CourseReview();
        r.setCourse(course);
        r.setMember(member);
        r.setRating(req.rating());
        r.setContent(req.content() == null ? null : req.content().trim());
        // 같은 것을 두 번 고르면 한 번만, 고른 순서는 그대로
        List<CourseReview.GoodPoint> points = req.goodPoints() == null ? List.of()
                : req.goodPoints().stream().filter(Objects::nonNull).distinct().toList();
        r.setGoodPoints(points.isEmpty() ? null
                : points.stream().map(Enum::name).collect(Collectors.joining(",")));
        reviews.save(r);
        return toReview(r, me);
    }

    @Transactional
    public void deleteReview(Long me, Long reviewId) {
        CourseReview r = reviews.findById(reviewId).orElseThrow(() -> ApiException.notFound("후기를 찾을 수 없어요."));
        if (!r.getMember().getMemberId().equals(me)) {
            throw ApiException.forbidden("내가 쓴 후기만 지울 수 있어요.");
        }
        reviews.delete(r);
    }

    @Transactional
    public void save(Long me, Long courseId) {
        Member member = memberService.getActive(me);
        Course course = get(courseId);
        if (saved.findByMemberMemberIdAndCourseCourseId(me, courseId).isEmpty()) {
            saved.save(new SavedCourse(member, course));
        }
    }

    @Transactional
    public void unsave(Long me, Long courseId) {
        saved.deleteMine(me, courseId);
    }

    public PageResponse<Summary> savedCourses(Long me, int page, int size) {
        Page<SavedCourse> result = saved.findMine(me, PageRequest.of(page, size));
        Stats stats = stats(me, result.getContent().stream().map(s -> s.getCourse().getCourseId()).toList());
        return PageResponse.of(result, s -> toSummary(s.getCourse(), stats, me));
    }

    public Course get(Long courseId) {
        return courses.findById(courseId).orElseThrow(() -> ApiException.notFound("코스를 찾을 수 없어요."));
    }

    // ---- 목록 한 번에 필요한 숫자(별점, 후기 수, 이번 주 러너, 저장 여부)를 모아서 계산 ----

    private record Stats(Map<Long, List<Feature>> featureMap, Map<Long, Object[]> reviewMap,
            Map<Long, Long> runnerMap, Set<Long> savedSet) {

        List<Feature> features(Long id) {
            return featureMap.getOrDefault(id, List.of());
        }

        double avg(Long id) {
            Object[] row = reviewMap.get(id);
            if (row == null || row[1] == null) {
                return 0;
            }
            return BigDecimal.valueOf(((Number) row[1]).doubleValue()).setScale(1, RoundingMode.HALF_UP)
                    .doubleValue();
        }

        long count(Long id) {
            Object[] row = reviewMap.get(id);
            return row == null ? 0 : ((Number) row[2]).longValue();
        }

        long runners(Long id) {
            return runnerMap.getOrDefault(id, 0L);
        }

        boolean saved(Long id) {
            return savedSet.contains(id);
        }
    }

    private Stats stats(Long me, List<Long> ids) {
        if (ids.isEmpty()) {
            return new Stats(Map.of(), Map.of(), Map.of(), Set.of());
        }
        Map<Long, List<Feature>> featureMap = features.findByCourseCourseIdIn(ids).stream()
                .collect(Collectors.groupingBy(f -> f.getCourse().getCourseId(),
                        Collectors.mapping(f -> new Feature(f.getFeatureType(), f.getFeatureName()),
                                Collectors.toList())));
        Map<Long, Object[]> reviewMap = new HashMap<>();
        reviews.stats(ids).forEach(row -> reviewMap.put((Long) row[0], row));
        LocalDateTime weekStart = LocalDate.now().with(TemporalAdjusters.previousOrSame(DayOfWeek.MONDAY))
                .atStartOfDay();
        Map<Long, Long> runnerMap = new HashMap<>();
        runs.runnersByCourses(ids, weekStart).forEach(row -> runnerMap.put((Long) row[0], (Long) row[1]));
        Set<Long> savedSet = me == null ? Set.of() : new HashSet<>(saved.savedIds(me, ids));
        return new Stats(featureMap, reviewMap, runnerMap, savedSet);
    }

    private static boolean isMine(Course c, Long me) {
        return me != null && c.getCreator() != null && c.getCreator().getMemberId().equals(me);
    }

    private static Summary toSummary(Course c, Stats s, Long me) {
        Long id = c.getCourseId();
        return new Summary(id, c.getName(), c.getRegion(), c.getStartPlace(), c.getStartLat(), c.getStartLng(),
                c.getDifficulty(), c.getDistanceKm(), c.getExpectedMinutes(), c.getElevationM(), c.isLoop(),
                c.getRouteData(), c.getRecommendedMonth(), s.features(id), s.avg(id), s.count(id), s.runners(id),
                s.saved(id), isMine(c, me));
    }

    private static Review toReview(CourseReview r, Long me) {
        List<CourseReview.GoodPoint> points = r.getGoodPoints() == null ? List.of()
                : Arrays.stream(r.getGoodPoints().split(",")).map(CourseReview.GoodPoint::valueOf).toList();
        return new Review(r.getReviewId(), MemberDto.Simple.of(r.getMember()), r.getRating(), r.getContent(), points,
                r.getCreatedAt(), r.getMember().getMemberId().equals(me));
    }

    static String blankToNull(String s) {
        return s == null || s.isBlank() ? null : s.trim();
    }
}
