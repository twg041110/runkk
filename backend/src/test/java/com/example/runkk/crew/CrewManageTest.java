package com.example.runkk.crew;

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

/** 크루 관리: 모임 · 공지 고치기, 참석자 목록, 멤버 내보내기, 크루장 넘기기 */
@SpringBootTest(properties = {
        "spring.datasource.url=jdbc:h2:mem:crewmanagetest;MODE=MySQL;DATABASE_TO_LOWER=TRUE;CASE_INSENSITIVE_IDENTIFIERS=TRUE",
        "spring.datasource.driver-class-name=org.h2.Driver",
        "spring.datasource.username=sa",
        "spring.datasource.password=",
        "spring.jpa.show-sql=false" })
@AutoConfigureMockMvc
class CrewManageTest {

    private static final Pattern TOKEN = Pattern.compile("\"accessToken\":\"([^\"]+)\"");
    private static final Pattern CREW_ID = Pattern.compile("\"crewId\":(\\d+)");
    private static final Pattern MEETUP_ID = Pattern.compile("\"meetupId\":(\\d+)");
    private static final Pattern NOTICE_ID = Pattern.compile("\"noticeId\":(\\d+)");

    @Autowired
    MockMvc mvc;

    private String signup(String name) throws Exception {
        String res = mvc.perform(post("/api/auth/signup").contentType(MediaType.APPLICATION_JSON).content("""
                {"email":"%s@runkk.app","password":"crew1234","nickname":"%s","agreedTerms":["SERVICE","PRIVACY","LOCATION","AGE14"]}
                """.formatted(name, name))).andReturn().getResponse().getContentAsString();
        Matcher m = TOKEN.matcher(res);
        m.find();
        return "Bearer " + m.group(1);
    }

    /** 크루 가입 조건(1km 이상 러닝 5번)을 채우고 가입 */
    private void join(String token, String crewId) throws Exception {
        for (int i = 1; i <= 5; i++) {
            mvc.perform(post("/api/runs").header("Authorization", token).contentType(MediaType.APPLICATION_JSON)
                    .content("{\"distanceKm\":2.0,\"durationSec\":720,\"startedAt\":\"2026-11-0%dT07:00:00\"}"
                            .formatted(i)))
                    .andExpect(status().is2xxSuccessful());
        }
        mvc.perform(post("/api/crews/" + crewId + "/join").header("Authorization", token))
                .andExpect(status().is2xxSuccessful());
    }

    private String first(Pattern p, String body) {
        Matcher m = p.matcher(body);
        m.find();
        return m.group(1);
    }

    private String createCrew(String leader, String name) throws Exception {
        return first(CREW_ID, mvc.perform(post("/api/crews").header("Authorization", leader)
                .contentType(MediaType.APPLICATION_JSON)
                .content("{\"name\":\"" + name
                        + "\",\"region\":\"서울 송파구\",\"joinType\":\"AUTO\",\"maxMembers\":10,\"tags\":[]}"))
                .andExpect(status().is2xxSuccessful()).andReturn().getResponse().getContentAsString());
    }

    /** 멤버 목록에서 그 닉네임의 crewMemberId 찾기 */
    private String crewMemberId(String token, String crewId, String nickname) throws Exception {
        String body = mvc.perform(get("/api/crews/" + crewId + "/members").header("Authorization", token))
                .andReturn().getResponse().getContentAsString();
        Matcher m = Pattern.compile("\"crewMemberId\":(\\d+),\"member\":\\{[^}]*\"nickname\":\"" + nickname + "\"")
                .matcher(body);
        if (!m.find()) {
            throw new IllegalStateException("멤버를 찾지 못했어요: " + body);
        }
        return m.group(1);
    }

