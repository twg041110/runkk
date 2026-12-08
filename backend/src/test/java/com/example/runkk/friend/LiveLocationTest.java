package com.example.runkk.friend;

import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.delete;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.patch;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import java.time.LocalDateTime;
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
 * 달리는 중 친구 위치 (/api/live-location)
 * 위치 공개를 켠 친구의 최근 위치만 보이고, 친구가 아니거나 공개를 껐거나 오래된 위치는 안 보인다.
 */
@SpringBootTest(properties = {
        "spring.datasource.url=jdbc:h2:mem:livelocationtest;MODE=MySQL;DATABASE_TO_LOWER=TRUE;CASE_INSENSITIVE_IDENTIFIERS=TRUE",
        "spring.datasource.driver-class-name=org.h2.Driver",
        "spring.datasource.username=sa",
        "spring.datasource.password=",
        "spring.jpa.show-sql=false" })
@AutoConfigureMockMvc
class LiveLocationTest {

    private static final Pattern TOKEN = Pattern.compile("\"accessToken\":\"([^\"]+)\"");
    private static final Pattern MEMBER_ID = Pattern.compile("\"memberId\":(\\d+)");
    private static final Pattern FRIENDSHIP_ID = Pattern.compile("\"friendshipId\":(\\d+)");

    @Autowired
    MockMvc mvc;

    @Autowired
    LiveLocationRepository locations;

