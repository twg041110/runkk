package com.example.runkk.post;

import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import java.time.LocalDateTime;
import java.util.regex.Matcher;
import java.util.regex.Pattern;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.http.MediaType;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.transaction.support.TransactionTemplate;

import jakarta.persistence.EntityManager;

/**
 * 글 목록의 기간 조건 (GET /api/posts?sort=popular&period=today|week)
 * HOT 게시글의 "오늘 · 이번 주 · 전체"에 쓴다. 글 3개의 작성 시각을 오늘 · 이번 주 월요일보다 전 · 아주 옛날로 바꿔 두고 확인한다.
 */
@SpringBootTest(properties = {
        "spring.datasource.url=jdbc:h2:mem:periodtest;MODE=MySQL;DATABASE_TO_LOWER=TRUE;CASE_INSENSITIVE_IDENTIFIERS=TRUE",
        "spring.datasource.driver-class-name=org.h2.Driver",
        "spring.datasource.username=sa",
        "spring.datasource.password=",
        "spring.jpa.show-sql=false" })
@AutoConfigureMockMvc
class PostPeriodTest {

    private static final Pattern TOKEN = Pattern.compile("\"accessToken\":\"([^\"]+)\"");
    private static final Pattern POST_ID = Pattern.compile("\"postId\":(\\d+)");

    @Autowired
    MockMvc mvc;

    @Autowired
    EntityManager em;

    @Autowired
    TransactionTemplate tx;

    private String token;

    @BeforeEach
    void signup() throws Exception {
        if (token != null) {
            return;
        }
        String res = mvc.perform(post("/api/auth/signup").contentType(MediaType.APPLICATION_JSON).content("""
                {"email":"period@runkk.app","password":"period123","nickname":"period","agreedTerms":["SERVICE","PRIVACY","LOCATION","AGE14"]}
                """)).andReturn().getResponse().getContentAsString();
        Matcher m = TOKEN.matcher(res);
        m.find();
        token = m.group(1);
    }

    /** 글을 쓰고, 작성 시각을 createdAt으로 바꾼다 */
    private void write(String title, LocalDateTime createdAt) throws Exception {
        String res = mvc.perform(post("/api/posts").header("Authorization", "Bearer " + token)
                .contentType(MediaType.APPLICATION_JSON)
                .content("{\"boardType\":\"FREE\",\"title\":\"%s\",\"content\":\"내용\"}".formatted(title)))
                .andExpect(status().isCreated()).andReturn().getResponse().getContentAsString();
        Matcher m = POST_ID.matcher(res);
        m.find();
        long id = Long.parseLong(m.group(1));
        tx.executeWithoutResult(s -> em.createQuery("update Post p set p.createdAt = :t where p.postId = :id")
                .setParameter("t", createdAt).setParameter("id", id).executeUpdate());
    }

    @Test
    @DisplayName("period=today는 오늘 글만, week는 이번 주(월요일부터) 글만, 없으면 전체")
    void filtersByPeriod() throws Exception {
        LocalDateTime now = LocalDateTime.now();
        write("기간-오늘", now.minusMinutes(1));
        write("기간-옛날", now.minusYears(1));
        // 이번 주 월요일보다 하루 전 = 지난주 일요일 (오늘이 언제든 이번 주에는 안 들어감)
        LocalDateTime lastWeek = now.toLocalDate()
                .with(java.time.temporal.TemporalAdjusters.previousOrSame(java.time.DayOfWeek.MONDAY))
                .minusDays(1).atTime(12, 0);
        write("기간-지난주", lastWeek);

        mvc.perform(get("/api/posts").param("keyword", "기간-").param("sort", "popular").param("period", "today"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.content.length()").value(1))
                .andExpect(jsonPath("$.content[0].title").value("기간-오늘"));
        mvc.perform(get("/api/posts").param("keyword", "기간-").param("sort", "popular").param("period", "week"))
                .andExpect(jsonPath("$.content.length()").value(1))
                .andExpect(jsonPath("$.content[0].title").value("기간-오늘"));
        mvc.perform(get("/api/posts").param("keyword", "기간-").param("sort", "popular"))
                .andExpect(jsonPath("$.content.length()").value(3));
        mvc.perform(get("/api/posts").param("keyword", "기간-").param("period", "all"))
                .andExpect(jsonPath("$.content.length()").value(3));
    }
}
