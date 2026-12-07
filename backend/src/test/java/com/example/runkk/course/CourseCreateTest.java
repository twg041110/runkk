package com.example.runkk.course;

import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.delete;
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

/**
 * 회원이 코스를 등록하고 지우기 (POST /api/courses, DELETE /api/courses/{id})
 * 등록한 사람만 지울 수 있고, 지울 때 후기 · 저장은 같이 지워지고 러닝 기록은 남는다.
 */
@SpringBootTest(properties = {
        "spring.datasource.url=jdbc:h2:mem:coursecreatetest;MODE=MySQL;DATABASE_TO_LOWER=TRUE;CASE_INSENSITIVE_IDENTIFIERS=TRUE",
        "spring.datasource.driver-class-name=org.h2.Driver",
        "spring.datasource.username=sa",
        "spring.datasource.password=",
        "spring.jpa.show-sql=false" })
@AutoConfigureMockMvc
class CourseCreateTest {

    private static final Pattern TOKEN = Pattern.compile("\"accessToken\":\"([^\"]+)\"");
    private static final Pattern COURSE_ID = Pattern.compile("\"courseId\":(\\d+)");

    @Autowired
    MockMvc mvc;

    private String signup(String name) throws Exception {
        String res = mvc.perform(post("/api/auth/signup").contentType(MediaType.APPLICATION_JSON).content("""
                {"email":"%s@runkk.app","password":"course123","nickname":"%s","agreedTerms":["SERVICE","PRIVACY","LOCATION","AGE14"]}
                """.formatted(name, name))).andReturn().getResponse().getContentAsString();
        Matcher m = TOKEN.matcher(res);
        m.find();
        return "Bearer " + m.group(1);
    }

    private long create(String token, String name) throws Exception {
        String res = mvc.perform(post("/api/courses").header("Authorization", token)
                .contentType(MediaType.APPLICATION_JSON).content("""
                        {"name":"%s","startPlace":"학교 정문","distanceKm":3.5,"difficulty":"BEGINNER","loop":true,
                         "beginnerTip":"저녁에 가로등이 켜져요","features":[{"type":"SURFACE","name":"평지"}]}
                        """.formatted(name)))
                .andExpect(status().isCreated()).andReturn().getResponse().getContentAsString();
        Matcher m = COURSE_ID.matcher(res);
        m.find();
        return Long.parseLong(m.group(1));
    }

    @Test
    @DisplayName("코스를 등록하면 목록 · 상세에 보이고, 등록한 사람에게만 mine이 true다")
    void createAndSeeMine() throws Exception {
        String me = signup("coursea");
        String other = signup("courseb");
        long id = create(me, "학교 한 바퀴");

        mvc.perform(get("/api/courses/" + id).header("Authorization", me))
                .andExpect(jsonPath("$.name").value("학교 한 바퀴"))
                .andExpect(jsonPath("$.startPlace").value("학교 정문"))
                .andExpect(jsonPath("$.distanceKm").value(3.5))
                .andExpect(jsonPath("$.loop").value(true))
                .andExpect(jsonPath("$.features[0].name").value("평지"))
                .andExpect(jsonPath("$.mine").value(true));
        mvc.perform(get("/api/courses/" + id).header("Authorization", other))
                .andExpect(jsonPath("$.mine").value(false));
        // 로그인 안 해도 볼 수 있고 mine은 false
        mvc.perform(get("/api/courses?keyword=학교 한 바퀴"))
                .andExpect(jsonPath("$.content[0].courseId").value(id))
                .andExpect(jsonPath("$.content[0].mine").value(false));
    }

    @Test
    @DisplayName("내가 뛴 길(route)을 같이 보내면 지도 경로와 출발 좌표로 저장되고, 이상한 좌표는 거절한다")
    void createWithRoute() throws Exception {
        String me = signup("coursef");
        String res = mvc.perform(post("/api/courses").header("Authorization", me)
                .contentType(MediaType.APPLICATION_JSON).content("""
                        {"name":"내가 뛴 길","startPlace":"잠실동","distanceKm":2.1,"difficulty":"BEGINNER","region":"서울특별시 송파구 잠실동",
                         "route":[[37.5101,127.1001],[37.5112,127.1013],[37.5120,127.1002]]}
                        """))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.routeData").value("[[37.5101,127.1001],[37.5112,127.1013],[37.512,127.1002]]"))
                .andExpect(jsonPath("$.startLat").value(37.5101))
                .andExpect(jsonPath("$.startLng").value(127.1001))
                .andExpect(jsonPath("$.region").value("서울특별시 송파구 잠실동"))
                .andReturn().getResponse().getContentAsString();
        Matcher m = COURSE_ID.matcher(res);
        m.find();

        mvc.perform(post("/api/courses").header("Authorization", me).contentType(MediaType.APPLICATION_JSON)
                .content("{\"name\":\"이상한 길\",\"startPlace\":\"어딘가\",\"distanceKm\":3,\"difficulty\":\"BEGINNER\",\"route\":[[137.5,127.1],[37.5,127.1]]}"))
                .andExpect(status().isBadRequest());
        mvc.perform(post("/api/courses").header("Authorization", me).contentType(MediaType.APPLICATION_JSON)
                .content("{\"name\":\"점 하나\",\"startPlace\":\"어딘가\",\"distanceKm\":3,\"difficulty\":\"BEGINNER\",\"route\":[[37.5,127.1]]}"))
                .andExpect(status().isBadRequest());
    }

