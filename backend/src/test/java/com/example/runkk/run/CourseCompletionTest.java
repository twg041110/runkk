package com.example.runkk.run;

import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import java.util.regex.Matcher;
import java.util.regex.Pattern;

import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.http.MediaType;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.ResultActions;

/**
 * 코스 러닝의 달성률 (POST /api/runs)
 * 코스 러닝은 뛴 거리가 아니라 "코스를 따라 어디까지 왔는지"(앱이 계산한 completionRate)로 달성률을 저장한다.
 * 안쪽으로 짧게 뛰어도 코스 끝까지 왔으면 100% · 목표 달성. 코스 러닝이 아니면 completionRate는 무시한다.
 */
@SpringBootTest(properties = {
        "spring.datasource.url=jdbc:h2:mem:completiontest;MODE=MySQL;DATABASE_TO_LOWER=TRUE;CASE_INSENSITIVE_IDENTIFIERS=TRUE",
        "spring.datasource.driver-class-name=org.h2.Driver",
        "spring.datasource.username=sa",
        "spring.datasource.password=",
        "spring.jpa.show-sql=false" })
@AutoConfigureMockMvc
class CourseCompletionTest {

    private static final Pattern TOKEN = Pattern.compile("\"accessToken\":\"([^\"]+)\"");
    private static final Pattern COURSE_ID = Pattern.compile("\"courseId\":(\\d+)");

    @Autowired
    MockMvc mvc;

    private String token;
    private long courseId;

    private void setUp() throws Exception {
        if (token != null) {
            return;
        }
        // 테스트마다 새로 만들어져서(JUnit), 이메일 · 닉네임이 겹치지 않게 시각을 붙여요
        String name = "c" + (System.nanoTime() % 100_000_000);
        String res = mvc.perform(post("/api/auth/signup").contentType(MediaType.APPLICATION_JSON).content("""
                {"email":"%s@runkk.app","password":"complete123","nickname":"%s","agreedTerms":["SERVICE","PRIVACY","LOCATION","AGE14"]}
                """.formatted(name, name))).andReturn().getResponse().getContentAsString();
        Matcher m = TOKEN.matcher(res);
        m.find();
        token = "Bearer " + m.group(1);
        Matcher c = COURSE_ID.matcher(mvc.perform(get("/api/courses")).andReturn().getResponse().getContentAsString());
        c.find();
        courseId = Long.parseLong(c.group(1));
    }

    private ResultActions save(String body) throws Exception {
        setUp();
        return mvc.perform(post("/api/runs").header("Authorization", token).contentType(MediaType.APPLICATION_JSON)
                .content(body.replace("COURSE_ID", String.valueOf(courseId))));
    }

    @Test
    @DisplayName("코스 러닝: 안쪽으로 짧게 뛰어도(3.10km / 3.18km) 앱 진행률 100이면 100% · 목표 달성")
    void courseUsesAppProgress() throws Exception {
        save("""
                {"runType":"COURSE","goalType":"DISTANCE","goalValue":3.18,"distanceKm":3.10,"durationSec":1500,
                 "startedAt":"2026-12-04T07:00:00","courseId":COURSE_ID,"completionRate":100}
                """).andExpect(status().isCreated())
                .andExpect(jsonPath("$.record.completionRate").value(100.0))
                .andExpect(jsonPath("$.record.goalAchieved").value(true));
    }

    @Test
    @DisplayName("코스 러닝: 중간까지만 왔으면 앱 진행률 그대로 (62.5%, 미달성)")
    void coursePartialProgress() throws Exception {
        save("""
                {"runType":"COURSE","goalType":"DISTANCE","goalValue":3.18,"distanceKm":2.50,"durationSec":900,
                 "startedAt":"2026-12-04T08:00:00","courseId":COURSE_ID,"completionRate":62.5}
                """).andExpect(status().isCreated())
                .andExpect(jsonPath("$.record.completionRate").value(62.5))
                .andExpect(jsonPath("$.record.goalAchieved").value(false));
    }

    @Test
    @DisplayName("진행률을 안 보내면 예전처럼 거리로, 코스 러닝이 아니면 진행률은 무시, 100 넘는 값은 거절")
    void fallbackAndValidation() throws Exception {
        save("""
                {"runType":"COURSE","goalType":"DISTANCE","goalValue":3.18,"distanceKm":3.10,"durationSec":1500,
                 "startedAt":"2026-12-04T09:00:00","courseId":COURSE_ID}
                """).andExpect(jsonPath("$.record.completionRate").value(97.5))
                .andExpect(jsonPath("$.record.goalAchieved").value(false));
        save("""
                {"runType":"GOAL","goalType":"DISTANCE","goalValue":5,"distanceKm":1,"durationSec":600,
                 "startedAt":"2026-12-04T10:00:00","completionRate":100}
                """).andExpect(jsonPath("$.record.completionRate").value(20.0))
                .andExpect(jsonPath("$.record.goalAchieved").value(false));
        save("""
                {"runType":"COURSE","goalType":"DISTANCE","goalValue":3.18,"distanceKm":3.10,"durationSec":1500,
                 "startedAt":"2026-12-04T11:00:00","courseId":COURSE_ID,"completionRate":150}
                """).andExpect(status().isBadRequest());
    }
}
