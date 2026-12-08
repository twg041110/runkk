package com.example.runkk.course;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Objects;
import java.util.concurrent.ConcurrentHashMap;
import java.util.stream.Collectors;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import com.example.runkk.member.Member;
import com.example.runkk.member.MemberService;
import com.example.runkk.run.RunRecord;
import com.example.runkk.run.RunRepositories.RunRecordRepository;

import tools.jackson.databind.JsonNode;
import tools.jackson.databind.json.JsonMapper;

/**
 * AI 코스 추천: 내 최근 기록에 맞는 코스 3개 + 이유 한 줄 (GET /api/courses/ai-picks)
 *
 * 1. 최근 4주 기록(횟수 · 평균 거리 · 평균 페이스)과 코스 목록을 글로 만들어 Gemini에 보낸다 (GeminiClient)
 *    닉네임 · 이메일 같은 개인정보는 보내지 않는다
 * 2. 답에서 목록에 있는 코스만 순서대로 3개까지 쓰고, 모자라면 기본 추천으로 채운다
 * 3. Gemini가 실패하면 기본 추천(거리 · 난이도 · 지역 · 별점 점수)만 보여 준다 → source "BASIC"
 * 4. 같은 날 기록이 그대로면 아까 결과를 다시 준다 (Gemini를 다시 부르지 않음)
 *    Gemini는 한 사람당 하루 runkk.ai.daily-limit 번까지만 부른다 (무료 한도 보호)
 * 저장은 서버 메모리라 서버를 다시 켜면 처음부터 다시 센다.
 */
@Service
@Transactional(readOnly = true)
public class CourseAiService {

    /** 추천 한 개: 코스 정보(목록 카드와 같은 모양) + 이유 한 줄 */
    public record Pick(CourseService.Summary course, String reason) {
    }

    /** source: "AI"(Gemini가 고름) 또는 "BASIC"(기본 추천) */
    public record Result(String source, List<Pick> picks) {
    }

    /** 최근 4주 기록 요약 */
    private record Profile(int count, double avgKm, int avgPaceSec, double maxKm, List<String> courseNames) {
    }

    private record Saved(LocalDate day, String dataKey, Result result) {
    }

    private record Calls(LocalDate day, int count) {
    }

    private static final Logger log = LoggerFactory.getLogger(CourseAiService.class);
    private static final int PICKS = 3;

    /** Gemini 답 모양: {"picks":[{"courseId":1,"reason":"..."}]} */
    private static final Map<String, Object> SCHEMA = Map.of(
            "type", "OBJECT",
            "properties", Map.of("picks", Map.of(
                    "type", "ARRAY",
                    "items", Map.of(
                            "type", "OBJECT",
                            "properties", Map.of(
                                    "courseId", Map.of("type", "INTEGER"),
                                    "reason", Map.of("type", "STRING")),
                            "required", List.of("courseId", "reason")))),
            "required", List.of("picks"));

    private final CourseService courseService;
    private final MemberService memberService;
    private final RunRecordRepository runs;
    private final GeminiClient gemini;
    private final JsonMapper json;
    private final int dailyLimit;

    private final Map<Long, Saved> saved = new ConcurrentHashMap<>();
    private final Map<Long, Calls> calls = new ConcurrentHashMap<>();

    public CourseAiService(CourseService courseService, MemberService memberService, RunRecordRepository runs,
            GeminiClient gemini, JsonMapper json, @Value("${runkk.ai.daily-limit}") int dailyLimit) {
        this.courseService = courseService;
        this.memberService = memberService;
        this.runs = runs;
        this.gemini = gemini;
        this.json = json;
        this.dailyLimit = dailyLimit;
    }

    public Result recommend(Long me) {
        Member member = memberService.getActive(me);
        List<CourseService.Summary> courses = courseService.list(me, null, null, null, null, 0, 50).content();
        List<RunRecord> recent = runs.findByMemberMemberIdAndStartedAtGreaterThanEqualOrderByStartedAtAsc(me,
                LocalDateTime.now().minusDays(28));
        Profile profile = profileOf(recent);
        List<Pick> basic = basicPicks(member, profile, courses);

        // 같은 날 · 같은 기록 · 같은 코스 수 · 같은 목표면 아까 결과
        LocalDate today = LocalDate.now();
        String dataKey = recent.stream().map(r -> String.valueOf(r.getRecordId())).collect(Collectors.joining(","))
                + "|" + courses.size() + "|" + member.getWeeklyGoalKm();
        Saved last = saved.get(me);
        if (last != null && last.day().equals(today) && last.dataKey().equals(dataKey)) {
            return last.result();
        }
        if (courses.isEmpty() || !useCall(me, today)) {
            return new Result("BASIC", basic);
        }

        List<Pick> ai = gemini.generate(promptOf(member, profile, courses), SCHEMA)
                .map(text -> parse(text, courses))
                .orElse(List.of());
        if (ai.isEmpty()) {
            return new Result("BASIC", basic); // 실패한 결과는 저장하지 않아서 다음에 다시 시도한다
        }
        List<Pick> picks = new ArrayList<>(ai);
        for (Pick b : basic) {
            if (picks.size() >= Math.min(PICKS, courses.size())) {
                break;
            }
            if (picks.stream().noneMatch(p -> p.course().courseId().equals(b.course().courseId()))) {
                picks.add(b);
            }
        }
        Result result = new Result("AI", picks);
        saved.put(me, new Saved(today, dataKey, result));
        return result;
    }

