package com.example.runkk.course;

import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.patch;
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

/** 이 코스를 달린 친구 (GET /api/courses/{id}/friend-runs): 내 친구의 기록만, 친구마다 한 줄로 보인다 */
@SpringBootTest(properties = {
        "spring.datasource.url=jdbc:h2:mem:coursefriendtest;MODE=MySQL;DATABASE_TO_LOWER=TRUE;CASE_INSENSITIVE_IDENTIFIERS=TRUE",
        "spring.datasource.driver-class-name=org.h2.Driver",
        "spring.datasource.username=sa",
        "spring.datasource.password=",
        "spring.jpa.show-sql=false" })
@AutoConfigureMockMvc
class CourseFriendTest {

    private static final Pattern TOKEN = Pattern.compile("\"accessToken\":\"([^\"]+)\"");
    private static final Pattern MEMBER_ID = Pattern.compile("\"memberId\":(\\d+)");
    private static final Pattern FRIENDSHIP_ID = Pattern.compile("\"friendshipId\":(\\d+)");
    private static final Pattern COURSE_ID = Pattern.compile("\"courseId\":(\\d+)");

    @Autowired
    MockMvc mvc;

    private String signup(String name) throws Exception {
        String res = mvc.perform(post("/api/auth/signup").contentType(MediaType.APPLICATION_JSON).content("""
                {"email":"%s@runkk.app","password":"course1234","nickname":"%s","agreedTerms":["SERVICE","PRIVACY","LOCATION","AGE14"]}
                """.formatted(name, name))).andReturn().getResponse().getContentAsString();
        Matcher m = TOKEN.matcher(res);
        m.find();
        return "Bearer " + m.group(1);
    }

    private long idOf(String token) throws Exception {
        Matcher m = MEMBER_ID.matcher(mvc.perform(get("/api/members/me").header("Authorization", token)).andReturn()
                .getResponse().getContentAsString());
        m.find();
        return Long.parseLong(m.group(1));
    }

    private void makeFriends(String a, String b) throws Exception {
        mvc.perform(post("/api/friends/requests").header("Authorization", a).contentType(MediaType.APPLICATION_JSON)
                .content("{\"memberId\":" + idOf(b) + "}")).andExpect(status().is2xxSuccessful());
        Matcher m = FRIENDSHIP_ID.matcher(mvc.perform(get("/api/friends/requests/received").header("Authorization", b))
                .andReturn().getResponse().getContentAsString());
        m.find();
        mvc.perform(patch("/api/friends/requests/" + m.group(1) + "/accept").header("Authorization", b))
                .andExpect(status().is2xxSuccessful());
    }

    private void run(String token, long courseId, int durationSec, double rate, String startedAt) throws Exception {
        mvc.perform(post("/api/runs").header("Authorization", token).contentType(MediaType.APPLICATION_JSON)
                .content("""
                        {"distanceKm":3.0,"durationSec":%d,"startedAt":"%s","runType":"COURSE","goalType":"DISTANCE","goalValue":3.0,"courseId":%d,"completionRate":%s}
                        """.formatted(durationSec, startedAt, courseId, rate)))
                .andExpect(status().is2xxSuccessful());
    }

    @Test
    @DisplayName("친구가 이 코스로 달린 기록만 친구마다 한 줄로 보인다 (횟수, 최근 날짜, 완주 중 가장 빠른 시간)")
    void friendRunsOnCourse() throws Exception {
        String me = signup("cfa");
        String friend = signup("cfb");
        String stranger = signup("cfc");
        makeFriends(me, friend);

        Matcher m = COURSE_ID.matcher(mvc.perform(get("/api/courses")).andReturn().getResponse().getContentAsString());
        m.find();
        long courseId = Long.parseLong(m.group(1));

        // 아직 아무도 안 달렸다
        mvc.perform(get("/api/courses/" + courseId + "/friend-runs").header("Authorization", me))
                .andExpect(status().isOk()).andExpect(jsonPath("$.length()").value(0));

        run(friend, courseId, 1500, 100.0, "2026-12-01T07:00:00"); // 완주 25분
        run(friend, courseId, 1380, 100.0, "2026-12-03T07:00:00"); // 완주 23분 (가장 빠름)
        run(friend, courseId, 600, 40.0, "2026-12-05T07:00:00"); // 중간에 그만둠 (가장 최근)
        run(stranger, courseId, 1200, 100.0, "2026-12-04T07:00:00"); // 친구가 아닌 사람
        run(me, courseId, 1300, 100.0, "2026-12-04T08:00:00"); // 내 기록은 목록에 없다

        mvc.perform(get("/api/courses/" + courseId + "/friend-runs").header("Authorization", me))
                .andExpect(jsonPath("$.length()").value(1))
                .andExpect(jsonPath("$[0].nickname").value("cfb"))
                .andExpect(jsonPath("$[0].runCount").value(3))
                .andExpect(jsonPath("$[0].lastRunAt").value("2026-12-05T07:00:00"))
                .andExpect(jsonPath("$[0].bestDurationSec").value(1380));

        // 로그인하지 않으면 볼 수 없고, 없는 코스는 404
        mvc.perform(get("/api/courses/" + courseId + "/friend-runs")).andExpect(status().isUnauthorized());
        mvc.perform(get("/api/courses/999999/friend-runs").header("Authorization", me))
                .andExpect(status().isNotFound());
    }
}