    private String signup(String name) throws Exception {
        String res = mvc.perform(post("/api/auth/signup").contentType(MediaType.APPLICATION_JSON).content("""
                {"email":"%s@runkk.app","password":"live1234","nickname":"%s","agreedTerms":["SERVICE","PRIVACY","LOCATION","AGE14"]}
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

    private void share(String token, boolean on) throws Exception {
        mvc.perform(patch("/api/members/me/settings").header("Authorization", token)
                .contentType(MediaType.APPLICATION_JSON).content("{\"shareRunLocation\":" + on + "}"))
                .andExpect(status().isOk()).andExpect(jsonPath("$.shareRunLocation").value(on));
    }

    private void sendLocation(String token) throws Exception {
        mvc.perform(put("/api/live-location").header("Authorization", token).contentType(MediaType.APPLICATION_JSON)
                .content("{\"lat\":37.5096,\"lng\":127.1022}")).andExpect(status().is2xxSuccessful());
    }

    @Test
    @DisplayName("위치 공개는 처음에 꺼져 있고, 꺼 둔 사람이 위치를 보내도 친구에게 안 보인다. 켜면 친구에게만 보인다")
    void onlyFriendsSeeSharedLocation() throws Exception {
        String runner = signup("livea");
        String friend = signup("liveb");
        String stranger = signup("livec");
        makeFriends(runner, friend);

        mvc.perform(get("/api/members/me/settings").header("Authorization", runner))
                .andExpect(jsonPath("$.shareRunLocation").value(false));
        sendLocation(runner);
        mvc.perform(get("/api/live-location/friends").header("Authorization", friend))
                .andExpect(jsonPath("$.length()").value(0));

        share(runner, true);
        sendLocation(runner);
        mvc.perform(get("/api/live-location/friends").header("Authorization", friend))
                .andExpect(jsonPath("$.length()").value(1))
                .andExpect(jsonPath("$[0].nickname").value("livea"))
                .andExpect(jsonPath("$[0].lat").value(37.5096))
                .andExpect(jsonPath("$[0].lng").value(127.1022));
        // 친구가 아닌 사람, 로그인 안 한 사람에게는 안 보인다
        mvc.perform(get("/api/live-location/friends").header("Authorization", stranger))
                .andExpect(jsonPath("$.length()").value(0));
        mvc.perform(get("/api/live-location/friends")).andExpect(status().isUnauthorized());
        // 나 자신은 목록에 없다
        mvc.perform(get("/api/live-location/friends").header("Authorization", runner))
                .andExpect(jsonPath("$.length()").value(0));
    }

    @Test
    @DisplayName("달리기를 끝내거나, 공개를 끄거나, 위치가 오래되면 친구에게 안 보인다")
    void hiddenAfterStopOrOffOrStale() throws Exception {
        String runner = signup("lived");
        String friend = signup("livee");
        makeFriends(runner, friend);
        share(runner, true);

        // 달리기 끝
        sendLocation(runner);
        mvc.perform(delete("/api/live-location").header("Authorization", runner))
                .andExpect(status().is2xxSuccessful());
        mvc.perform(get("/api/live-location/friends").header("Authorization", friend))
                .andExpect(jsonPath("$.length()").value(0));

        // 위치를 올린 뒤 공개를 끔
        sendLocation(runner);
        share(runner, false);
        mvc.perform(get("/api/live-location/friends").header("Authorization", friend))
                .andExpect(jsonPath("$.length()").value(0));

        // 오래된 위치 (3분 전)
        share(runner, true);
        sendLocation(runner);
        LiveLocation loc = locations.findById(idOf(runner)).orElseThrow();
        loc.setUpdatedAt(LocalDateTime.now().minusMinutes(3));
        locations.save(loc);
        mvc.perform(get("/api/live-location/friends").header("Authorization", friend))
                .andExpect(jsonPath("$.length()").value(0));
    }

    @Test
    @DisplayName("이상한 좌표는 거절한다")
    void rejectBadCoordinates() throws Exception {
        String runner = signup("livef");
        share(runner, true);
        mvc.perform(put("/api/live-location").header("Authorization", runner).contentType(MediaType.APPLICATION_JSON)
                .content("{\"lat\":137.5,\"lng\":127.1}")).andExpect(status().isBadRequest());
        mvc.perform(put("/api/live-location").header("Authorization", runner).contentType(MediaType.APPLICATION_JSON)
                .content("{\"lat\":37.5}")).andExpect(status().isBadRequest());
    }

    @Test
    @DisplayName("달린 거리 · 시간이 친구에게 같이 보이고, 달리기를 시작하면 친구에게 알림이 한 번만 간다")
    void runInfoAndStartNotice() throws Exception {
        String runner = signup("liveg");
        String friend = signup("liveh");
        makeFriends(runner, friend);
        share(runner, true);

        mvc.perform(put("/api/live-location").header("Authorization", runner).contentType(MediaType.APPLICATION_JSON)
                .content("{\"lat\":37.5096,\"lng\":127.1022,\"distanceM\":0,\"elapsedSec\":0}"))
                .andExpect(status().is2xxSuccessful());
        mvc.perform(put("/api/live-location").header("Authorization", runner).contentType(MediaType.APPLICATION_JSON)
                .content("{\"lat\":37.5100,\"lng\":127.1030,\"distanceM\":1200,\"elapsedSec\":420}"))
                .andExpect(status().is2xxSuccessful());
        mvc.perform(get("/api/live-location/friends").header("Authorization", friend))
                .andExpect(jsonPath("$[0].distanceM").value(1200))
                .andExpect(jsonPath("$[0].elapsedSec").value(420));

        // 친구가 받은 알림: 친구 요청 1개 + 달리기 시작 1개 (위치를 두 번 보냈어도 알림은 한 번)
        mvc.perform(get("/api/notifications").header("Authorization", friend))
                .andExpect(jsonPath("$.totalElements").value(2))
                .andExpect(jsonPath("$.content[0].type").value("FRIEND_RUN_START"))
                .andExpect(jsonPath("$.content[0].title").value("liveg님이 달리기 시작했어요"))
                .andExpect(jsonPath("$.content[0].targetId").value(idOf(runner)));

        // 달리기를 끝내고 곧바로 다시 시작해도 30분 안에는 또 보내지 않는다
        mvc.perform(delete("/api/live-location").header("Authorization", runner));
        sendLocation(runner);
        mvc.perform(get("/api/notifications").header("Authorization", friend))
                .andExpect(jsonPath("$.totalElements").value(2));

        // 위치 공개를 꺼 둔 사람이 달리면 알림이 가지 않는다
        share(friend, false);
        long before = idOf(runner);
        sendLocation(friend);
        mvc.perform(get("/api/notifications").header("Authorization", runner))
                .andExpect(jsonPath("$.content[?(@.type == 'FRIEND_RUN_START')]").isEmpty());
        org.junit.jupiter.api.Assertions.assertTrue(before > 0);
    }
}