    /** 오늘 Gemini를 더 부를 수 있으면 한 번 쓰고 true */
    private boolean useCall(Long me, LocalDate today) {
        Calls c = calls.compute(me, (id, old) -> old == null || !old.day().equals(today) ? new Calls(today, 1)
                : new Calls(today, old.count() + 1));
        return c.count() <= dailyLimit;
    }

    private static Profile profileOf(List<RunRecord> recent) {
        List<RunRecord> done = recent.stream()
                .filter(r -> r.getDistanceKm() != null && r.getDistanceKm().signum() > 0).toList();
        if (done.isEmpty()) {
            return new Profile(0, 0, 0, 0, List.of());
        }
        double totalKm = done.stream().mapToDouble(r -> r.getDistanceKm().doubleValue()).sum();
        long totalSec = done.stream().mapToLong(r -> r.getDurationSec() == null ? 0 : r.getDurationSec()).sum();
        double maxKm = done.stream().mapToDouble(r -> r.getDistanceKm().doubleValue()).max().orElse(0);
        List<String> names = done.stream().map(RunRecord::getCourse).filter(Objects::nonNull).map(Course::getName)
                .distinct().toList();
        return new Profile(done.size(), totalKm / done.size(), (int) Math.round(totalSec / totalKm), maxKm, names);
    }

    // ---- Gemini에 보내는 글 ----

    private static String promptOf(Member member, Profile p, List<CourseService.Summary> courses) {
        StringBuilder sb = new StringBuilder();
        sb.append("""
                너는 러닝 앱 "런크크"의 코스 추천 도우미야.
                아래 러너 정보와 코스 목록을 보고, 이 러너에게 가장 잘 맞는 코스를 %d개 골라 줘. 잘 맞는 순서대로 적어 줘.
                - courseId는 반드시 코스 목록에 있는 번호만 쓰고, 같은 코스를 두 번 고르지 마.
                - reason은 러너에게 직접 말하듯 "~요"로 끝나는 해요체 한 문장으로, 띄어쓰기 포함 35자 이내로 짧게 써.
                - reason에는 러너의 실제 숫자(최근 평균 거리, 페이스, 주간 목표)나 코스 특징을 근거로 넣어 줘.
                - 러너의 숫자는 [러너 정보]에 적힌 값만 그대로 써. 코스 거리를 러너의 평균 거리라고 하지 마.
                - 최근 기록이 없으면 처음 시작하기 부담 없는 코스를 골라 줘.

                [러너 정보]
                """.formatted(Math.min(PICKS, courses.size())));
        sb.append("- 활동 지역: ").append(blankTo(member.getRegion(), "정하지 않음")).append('\n');
        sb.append("- 주간 목표: ")
                .append(member.getWeeklyGoalKm() == null ? "정하지 않음" : km(member.getWeeklyGoalKm().doubleValue()))
                .append('\n');
        if (p.count() == 0) {
            sb.append("- 최근 4주 기록: 없음\n");
        } else {
            sb.append("- 최근 4주 기록: %d번, 평균 %s, 평균 페이스 %s/km, 가장 길게 %s%n".formatted(p.count(),
                    km(p.avgKm()), pace(p.avgPaceSec()), km(p.maxKm())));
        }
        if (!p.courseNames().isEmpty()) {
            sb.append("- 최근 달린 코스: ").append(String.join(", ", p.courseNames())).append('\n');
        }
        sb.append("- 이번 달: ").append(LocalDate.now().getMonthValue()).append("월\n\n[코스 목록]\n");
        for (CourseService.Summary c : courses) {
            sb.append("- courseId ").append(c.courseId()).append(": ").append(c.name())
                    .append(" | ").append(c.distanceKm() == null ? "거리 모름" : km(c.distanceKm().doubleValue()))
                    .append(" | ").append(levelName(c.difficulty()))
                    .append(" | ").append(blankTo(c.region(), "지역 모름"))
                    .append(" | ").append(c.loop() ? "순환" : "왕복");
            if (!c.features().isEmpty()) {
                sb.append(" | 특징: ").append(c.features().stream().map(CourseService.Feature::name)
                        .collect(Collectors.joining(", ")));
            }
            if (c.reviewCount() > 0) {
                sb.append(" | 별점 ").append(c.avgRating()).append(" (후기 ").append(c.reviewCount()).append(')');
            }
            if (c.recommendedMonth() != null) {
                sb.append(" | 추천 달: ").append(c.recommendedMonth());
            }
            sb.append('\n');
        }
        return sb.toString();
    }

