package com.example.runkk.crew;

import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.delete;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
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

/** 크루 모임 지우기 (DELETE /api/crews/meetups/{meetupId}) */
@SpringBootTest(properties = {
        "spring.datasource.url=jdbc:h2:mem:crewmeetupdeletetest;MODE=MySQL;DATABASE_TO_LOWER=TRUE;CASE_INSENSITIVE_IDENTIFIERS=TRUE",
        "spring.datasource.driver-class-name=org.h2.Driver",
        "spring.datasource.username=sa",
        "spring.datasource.password=",
        "spring.jpa.show-sql=false" })
@AutoConfigureMockMvc
class CrewMeetupDeleteTest {

    private static final Pattern TOKEN = Pattern.compile("\"accessToken\":\"([^\"]+)\"");
    private static final Pattern CREW_ID = Pattern.compile("\"crewId\":(\\d+)");
    private static final Pattern MEETUP_ID = Pattern.compile("\"meetupId\":(\\d+)");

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

    private String first(Pattern p, String body) {
        Matcher m = p.matcher(body);
        m.find();
        return m.group(1);
    }

    @Test
    @DisplayName("크루장은 모임을 지울 수 있고, 참석 표시가 있어도 지워진다. 크루장이 아니면 못 지운다")
    void leaderDeletesMeetup() throws Exception {
        String leader = signup("crewdela");
        String other = signup("crewdelb");

        String crewId = first(CREW_ID, mvc.perform(post("/api/crews").header("Authorization", leader)
                .contentType(MediaType.APPLICATION_JSON)
                .content("{\"name\":\"지우기테스트크루\",\"region\":\"서울 송파구\",\"joinType\":\"AUTO\",\"maxMembers\":10,\"tags\":[]}"))
                .andExpect(status().is2xxSuccessful()).andReturn().getResponse().getContentAsString());
        String meetupId = first(MEETUP_ID, mvc.perform(post("/api/crews/" + crewId + "/meetups")
                .header("Authorization", leader).contentType(MediaType.APPLICATION_JSON)
                .content("{\"runAt\":\"2030-01-01T07:00:00\",\"meetingPlace\":\"잠실\",\"description\":\"새해 달리기\"}"))
                .andExpect(status().is2xxSuccessful()).andReturn().getResponse().getContentAsString());
        mvc.perform(put("/api/crews/meetups/" + meetupId + "/attendance").header("Authorization", leader)
                .contentType(MediaType.APPLICATION_JSON).content("{\"status\":\"ATTENDING\"}"))
                .andExpect(status().isOk());

        // 크루장이 아닌 사람, 로그인 안 한 사람은 못 지운다
        mvc.perform(delete("/api/crews/meetups/" + meetupId).header("Authorization", other))
                .andExpect(status().isForbidden());
        mvc.perform(delete("/api/crews/meetups/" + meetupId)).andExpect(status().isUnauthorized());
        mvc.perform(get("/api/crews/" + crewId + "/meetups").header("Authorization", leader))
                .andExpect(jsonPath("$.length()").value(1));

        mvc.perform(delete("/api/crews/meetups/" + meetupId).header("Authorization", leader))
                .andExpect(status().isNoContent());
        mvc.perform(get("/api/crews/" + crewId + "/meetups").header("Authorization", leader))
                .andExpect(jsonPath("$.length()").value(0));
        // 이미 지운 모임
        mvc.perform(delete("/api/crews/meetups/" + meetupId).header("Authorization", leader))
                .andExpect(status().isNotFound());
    }
}
