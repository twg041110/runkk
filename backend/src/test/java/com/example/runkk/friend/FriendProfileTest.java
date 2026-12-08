package com.example.runkk.friend;

import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.delete;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.patch;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;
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
 * 친구 상세 보기 (/api/friends/{memberId}/profile) · 이 친구 알림 끄기 (/api/friends/{memberId}/mute)
 */
@SpringBootTest(properties = {
        "spring.datasource.url=jdbc:h2:mem:friendprofiletest;MODE=MySQL;DATABASE_TO_LOWER=TRUE;CASE_INSENSITIVE_IDENTIFIERS=TRUE",
        "spring.datasource.driver-class-name=org.h2.Driver",
        "spring.datasource.username=sa",
        "spring.datasource.password=",
        "spring.jpa.show-sql=false" })
@AutoConfigureMockMvc
class FriendProfileTest {

    private static final Pattern TOKEN = Pattern.compile("\"accessToken\":\"([^\"]+)\"");
    private static final Pattern MEMBER_ID = Pattern.compile("\"memberId\":(\\d+)");
    private static final Pattern FRIENDSHIP_ID = Pattern.compile("\"friendshipId\":(\\d+)");

    @Autowired
    MockMvc mvc;

    private String signup(String name) throws Exception {
        String res = mvc.perform(post("/api/auth/signup").contentType(MediaType.APPLICATION_JSON).content("""
                {"email":"%s@runkk.app","password":"prof1234","nickname":"%s","agreedTerms":["SERVICE","PRIVACY","LOCATION","AGE14"]}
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

    private void run(String token, String km, int durationSec, String startedAt) throws Exception {
        mvc.perform(post("/api/runs").header("Authorization", token).contentType(MediaType.APPLICATION_JSON)
                .content("{\"distanceKm\":%s,\"durationSec\":%d,\"startedAt\":\"%s\"}".formatted(km, durationSec,
                        startedAt)))
                .andExpect(status().is2xxSuccessful());
    }

    private void invite(String from, String to) throws Exception {
        mvc.perform(post("/api/run-invites").header("Authorization", from).contentType(MediaType.APPLICATION_JSON)
                .content("{\"inviteeId\":" + idOf(to) + ",\"runAt\":\"2030-01-01T07:00:00\"}"))
                .andExpect(status().is2xxSuccessful());
    }

    @Test
    @DisplayName("친구 상세에는 누적 거리 · 횟수 · 평균 페이스가 나오고 친구 코드는 없다. 친구가 아니면 볼 수 없다")
    void profileShowsTotalsWithoutFriendCode() throws Exception {
        String me = signup("profa");
        String friend = signup("profb");
        String stranger = signup("profc");
        makeFriends(me, friend);
        long friendId = idOf(friend);

        // 기록이 없을 때
        mvc.perform(get("/api/friends/" + friendId + "/profile").header("Authorization", me))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.runCount").value(0))
                .andExpect(jsonPath("$.avgPaceSec").doesNotExist());

        // 3km 18분 + 2km 12분 = 5km 30분 → 1km에 360초
        run(friend, "3.0", 1080, "2026-12-01T07:00:00");
        run(friend, "2.0", 720, "2026-12-02T07:00:00");
        mvc.perform(get("/api/friends/" + friendId + "/profile").header("Authorization", me))
                .andExpect(jsonPath("$.nickname").value("profb"))
                .andExpect(jsonPath("$.totalDistanceKm").value(5.0))
                .andExpect(jsonPath("$.runCount").value(2))
                .andExpect(jsonPath("$.avgPaceSec").value(360))
                .andExpect(jsonPath("$.muted").value(false))
                .andExpect(jsonPath("$.friendshipId").isNumber())
                .andExpect(jsonPath("$.friendCode").doesNotExist());

        mvc.perform(get("/api/friends/" + friendId + "/profile").header("Authorization", stranger))
                .andExpect(status().isForbidden());

        // 상대의 친구 코드는 친구 목록 · 닉네임 검색 · 다른 회원 프로필 어디에도 없다. 내 코드는 내 정보에만 있다
        mvc.perform(get("/api/friends").header("Authorization", me))
                .andExpect(jsonPath("$[0].friend.nickname").value("profb"))
                .andExpect(jsonPath("$[0].friend.friendCode").doesNotExist());
        mvc.perform(get("/api/members/search").param("nickname", "profb").header("Authorization", stranger))
                .andExpect(jsonPath("$[0].nickname").value("profb"))
                .andExpect(jsonPath("$[0].friendCode").doesNotExist());
        mvc.perform(get("/api/members/" + friendId)).andExpect(jsonPath("$.friendCode").doesNotExist());
        mvc.perform(get("/api/members/me").header("Authorization", me)).andExpect(jsonPath("$.friendCode").isString());
        mvc.perform(get("/api/friends/" + friendId + "/profile")).andExpect(status().isUnauthorized());
    }

    @Test
    @DisplayName("이 친구 알림을 끄면 그 친구의 같이 달리기 신청 알림이 안 오고, 다시 켜면 온다. 약속은 그대로 받는다")
    void mutedFriendSendsNoNotice() throws Exception {
        String me = signup("profd");
        String friend = signup("profe");
        makeFriends(friend, me); // 내가 받은 알림: 친구 요청 1개
        long friendId = idOf(friend);

        mvc.perform(put("/api/friends/" + friendId + "/mute").header("Authorization", me))
                .andExpect(status().isOk()).andExpect(jsonPath("$.muted").value(true));
        mvc.perform(get("/api/friends/" + friendId + "/profile").header("Authorization", me))
                .andExpect(jsonPath("$.muted").value(true));

        invite(friend, me);
        mvc.perform(get("/api/notifications").header("Authorization", me))
                .andExpect(jsonPath("$.totalElements").value(1));
        mvc.perform(get("/api/run-invites/received").header("Authorization", me))
                .andExpect(jsonPath("$.length()").value(1));

        mvc.perform(delete("/api/friends/" + friendId + "/mute").header("Authorization", me))
                .andExpect(status().isOk()).andExpect(jsonPath("$.muted").value(false));
        invite(friend, me);
        mvc.perform(get("/api/notifications").header("Authorization", me))
                .andExpect(jsonPath("$.totalElements").value(2));

        // 친구가 아닌 사람의 알림은 끌 수 없다
        String stranger = signup("proff");
        mvc.perform(put("/api/friends/" + idOf(stranger) + "/mute").header("Authorization", me))
                .andExpect(status().isForbidden());
    }
}