    /** Gemini 답 → 목록에 있는 코스만, 같은 코스는 한 번만, 3개까지. 모양이 이상하면 빈 목록 */
    private List<Pick> parse(String text, List<CourseService.Summary> courses) {
        Map<Long, CourseService.Summary> byId = new LinkedHashMap<>();
        courses.forEach(c -> byId.put(c.courseId(), c));
        List<Pick> picks = new ArrayList<>();
        try {
            for (JsonNode node : json.readTree(text).path("picks")) {
                CourseService.Summary c = byId.remove(node.path("courseId").asLong(-1));
                String reason = node.path("reason").asString("").trim();
                if (c != null && !reason.isEmpty() && picks.size() < PICKS) {
                    picks.add(new Pick(c, reason.length() > 80 ? reason.substring(0, 80) : reason));
                }
            }
        } catch (RuntimeException e) {
            picks.clear();
        }
        if (picks.isEmpty()) {
            log.warn("Gemini 답을 쓸 수 없어요: {}", text.length() > 300 ? text.substring(0, 300) : text);
        }
        return picks;
    }

    // ---- 기본 추천 (Gemini 없이) ----

    /**
     * 점수가 낮을수록 먼저: 목표 거리(최근 평균의 1.2배, 기록이 없으면 3km)와의 차이
     * + (기록이 없으면 쉬운 난이도 먼저) + (지역이 같으면 -1) + (별점이 높을수록 조금 앞으로)
     * 회원 레벨은 앱에서 고르는 곳이 없어 거의 모두 초급이라 쓰지 않는다
     */
    private static List<Pick> basicPicks(Member member, Profile p, List<CourseService.Summary> courses) {
        double target = p.count() == 0 ? 3.0 : p.avgKm() * 1.2;
        Comparator<CourseService.Summary> byScore = Comparator.comparingDouble(c -> {
            double km = c.distanceKm() == null ? target : c.distanceKm().doubleValue();
            double score = Math.abs(km - target);
            if (p.count() == 0 && c.difficulty() != null) {
                score += c.difficulty().ordinal();
            }
            if (member.getRegion() != null && member.getRegion().equals(c.region())) {
                score -= 1;
            }
            return score - c.avgRating() * 0.2;
        });
        return courses.stream().sorted(byScore).limit(PICKS).map(c -> new Pick(c, basicReason(p, c))).toList();
    }

    private static String basicReason(Profile p, CourseService.Summary c) {
        BigDecimal d = c.distanceKm();
        String level = levelName(c.difficulty());
        if (p.count() == 0 || d == null) {
            return "처음 시작하기 부담 없는 " + (d == null ? "" : km(d.doubleValue()) + " ") + level + " 코스예요";
        }
        // 코스 거리를 넣어서, 세 코스의 이유가 같은 문장이 되지 않게 해요
        if (d.doubleValue() > p.avgKm()) {
            return "최근 평균 " + km(p.avgKm()) + "보다 조금 긴 " + km(d.doubleValue()) + " 코스예요";
        }
        return "최근 평균 " + km(p.avgKm()) + "보다 짧은 " + km(d.doubleValue()) + " 코스라 편해요";
    }

    // ---- 글자 만들기 ----

    private static String km(double v) {
        return "%.1fkm".formatted(v);
    }

    private static String pace(int sec) {
        return "%d분 %02d초".formatted(sec / 60, sec % 60);
    }

    private static String levelName(Member.Level level) {
        if (level == null) {
            return "난이도 모름";
        }
        return switch (level) {
            case BEGINNER -> "초급";
            case INTERMEDIATE -> "중급";
            case ADVANCED -> "상급";
        };
    }

    private static String blankTo(String s, String other) {
        return s == null || s.isBlank() ? other : s;
    }
}
