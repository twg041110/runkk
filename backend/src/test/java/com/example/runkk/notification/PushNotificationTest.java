package com.example.runkk.notification;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.clearInvocations;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.delete;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.patch;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import java.time.LocalDateTime;
import java.time.LocalTime;
import java.time.ZoneId;
import java.util.regex.Matcher;
import java.util.regex.Pattern;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.http.MediaType;
import org.springframework.test.context.bean.override.mockito.MockitoBean;
import org.springframework.test.web.servlet.MockMvc;

import com.example.runkk.member.Member;
import com.example.runkk.member.MemberRepository;
import com.example.runkk.member.MemberSettings;

/**
 * 푸시 알림: 알림이 만들어지면 폰(푸시 토큰)에도 보낸다
 * - 방해 금지 시간에는 푸시 없이 앱 알림 목록에만 쌓인다
 * - 푸시 알림 받기를 끄면 알림을 아예 만들지 않는다
 * - 한 폰(같은 토큰)에서 다른 계정으로 로그인하면 예전 계정 알림은 그 폰에 안 간다
 * - 14일 넘게 앱을 열지 않았으면(로그인이 풀렸으면) 푸시 없이 앱 알림 목록에만 쌓인다
 */
@SpringBootTest(properties = {
        "spring.datasource.url=jdbc:h2:mem:pushtest;MODE=MySQL;DATABASE_TO_LOWER=TRUE;CASE_INSENSITIVE_IDENTIFIERS=TRUE",
        "spring.datasource.driver-class-name=org.h2.Driver",
        "spring.datasource.username=sa",
        "spring.datasource.password=",
        "spring.jpa.show-sql=false" })
@AutoConfigureMockMvc
class PushNotificationTest {

    private static final Pattern TOKEN = Pattern.compile("\"accessToken\":\"([^\"]+)\"");
    private static final Pattern POST_ID = Pattern.compile("\"postId\":(\\d+)");
    private static final String PHONE = "ExponentPushToken[test-phone]";

    @Autowired
    MockMvc mvc;

    @MockitoBean
    ExpoPushClient push;

    @Autowired
    MemberRepository members;

    private static int seq; // 테스트마다 객체가 새로 생겨서, 이메일이 겹치지 않게 static

    private String writer; // 글쓴이 (알림 받는 사람)
    private String writerEmail;
    private String commenter; // 댓글 쓰는 사람
    private long postId;

    @BeforeEach
    void setUp() throws Exception {
        writer = signup();
        writerEmail = "push%d@runkk.app".formatted(seq);
        commenter = signup();
        String res = mvc.perform(post("/api/posts").header("Authorization", "Bearer " + writer)
                .contentType(MediaType.APPLICATION_JSON)
                .content("{\"boardType\":\"FREE\",\"title\":\"제목\",\"content\":\"내용\"}"))
                .andExpect(status().isCreated()).andReturn().getResponse().getContentAsString();
        Matcher m = POST_ID.matcher(res);
        m.find();
        postId = Long.parseLong(m.group(1));
        clearInvocations(push);
    }

    private String signup() throws Exception {
        seq++;
        String res = mvc.perform(post("/api/auth/signup").contentType(MediaType.APPLICATION_JSON).content("""
                {"email":"push%d@runkk.app","password":"push1234","nickname":"push%d","agreedTerms":["SERVICE","PRIVACY","LOCATION","AGE14"]}
                """.formatted(seq, seq))).andReturn().getResponse().getContentAsString();
        Matcher m = TOKEN.matcher(res);
        m.find();
        return m.group(1);
    }

    private void registerPhone(String token) throws Exception {
        mvc.perform(put("/api/members/me/push-token").header("Authorization", "Bearer " + token)
                .contentType(MediaType.APPLICATION_JSON).content("{\"token\":\"%s\"}".formatted(PHONE)))
                .andExpect(status().isNoContent());
    }

    private void settings(String token, String json) throws Exception {
        mvc.perform(patch("/api/members/me/settings").header("Authorization", "Bearer " + token)
                .contentType(MediaType.APPLICATION_JSON).content(json)).andExpect(status().isOk());
    }

    private void comment() throws Exception {
        mvc.perform(post("/api/posts/%d/comments".formatted(postId)).header("Authorization", "Bearer " + commenter)
                .contentType(MediaType.APPLICATION_JSON).content("{\"content\":\"좋아요\"}"))
                .andExpect(status().isCreated());
    }

    private void expectUnread(String token, int count) throws Exception {
        mvc.perform(get("/api/notifications/unread-count").header("Authorization", "Bearer " + token))
                .andExpect(jsonPath("$.count").value(count));
    }

