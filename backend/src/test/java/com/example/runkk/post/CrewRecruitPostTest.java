package com.example.runkk.post;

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

/** 크루 모집 글에는 글쓴이의 크루 번호가 같이 저장돼서, 글에서 그 크루로 바로 갈 수 있다 */
@SpringBootTest(properties = {
        "spring.datasource.url=jdbc:h2:mem:crewrecruittest;MODE=MySQL;DATABASE_TO_LOWER=TRUE;CASE_INSENSITIVE_IDENTIFIERS=TRUE",
        "spring.datasource.driver-class-name=org.h2.Driver",
        "spring.datasource.username=sa",
        "spring.datasource.password=",
        "spring.jpa.show-sql=false" })
@AutoConfigureMockMvc
class CrewRecruitPostTest {

    private static final Pattern TOKEN = Pattern.compile("\"accessToken\":\"([^\"]+)\"");
    private static final Pattern CREW_ID = Pattern.compile("\"crewId\":([0-9]+)");
    private static final Pattern POST_ID = Pattern.compile("\"postId\":([0-9]+)");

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

    private String write(String token, String board) throws Exception {
        return first(POST_ID, mvc.perform(post("/api/posts").header("Authorization", token)
                .contentType(MediaType.APPLICATION_JSON)
                .content("{\"boardType\":\"" + board + "\",\"title\":\"같이 달려요\",\"content\":\"주말 아침에 모여요\"}"))
                .andExpect(status().is2xxSuccessful()).andReturn().getResponse().getContentAsString());
    }

    @Test
    @DisplayName("크루에 가입한 사람이 쓴 크루 모집 글에는 그 크루 번호가 들어간다")
    void recruitPostCarriesCrewId() throws Exception {
        String leader = signup("recruita");
        String crewId = first(CREW_ID, mvc.perform(post("/api/crews").header("Authorization", leader)
                .contentType(MediaType.APPLICATION_JSON)
                .content("{\"name\":\"모집글크루\",\"region\":\"서울 송파구\",\"joinType\":\"AUTO\",\"maxMembers\":10,\"tags\":[]}"))
                .andExpect(status().is2xxSuccessful()).andReturn().getResponse().getContentAsString());

        String postId = write(leader, "CREW_RECRUIT");
        mvc.perform(get("/api/posts/" + postId))
                .andExpect(jsonPath("$.crewId").value(Integer.parseInt(crewId)));

        // 다른 게시판 글에는 크루 번호가 없다
        String freeId = write(leader, "FREE");
        mvc.perform(get("/api/posts/" + freeId)).andExpect(jsonPath("$.crewId").doesNotExist());
    }

    @Test
    @DisplayName("크루가 없는 사람이 쓴 크루 모집 글에는 크루 번호가 없다")
    void recruitPostWithoutCrew() throws Exception {
        String writer = signup("recruitb");
        String postId = write(writer, "CREW_RECRUIT");
        mvc.perform(get("/api/posts/" + postId)).andExpect(jsonPath("$.crewId").doesNotExist());
    }
}
