package com.example.runkk.course;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.Mockito.clearInvocations;
import static org.mockito.Mockito.times;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import java.time.LocalDateTime;
import java.time.format.DateTimeFormatter;
import java.util.List;
import java.util.Optional;
import java.util.regex.Matcher;
import java.util.regex.Pattern;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.mockito.ArgumentCaptor;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.http.MediaType;
import org.springframework.test.context.bean.override.mockito.MockitoBean;
import org.springframework.test.web.servlet.MockMvc;

/**
 * AI 코스 추천 (GET /api/courses/ai-picks)
 * 진짜 Gemini 대신 가짜(GeminiClient 흉내)를 넣어서, 답이 어떻든 앱에는 항상 코스 3개 + 이유가 가는지 본다.
 */
@SpringBootTest(properties = {
        "spring.datasource.url=jdbc:h2:mem:courseaitest;MODE=MySQL;DATABASE_TO_LOWER=TRUE;CASE_INSENSITIVE_IDENTIFIERS=TRUE",
        "spring.datasource.driver-class-name=org.h2.Driver",
        "spring.datasource.username=sa",
        "spring.datasource.password=",
        "spring.jpa.show-sql=false",
        "runkk.ai.daily-limit=3" })
@AutoConfigureMockMvc
class CourseAiTest {

    private static final Pattern TOKEN = Pattern.compile("\"accessToken\":\"([^\"]+)\"");
    private static final Pattern COURSE_ID = Pattern.compile("\"courseId\":(\\d+)");

    @Autowired
    MockMvc mvc;

    @MockitoBean
    GeminiClient gemini;

    /** 테스트마다 쓰는 코스 4개 (1km · 3km · 5km · 10km) */
    long km1;
    long km3;
    long km5;
    long km10;

    private static int seq = 0;

    private String signup(String name) throws Exception {
        String res = mvc.perform(post("/api/auth/signup").contentType(MediaType.APPLICATION_JSON).content("""
                {"email":"%s@runkk.app","password":"course123","nickname":"%s","agreedTerms":["SERVICE","PRIVACY","LOCATION","AGE14"]}
                """.formatted(name, name))).andReturn().getResponse().getContentAsString();
        Matcher m = TOKEN.matcher(res);
        m.find();
        return "Bearer " + m.group(1);
    }

    private long course(String token, String name, double km, String level) throws Exception {
        String res = mvc.perform(post("/api/courses").header("Authorization", token)
                .contentType(MediaType.APPLICATION_JSON).content("""
                        {"name":"%s","startPlace":"학교 정문","distanceKm":%s,"difficulty":"%s"}
                        """.formatted(name, km, level)))
                .andExpect(status().isCreated()).andReturn().getResponse().getContentAsString();
        Matcher m = COURSE_ID.matcher(res);
        m.find();
        return Long.parseLong(m.group(1));
    }

    private void run(String token, double km, int minutesAgo) throws Exception {
        String at = LocalDateTime.now().minusMinutes(minutesAgo).format(DateTimeFormatter.ISO_LOCAL_DATE_TIME);
        mvc.perform(post("/api/runs").header("Authorization", token).contentType(MediaType.APPLICATION_JSON)
                .content("""
                        {"runType":"FREE","distanceKm":%s,"durationSec":%d,"startedAt":"%s"}
                        """.formatted(km, (int) (km * 400), at.substring(0, 19))))
                .andExpect(status().isCreated());
    }

    @BeforeEach
    void setUp() throws Exception {
        seq++;
        String maker = signup("aimaker" + seq);
        km1 = course(maker, "AI 테스트 1km " + seq, 1.0, "BEGINNER");
        km3 = course(maker, "AI 테스트 3km " + seq, 3.0, "BEGINNER");
        km5 = course(maker, "AI 테스트 5km " + seq, 5.0, "INTERMEDIATE");
        km10 = course(maker, "AI 테스트 10km " + seq, 10.0, "ADVANCED");
    }

    @Test
    @DisplayName("로그인하지 않으면 401")
    void needsLogin() throws Exception {
        mvc.perform(get("/api/courses/ai-picks")).andExpect(status().isUnauthorized());
    }