    @Test
    @DisplayName("로그인 안 하면 등록할 수 없고, 빈 이름 · 너무 긴 거리 · 같은 이름은 거절한다")
    void rejectBadInput() throws Exception {
        mvc.perform(post("/api/courses").contentType(MediaType.APPLICATION_JSON)
                .content("{\"name\":\"몰래 코스\",\"startPlace\":\"어딘가\",\"distanceKm\":3,\"difficulty\":\"BEGINNER\"}"))
                .andExpect(status().isUnauthorized());

        String me = signup("coursec");
        mvc.perform(post("/api/courses").header("Authorization", me).contentType(MediaType.APPLICATION_JSON)
                .content("{\"name\":\" \",\"startPlace\":\"어딘가\",\"distanceKm\":3,\"difficulty\":\"BEGINNER\"}"))
                .andExpect(status().isBadRequest());
        mvc.perform(post("/api/courses").header("Authorization", me).contentType(MediaType.APPLICATION_JSON)
                .content("{\"name\":\"먼 코스\",\"startPlace\":\"어딘가\",\"distanceKm\":150,\"difficulty\":\"BEGINNER\"}"))
                .andExpect(status().isBadRequest());

        create(me, "같은 이름 코스");
        mvc.perform(post("/api/courses").header("Authorization", me).contentType(MediaType.APPLICATION_JSON)
                .content("{\"name\":\"같은 이름 코스\",\"startPlace\":\"어딘가\",\"distanceKm\":3,\"difficulty\":\"BEGINNER\"}"))
                .andExpect(status().isConflict())
                .andExpect(jsonPath("$.message").value("같은 이름의 코스가 이미 있어요."));
    }

    @Test
    @DisplayName("등록한 사람만 지울 수 있다. 후기 · 저장 · 러닝 기록이 달려 있어도 지워지고, 러닝 기록은 남는다")
    void onlyCreatorDeletes() throws Exception {
        String me = signup("coursed");
        String other = signup("coursee");
        long id = create(me, "지울 코스");

        // 다른 사람이 저장 · 후기 · 러닝 기록을 남긴다
        mvc.perform(post("/api/courses/" + id + "/save").header("Authorization", other))
                .andExpect(status().is2xxSuccessful());
        mvc.perform(post("/api/courses/" + id + "/reviews").header("Authorization", other)
                .contentType(MediaType.APPLICATION_JSON).content("{\"rating\":5}"))
                .andExpect(status().isCreated());
        mvc.perform(post("/api/runs").header("Authorization", other).contentType(MediaType.APPLICATION_JSON)
                .content("""
                        {"distanceKm":3.5,"durationSec":1500,"startedAt":"2026-12-01T07:00:00","runType":"COURSE","courseId":%d}
                        """.formatted(id)))
                .andExpect(status().is2xxSuccessful());

        // 남의 코스, 운영자 코스(courses.json)는 못 지운다
        mvc.perform(delete("/api/courses/" + id).header("Authorization", other))
                .andExpect(status().isForbidden())
                .andExpect(jsonPath("$.message").value("내가 등록한 코스만 지울 수 있어요."));
        Matcher first = COURSE_ID
                .matcher(mvc.perform(get("/api/courses")).andReturn().getResponse().getContentAsString());
        first.find();
        mvc.perform(delete("/api/courses/" + first.group(1)).header("Authorization", me))
                .andExpect(status().isForbidden());

        mvc.perform(delete("/api/courses/" + id).header("Authorization", me))
                .andExpect(status().is2xxSuccessful());
        mvc.perform(get("/api/courses/" + id)).andExpect(status().isNotFound());
        // 러닝 기록은 그대로 남는다
        mvc.perform(get("/api/runs").header("Authorization", other))
                .andExpect(jsonPath("$.content.length()").value(1));
    }
}
