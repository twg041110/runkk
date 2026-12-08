package com.example.runkk.post;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.delete;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.patch;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import java.util.ArrayList;
import java.util.List;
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
 * HOT 게시글 알림: 내 글의 좋아요가 처음으로 10개(HOT 기준)가 되면 글쓴이에게 알림이 한 번 간다
 */
@SpringBootTest(properties = {
        "spring.datasource.url=jdbc:h2:mem:hottest;MODE=MySQL;DATABASE_TO_LOWER=TRUE;CASE_INSENSITIVE_IDENTIFIERS=TRUE",
        "spring.datasource.driver-class-name=org.h2.Driver",
        "spring.datasource.username=sa",
        "spring.datasource.password=",
        "spring.jpa.show-sql=false" })
@AutoConfigureMockMvc
class HotPostNotificationTest {

    private static final Pattern TOKEN = Pattern.compile("\"accessToken\":\"([^\"]+)\"");
    private static final Pattern POST_ID = Pattern.compile("\"postId\":(\\d+)");

    @Autowired
    MockMvc mvc;

    private static int seq; // 테스트마다 객체가 새로 생겨서, 이메일이 겹치지 않게 static

    /** 새 회원을 만들고 토큰을 돌려준다 */
    private String signup() throws Exception {
        seq++;
        String res = mvc.perform(post("/api/auth/signup").contentType(MediaType.APPLICATION_JSON).content("""
                {"email":"hot%d@runkk.app","password":"hot12345","nickname":"hot%d","agreedTerms":["SERVICE","PRIVACY","LOCATION","AGE14"]}
                """.formatted(seq, seq))).andReturn().getResponse().getContentAsString();
        Matcher m = TOKEN.matcher(res);
        m.find();
        return m.group(1);
    }

    private long write(String token, String title) throws Exception {
        String res = mvc.perform(post("/api/posts").header("Authorization", "Bearer " + token)
                .contentType(MediaType.APPLICATION_JSON)
                .content("{\"boardType\":\"FREE\",\"title\":\"%s\",\"content\":\"내용\"}".formatted(title)))
                .andExpect(status().isCreated()).andReturn().getResponse().getContentAsString();
        Matcher m = POST_ID.matcher(res);
        m.find();
        return Long.parseLong(m.group(1));
    }

    private void like(String token, long postId) throws Exception {
        mvc.perform(post("/api/posts/" + postId + "/like").header("Authorization", "Bearer " + token))
                .andExpect(status().isOk());
    }

    /** 글쓴이가 받은 알림 중 HOT_POST 알림의 내용들 */
    private List<String> hotNotices(String token) throws Exception {
        String res = mvc.perform(get("/api/notifications?size=100").header("Authorization", "Bearer " + token))
                .andExpect(status().isOk()).andReturn().getResponse().getContentAsString();
        Matcher m = Pattern.compile("\"type\":\"HOT_POST\",\"title\":\"[^\"]*\",\"content\":\"([^\"]*)\"").matcher(res);
        List<String> found = new ArrayList<>();
        while (m.find()) {
            found.add(m.group(1));
        }
        return found;
    }

    @Test
    @DisplayName("좋아요 9개까지는 알림이 없고, 10개가 되면 HOT 알림 1개. 취소했다 다시 눌러도, 11개가 돼도 더 오지 않는다")
    void sendsOnceWhenLikesReachTen() throws Exception {
        String author = signup();
        long postId = write(author, "한강 러닝 후기");
        List<String> fans = new ArrayList<>();
        for (int i = 0; i < 11; i++) {
            fans.add(signup());
        }

        for (int i = 0; i < 9; i++) {
            like(fans.get(i), postId);
        }
        assertThat(hotNotices(author)).isEmpty();

        like(fans.get(9), postId); // 10번째
        assertThat(hotNotices(author)).containsExactly("내 글이 HOT 게시글에 올랐어요: 한강 러닝 후기");

        // 9개로 줄었다가 다시 10개
        mvc.perform(delete("/api/posts/" + postId + "/like").header("Authorization", "Bearer " + fans.get(9)))
                .andExpect(status().isOk());
        like(fans.get(9), postId);
        like(fans.get(10), postId); // 11번째
        assertThat(hotNotices(author)).hasSize(1);
    }

    @Test
    @DisplayName("설정에서 HOT 게시글 알림을 끄면 좋아요가 10개가 돼도 알림이 없다")
    void respectsSetting() throws Exception {
        String author = signup();
        mvc.perform(patch("/api/members/me/settings").header("Authorization", "Bearer " + author)
                .contentType(MediaType.APPLICATION_JSON).content("{\"notifyHotPost\":false}"))
                .andExpect(status().isOk());
        long postId = write(author, "조용한 글");
        for (int i = 0; i < 10; i++) {
            like(signup(), postId);
        }
        assertThat(hotNotices(author)).isEmpty();
    }

    @Test
    @DisplayName("같은 사람이 좋아요를 취소했다 다시 눌러도 좋아요 알림은 1개만 온다")
    void likeNotificationOncePerPerson() throws Exception {
        String author = signup();
        long postId = write(author, "다시 누른 좋아요");
        String fan = signup();
        like(fan, postId);
        mvc.perform(delete("/api/posts/" + postId + "/like").header("Authorization", "Bearer " + fan))
                .andExpect(status().isOk());
        like(fan, postId);
        like(signup(), postId); // 다른 사람은 따로 와요
        String res = mvc.perform(get("/api/notifications?size=100").header("Authorization", "Bearer " + author))
                .andReturn().getResponse().getContentAsString();
        assertThat(Pattern.compile("\"type\":\"LIKE\"").matcher(res).results().count()).isEqualTo(2);
    }
}