    @Test
    @DisplayName("Gemini가 고른 코스 3개를 그 순서대로, 이유와 함께 준다")
    void aiPicks() throws Exception {
        String me = signup("aipick" + seq);
        when(gemini.generate(anyString(), any())).thenReturn(Optional.of("""
                {"picks":[{"courseId":%d,"reason":"평균보다 조금 긴 5km예요"},
                          {"courseId":%d,"reason":"편하게 달리기 좋아요"},
                          {"courseId":%d,"reason":"짧게 몸풀기 좋아요"}]}
                """.formatted(km5, km3, km1)));

        mvc.perform(get("/api/courses/ai-picks").header("Authorization", me))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.source").value("AI"))
                .andExpect(jsonPath("$.picks.length()").value(3))
                .andExpect(jsonPath("$.picks[0].course.courseId").value(km5))
                .andExpect(jsonPath("$.picks[0].course.name").value("AI 테스트 5km " + seq))
                .andExpect(jsonPath("$.picks[0].reason").value("평균보다 조금 긴 5km예요"))
                .andExpect(jsonPath("$.picks[1].course.courseId").value(km3))
                .andExpect(jsonPath("$.picks[2].course.courseId").value(km1));
    }

    @Test
    @DisplayName("없는 코스 번호 · 같은 코스 두 번은 버리고, 모자라면 기본 추천으로 3개를 채운다")
    void dropsWrongIds() throws Exception {
        String me = signup("aiwrong" + seq);
        when(gemini.generate(anyString(), any())).thenReturn(Optional.of("""
                {"picks":[{"courseId":999999,"reason":"없는 코스"},
                          {"courseId":%d,"reason":"딱 맞는 거리예요"},
                          {"courseId":%d,"reason":"또 같은 코스"}]}
                """.formatted(km3, km3)));

        String body = mvc.perform(get("/api/courses/ai-picks").header("Authorization", me))
                .andExpect(jsonPath("$.source").value("AI"))
                .andExpect(jsonPath("$.picks.length()").value(3))
                .andExpect(jsonPath("$.picks[0].course.courseId").value(km3))
                .andExpect(jsonPath("$.picks[0].reason").value("딱 맞는 거리예요"))
                .andReturn().getResponse().getContentAsString();
        assertThat(body).doesNotContain("999999").doesNotContain("또 같은 코스");
        // 채운 2개도 이유가 비어 있지 않다
        mvc.perform(get("/api/courses/ai-picks").header("Authorization", me))
                .andExpect(jsonPath("$.picks[1].reason").isNotEmpty())
                .andExpect(jsonPath("$.picks[2].reason").isNotEmpty());
    }

    @Test
    @DisplayName("Gemini가 실패하거나 이상한 글자를 주면 기본 추천(BASIC) 3개")
    void basicWhenAiFails() throws Exception {
        String me = signup("aifail" + seq);
        when(gemini.generate(anyString(), any())).thenReturn(Optional.empty());
        mvc.perform(get("/api/courses/ai-picks").header("Authorization", me))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.source").value("BASIC"))
                .andExpect(jsonPath("$.picks.length()").value(3))
                .andExpect(jsonPath("$.picks[0].reason").isNotEmpty());

        String other = signup("aibroken" + seq);
        when(gemini.generate(anyString(), any())).thenReturn(Optional.of("추천은 5km 코스입니다"));
        mvc.perform(get("/api/courses/ai-picks").header("Authorization", other))
                .andExpect(jsonPath("$.source").value("BASIC"))
                .andExpect(jsonPath("$.picks.length()").value(3));
    }

    @Test
    @DisplayName("기본 추천은 최근 평균 거리보다 조금 긴 코스를 먼저 고른다")
    void basicPicksNearAverage() throws Exception {
        String me = signup("aibasic" + seq);
        run(me, 4.0, 60);
        run(me, 4.4, 120);
        when(gemini.generate(anyString(), any())).thenReturn(Optional.empty());
        // 평균 4.2km → 조금 긴 5km가 1등
        mvc.perform(get("/api/courses/ai-picks").header("Authorization", me))
                .andExpect(jsonPath("$.source").value("BASIC"))
                .andExpect(jsonPath("$.picks[0].course.distanceKm").value(5.0));
    }

