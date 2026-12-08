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
 * 코스 후기 (POST /api/courses/{id}/reviews)
 * - 좋았던 점(goodPoints)을 골라서 같이 저장하고, 목록에서 그대로 돌려준다
 * - 한 사람은 한 코스에 후기를 한 번만 쓸 수 있다 (지우면 다시 쓸 수 있다)
 * - 코스 상세의 reviewed: 내가 이 코스에 후기를 썼는지
 */
@SpringBootTest(properties = {
        "spring.datasource.url=jdbc:h2:mem:reviewtest;MODE=MySQL;DATABASE_TO_LOWER=TRUE;CASE_INSENSITIVE_IDENTIFIERS=TRUE",
        "spring.datasource.driver-class-name=org.h2.Driver",
        "spring.datasource.username=sa",
        "spring.datasource.password=",
        "spring.jpa.show-sql=false" })
@AutoConfigureMockMvc
class CourseReviewTest {

    private static final Pattern TOKEN = Pattern.compile("\"accessToken\":\"([^\"]+)\"");
    private static final Pattern COURSE_ID = Pattern.compile("\"courseId\":(\\d+)");
    private static final Pattern REVIEW_ID = Pattern.compile("\"reviewId\":(\\d+)");

    @Autowired
    MockMvc mvc;

    private String signup(String name) throws Exception {
        String res = mvc.perform(post("/api/auth/signup").contentType(MediaType.APPLICATION_JSON).content("""
                {"email":"%s@runkk.app","password":"review123","nickname":"%s","agreedTerms":["SERVICE","PRIVACY","LOCATION","AGE14"]}
                """.formatted(name, name))).andReturn().getResponse().getContentAsString();
        Matcher m = TOKEN.matcher(res);
        m.find();
        return "Bearer " + m.group(1);
    }

    /** courses.json으로 들어간 첫 코스 번호 */
    private long firstCourseId() throws Exception {
        String res = mvc.perform(get("/api/courses")).andReturn().getResponse().getContentAsString();
        Matcher m = COURSE_ID.matcher(res);
        m.find();
        return Long.parseLong(m.group(1));
    }

    @Test
    @DisplayName("좋았던 점을 골라 후기를 쓰면 저장되고, 같은 코스에 두 번째 후기는 막힌다. 지우면 다시 쓸 수 있다")
    void reviewOncePerCourseWithGoodPoints() throws Exception {
        String me = signup("reviewa");
        long courseId = firstCourseId();

        mvc.perform(get("/api/courses/" + courseId).header("Authorization", me))
                .andExpect(jsonPath("$.reviewed").value(false));

        String res = mvc.perform(post("/api/courses/" + courseId + "/reviews").header("Authorization", me)
                .contentType(MediaType.APPLICATION_JSON)
                .content("{\"rating\":5,\"content\":\"가로등이 많아서 좋아요\",\"goodPoints\":[\"LIGHTS\",\"SCENERY\"]}"))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.goodPoints.length()").value(2))
                .andExpect(jsonPath("$.goodPoints[0]").value("LIGHTS"))
                .andExpect(jsonPath("$.goodPoints[1]").value("SCENERY"))
                .andReturn().getResponse().getContentAsString();
        Matcher m = REVIEW_ID.matcher(res);
        m.find();
        long reviewId = Long.parseLong(m.group(1));

        mvc.perform(get("/api/courses/" + courseId).header("Authorization", me))
                .andExpect(jsonPath("$.reviewed").value(true));
        mvc.perform(get("/api/courses/" + courseId + "/reviews"))
                .andExpect(jsonPath("$.content[0].goodPoints[1]").value("SCENERY"));

        // 같은 코스에 두 번째 후기
        mvc.perform(post("/api/courses/" + courseId + "/reviews").header("Authorization", me)
                .contentType(MediaType.APPLICATION_JSON).content("{\"rating\":3}"))
                .andExpect(status().isConflict())
                .andExpect(jsonPath("$.message").value("이미 이 코스에 후기를 남겼어요."));

        // 지우면 다시 쓸 수 있다
        mvc.perform(delete("/api/courses/reviews/" + reviewId).header("Authorization", me))
                .andExpect(status().is2xxSuccessful());
        mvc.perform(post("/api/courses/" + courseId + "/reviews").header("Authorization", me)
                .contentType(MediaType.APPLICATION_JSON).content("{\"rating\":4}"))
                .andExpect(status().isCreated());
    }

    @Test
    @DisplayName("별점만 남기면 좋았던 점은 빈 목록. 없는 좋았던 점은 거절. 로그인 안 하면 reviewed는 false")
    void ratingOnlyAndInvalidGoodPoint() throws Exception {
        String me = signup("reviewb");
        long courseId = firstCourseId();

        mvc.perform(post("/api/courses/" + courseId + "/reviews").header("Authorization", me)
                .contentType(MediaType.APPLICATION_JSON).content("{\"rating\":4,\"goodPoints\":[\"NOPE\"]}"))
                .andExpect(status().isBadRequest());

        mvc.perform(post("/api/courses/" + courseId + "/reviews").header("Authorization", me)
                .contentType(MediaType.APPLICATION_JSON).content("{\"rating\":4}"))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.goodPoints.length()").value(0));

        mvc.perform(get("/api/courses/" + courseId))
                .andExpect(jsonPath("$.reviewed").value(false));
    }
}