    @Test
    @DisplayName("크루장은 모임 · 공지를 고칠 수 있고, 멤버는 못 고친다. 참석자 목록은 크루 멤버만 본다")
    void editMeetupAndNoticeAndAttendees() throws Exception {
        String leader = signup("crewmga");
        String member = signup("crewmgb");
        String outsider = signup("crewmgc");
        String crewId = createCrew(leader, "관리테스트크루");
        join(member, crewId);

        String meetupId = first(MEETUP_ID, mvc.perform(post("/api/crews/" + crewId + "/meetups")
                .header("Authorization", leader).contentType(MediaType.APPLICATION_JSON)
                .content("{\"runAt\":\"2030-01-01T07:00:00\",\"meetingPlace\":\"잠실\",\"description\":\"새해 달리기\"}"))
                .andExpect(status().is2xxSuccessful()).andReturn().getResponse().getContentAsString());
        String edit = "{\"runAt\":\"2030-01-02T08:30:00\",\"meetingPlace\":\"올림픽공원\",\"description\":\"둘째 날 달리기\"}";
        mvc.perform(put("/api/crews/meetups/" + meetupId).header("Authorization", member)
                .contentType(MediaType.APPLICATION_JSON).content(edit)).andExpect(status().isForbidden());
        mvc.perform(put("/api/crews/meetups/" + meetupId).header("Authorization", leader)
                .contentType(MediaType.APPLICATION_JSON).content(edit))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.meetingPlace").value("올림픽공원"))
                .andExpect(jsonPath("$.description").value("둘째 날 달리기"))
                .andExpect(jsonPath("$.runAt").value("2030-01-02T08:30:00"));

        // 참석자 목록: 참석이 먼저
        mvc.perform(put("/api/crews/meetups/" + meetupId + "/attendance").header("Authorization", leader)
                .contentType(MediaType.APPLICATION_JSON).content("{\"status\":\"ABSENT\"}")).andExpect(status().isOk());
        mvc.perform(put("/api/crews/meetups/" + meetupId + "/attendance").header("Authorization", member)
                .contentType(MediaType.APPLICATION_JSON).content("{\"status\":\"ATTENDING\"}")).andExpect(status().isOk());
        mvc.perform(get("/api/crews/meetups/" + meetupId + "/attendees").header("Authorization", member))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.length()").value(2))
                .andExpect(jsonPath("$[0].member.nickname").value("crewmgb"))
                .andExpect(jsonPath("$[0].status").value("ATTENDING"))
                .andExpect(jsonPath("$[1].status").value("ABSENT"));
        mvc.perform(get("/api/crews/meetups/" + meetupId + "/attendees").header("Authorization", outsider))
                .andExpect(status().isForbidden());

        String noticeId = first(NOTICE_ID, mvc.perform(post("/api/crews/" + crewId + "/notices")
                .header("Authorization", leader).contentType(MediaType.APPLICATION_JSON)
                .content("{\"title\":\"첫 공지\",\"content\":\"안녕하세요\"}"))
                .andExpect(status().is2xxSuccessful()).andReturn().getResponse().getContentAsString());
        String noticeEdit = "{\"title\":\"고친 공지\",\"content\":\"내용을 고쳤어요\"}";
        mvc.perform(put("/api/crews/notices/" + noticeId).header("Authorization", member)
                .contentType(MediaType.APPLICATION_JSON).content(noticeEdit)).andExpect(status().isForbidden());
        mvc.perform(put("/api/crews/notices/" + noticeId).header("Authorization", leader)
                .contentType(MediaType.APPLICATION_JSON).content(noticeEdit))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.title").value("고친 공지"))
                .andExpect(jsonPath("$.content").value("내용을 고쳤어요"));
    }

    @Test
    @DisplayName("크루장은 멤버를 내보낼 수 있고(참석 표시도 지워짐), 크루장을 넘기면 탈퇴할 수 있다")
    void removeMemberAndHandOver() throws Exception {
        String leader = signup("crewmgd");
        String member = signup("crewmge");
        String second = signup("crewmgf");
        String crewId = createCrew(leader, "넘기기테스트크루");
        join(member, crewId);
        join(second, crewId);
        String meetupId = first(MEETUP_ID, mvc.perform(post("/api/crews/" + crewId + "/meetups")
                .header("Authorization", leader).contentType(MediaType.APPLICATION_JSON)
                .content("{\"runAt\":\"2030-01-01T07:00:00\",\"meetingPlace\":\"잠실\",\"description\":\"새해 달리기\"}"))
                .andExpect(status().is2xxSuccessful()).andReturn().getResponse().getContentAsString());
        mvc.perform(put("/api/crews/meetups/" + meetupId + "/attendance").header("Authorization", member)
                .contentType(MediaType.APPLICATION_JSON).content("{\"status\":\"ATTENDING\"}")).andExpect(status().isOk());

        String leaderCm = crewMemberId(leader, crewId, "crewmgd");
        String memberCm = crewMemberId(leader, crewId, "crewmge");
        String secondCm = crewMemberId(leader, crewId, "crewmgf");

        // 멤버는 내보내기 · 넘기기를 못 하고, 크루장 자신은 내보낼 수 없다
        mvc.perform(delete("/api/crews/" + crewId + "/members/" + secondCm).header("Authorization", member))
                .andExpect(status().isForbidden());
        mvc.perform(patch("/api/crews/" + crewId + "/members/" + memberCm + "/leader").header("Authorization", member))
                .andExpect(status().isForbidden());
        mvc.perform(delete("/api/crews/" + crewId + "/members/" + leaderCm).header("Authorization", leader))
                .andExpect(status().isBadRequest());

        // 내보내기: 멤버 목록 · 참석자 목록에서 빠지고, 다시 내보내면 없는 멤버
        mvc.perform(delete("/api/crews/" + crewId + "/members/" + memberCm).header("Authorization", leader))
                .andExpect(status().isNoContent());
        mvc.perform(get("/api/crews/" + crewId + "/members").header("Authorization", leader))
                .andExpect(jsonPath("$.length()").value(2));
        mvc.perform(get("/api/crews/meetups/" + meetupId + "/attendees").header("Authorization", leader))
                .andExpect(jsonPath("$.length()").value(0));
        mvc.perform(delete("/api/crews/" + crewId + "/members/" + memberCm).header("Authorization", leader))
                .andExpect(status().isNotFound());

        // 크루장 넘기기: 받은 사람이 크루장, 나는 멤버 → 이제 탈퇴할 수 있다
        mvc.perform(patch("/api/crews/" + crewId + "/members/" + secondCm + "/leader").header("Authorization", leader))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.role").value("LEADER"));
        mvc.perform(post("/api/crews/" + crewId + "/notices").header("Authorization", leader)
                .contentType(MediaType.APPLICATION_JSON).content("{\"title\":\"공지\",\"content\":\"내용\"}"))
                .andExpect(status().isForbidden());
        mvc.perform(post("/api/crews/" + crewId + "/notices").header("Authorization", second)
                .contentType(MediaType.APPLICATION_JSON).content("{\"title\":\"공지\",\"content\":\"내용\"}"))
                .andExpect(status().is2xxSuccessful());
        mvc.perform(delete("/api/crews/" + crewId + "/members/me").header("Authorization", leader))
                .andExpect(status().is2xxSuccessful());
    }
}