    @Test
    @DisplayName("기본 추천 이유에는 그 코스 거리를 넣어서, 거리가 다른 코스끼리 같은 문장이 되지 않는다")
    void basicReasonsDifferPerCourse() throws Exception {
        String me = signup("aireason" + seq);
        run(me, 4.0, 60);
        run(me, 4.4, 120);
        when(gemini.generate(anyString(), any())).thenReturn(Optional.empty());
        String body = mvc.perform(get("/api/courses/ai-picks").header("Authorization", me))
                .andReturn().getResponse().getContentAsString();
        List<String> reasons = com.jayway.jsonpath.JsonPath.read(body, "$.picks[*].reason");
        List<Number> kms = com.jayway.jsonpath.JsonPath.read(body, "$.picks[*].course.distanceKm");
        // 거리가 다른 코스는 이유도 달라요 (테스트 코스에는 거리가 같은 코스가 있어서, 문장 수 = 거리 종류 수)
        assertThat(reasons).hasSize(3);
        assertThat(new java.util.HashSet<>(reasons)).hasSameSizeAs(new java.util.HashSet<>(kms.stream().map(Number::doubleValue).toList()));
        for (int i = 0; i < 3; i++) {
            assertThat(reasons.get(i)).contains("%.1fkm".formatted(kms.get(i).doubleValue()));
        }
    }

    @Test
    @DisplayName("같은 날 기록이 그대로면 Gemini를 다시 부르지 않고, 새 기록이 생기면 다시 부른다")
    void cachesUntilNewRun() throws Exception {
        String me = signup("aicache" + seq);
        when(gemini.generate(anyString(), any())).thenReturn(Optional.of("""
                {"picks":[{"courseId":%d,"reason":"a"},{"courseId":%d,"reason":"b"},{"courseId":%d,"reason":"c"}]}
                """.formatted(km1, km3, km5)));
        clearInvocations(gemini);

        mvc.perform(get("/api/courses/ai-picks").header("Authorization", me)).andExpect(status().isOk());
        mvc.perform(get("/api/courses/ai-picks").header("Authorization", me)).andExpect(status().isOk());
        verify(gemini, times(1)).generate(anyString(), any());

        run(me, 3.0, 10);
        mvc.perform(get("/api/courses/ai-picks").header("Authorization", me)).andExpect(status().isOk());
        verify(gemini, times(2)).generate(anyString(), any());
    }

    @Test
    @DisplayName("Gemini를 부르는 건 한 사람당 하루 정해진 횟수까지 (넘으면 기본 추천)")
    void dailyLimit() throws Exception {
        String me = signup("ailimit" + seq);
        // 실패하면 저장하지 않아서 부를 때마다 다시 시도한다 → 하루 3번(테스트 설정)에서 멈춰야 한다
        when(gemini.generate(anyString(), any())).thenReturn(Optional.empty());
        clearInvocations(gemini);
        for (int i = 0; i < 5; i++) {
            mvc.perform(get("/api/courses/ai-picks").header("Authorization", me))
                    .andExpect(jsonPath("$.source").value("BASIC"))
                    .andExpect(jsonPath("$.picks.length()").value(3));
        }
        verify(gemini, times(3)).generate(anyString(), any());
    }

    @Test
    @DisplayName("Gemini에 보내는 글에는 기록 숫자와 코스 목록만 있고 닉네임 · 이메일은 없다")
    void promptHasNoPersonalInfo() throws Exception {
        String me = signup("aiprivacy" + seq);
        run(me, 5.0, 30);
        when(gemini.generate(anyString(), any())).thenReturn(Optional.empty());
        clearInvocations(gemini);
        mvc.perform(get("/api/courses/ai-picks").header("Authorization", me)).andExpect(status().isOk());

        ArgumentCaptor<String> prompt = ArgumentCaptor.forClass(String.class);
        verify(gemini).generate(prompt.capture(), any());
        assertThat(prompt.getValue())
                .contains("courseId " + km5, "AI 테스트 5km " + seq, "평균 5.0km")
                .doesNotContain("aiprivacy");
    }
}