    @Test
    @DisplayName("푸시 토큰을 저장한 사람에게 알림이 오면 그 폰으로 푸시를 보낸다")
    void sendsPush() throws Exception {
        registerPhone(writer);
        comment();
        verify(push).send(eq(PHONE), eq("새 댓글"), anyString());
        expectUnread(writer, 1);
    }

    @Test
    @DisplayName("방해 금지 시간에는 푸시를 보내지 않고 앱 알림 목록에만 쌓는다")
    void quietTimeKeepsOnlyInApp() throws Exception {
        registerPhone(writer);
        LocalTime now = LocalTime.now(ZoneId.of("Asia/Seoul")).withSecond(0).withNano(0);
        settings(writer, "{\"quietStart\":\"%s\",\"quietEnd\":\"%s\"}".formatted(now.minusHours(1), now.plusHours(1)));
        comment();
        verify(push, never()).send(any(), any(), any());
        expectUnread(writer, 1);

        // 방해 금지를 끄면 다시 푸시가 간다
        settings(writer, "{\"quietTimeOff\":true}");
        comment();
        verify(push).send(eq(PHONE), eq("새 댓글"), anyString());
    }

    @Test
    @DisplayName("푸시 알림 받기를 끄면 알림을 만들지도, 푸시를 보내지도 않는다")
    void pushOffSendsNothing() throws Exception {
        registerPhone(writer);
        settings(writer, "{\"pushEnabled\":false}");
        comment();
        verify(push, never()).send(any(), any(), any());
        expectUnread(writer, 0);
    }

    @Test
    @DisplayName("로그아웃해서 토큰을 지웠거나, 같은 폰에서 다른 계정으로 로그인했으면 푸시가 가지 않는다")
    void tokenRemovedOrMoved() throws Exception {
        registerPhone(writer);
        mvc.perform(delete("/api/members/me/push-token").header("Authorization", "Bearer " + writer))
                .andExpect(status().isNoContent());
        comment();
        verify(push, never()).send(any(), any(), any());

        registerPhone(writer);
        registerPhone(commenter); // 같은 폰에서 다른 계정으로 로그인
        comment();
        verify(push, never()).send(any(), any(), any());
        expectUnread(writer, 2);
    }

    @Test
    @DisplayName("14일 넘게 앱을 열지 않은 사람에게는 푸시를 보내지 않고, 다시 열면(로그인 연장) 보낸다")
    void staleLoginKeepsOnlyInApp() throws Exception {
        registerPhone(writer);
        Member m = members.findByEmail(writerEmail).orElseThrow();
        m.setLastLoginAt(LocalDateTime.now().minusDays(15));
        members.save(m);
        comment();
        verify(push, never()).send(any(), any(), any());
        expectUnread(writer, 1);

        // 시험용 토큰은 아직 살아 있어서 연장할 수 있어요 (실제로는 14일이 지나면 토큰도 끝나서 다시 로그인해요)
        mvc.perform(post("/api/auth/refresh").header("Authorization", "Bearer " + writer))
                .andExpect(status().isOk());
        comment();
        verify(push).send(eq(PHONE), eq("새 댓글"), anyString());
    }

    @Test
    @DisplayName("방해 금지 시간 계산: 낮 시간, 자정을 넘기는 시간, 꺼짐, 시작 = 종료")
    void quietTimeRange() {
        MemberSettings s = new MemberSettings();
        assertThat(NotificationService.inQuietTime(s, LocalTime.of(3, 0))).isFalse(); // 꺼짐

        s.setQuietStart(LocalTime.of(13, 0));
        s.setQuietEnd(LocalTime.of(15, 0));
        assertThat(NotificationService.inQuietTime(s, LocalTime.of(13, 0))).isTrue();
        assertThat(NotificationService.inQuietTime(s, LocalTime.of(14, 59))).isTrue();
        assertThat(NotificationService.inQuietTime(s, LocalTime.of(15, 0))).isFalse();
        assertThat(NotificationService.inQuietTime(s, LocalTime.of(12, 0))).isFalse();

        s.setQuietStart(LocalTime.of(22, 0));
        s.setQuietEnd(LocalTime.of(7, 0));
        assertThat(NotificationService.inQuietTime(s, LocalTime.of(23, 30))).isTrue();
        assertThat(NotificationService.inQuietTime(s, LocalTime.of(0, 0))).isTrue();
        assertThat(NotificationService.inQuietTime(s, LocalTime.of(6, 59))).isTrue();
        assertThat(NotificationService.inQuietTime(s, LocalTime.of(7, 0))).isFalse();
        assertThat(NotificationService.inQuietTime(s, LocalTime.of(12, 0))).isFalse();

        s.setQuietEnd(LocalTime.of(22, 0));
        assertThat(NotificationService.inQuietTime(s, LocalTime.of(22, 0))).isFalse();
    }
}
