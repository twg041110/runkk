package com.example.runkk;

import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.delete;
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

/**
 * 전체 검사에서 고친 것들: 탈퇴할 때 크루 · 친구 정리, 말이 안 되는 기록 거절, 로그인 시도 제한,
 * 차단한 사람의 코스 후기 숨기기, 시험용 주소 없애기
 */
@SpringBootTest(properties = {
        "spring.datasource.url=jdbc:h2:mem:auditfixestest;MODE=MySQL;DATABASE_TO_LOWER=TRUE;CASE_INSENSITIVE_IDENTIFIERS=TRUE",
        "spring.datasource.driver-class-name=org.h2.Driver",
        "spring.datasource.username=sa",
        "spring.datasource.password=",
        "spring.jpa.show-sql=false" })
@AutoConfigureMockMvc
class AuditFixesTest {

    private static final Pattern TOKEN = Pattern.compile("\"accessToken\":\"([^\"]+)\"");
    private static final Pattern CREW_ID = Pattern.compile("\"crewId\":([0-9]+)");
    private static final Pattern MEMBER_ID = Pattern.compile("\"memberId\":([0-9]+)");
    private static final Pattern FRIENDSHIP_ID = Pattern.compile("\"friendshipId\":([0-9]+)");
    private static final Pattern COURSE_ID = Pattern.compile("\"courseId\":([0-9]+)");

    @Autowired
    MockMvc mvc;

    @Autowired
    com.example.runkk.run.RunRepositories.RunRecordRepository runRecords;

    private String signup(String name) throws Exception {
        String res = mvc.perform(post("/api/auth/signup").contentType(MediaType.APPLICATION_JSON).content("""
                {"email":"%s@runkk.app","password":"audit1234","nickname":"%s","agreedTerms":["SERVICE","PRIVACY","LOCATION","AGE14"]}
                """.formatted(name, name))).andReturn().getResponse().getContentAsString();
        Matcher m = TOKEN.matcher(res);
        m.find();
        return "Bearer " + m.group(1);
    }

    private String first(Pattern p, String body) {
        Matcher m = p.matcher(body);
        if (!m.find()) {
            throw new IllegalStateException("값을 찾지 못했어요: " + body);
        }
        return m.group(1);
    }

    private String myId(String token) throws Exception {
        return first(MEMBER_ID, mvc.perform(get("/api/members/me").header("Authorization", token))
                .andReturn().getResponse().getContentAsString());
    }

    private void run(String token, String distanceKm, int durationSec, int day) throws Exception {
        mvc.perform(post("/api/runs").header("Authorization", token).contentType(MediaType.APPLICATION_JSON)
                .content("{\"distanceKm\":%s,\"durationSec\":%d,\"startedAt\":\"2026-11-0%dT07:00:00\"}"
                        .formatted(distanceKm, durationSec, day)))
                .andExpect(status().is2xxSuccessful());
    }

    /** 크루 가입 조건(1km 이상 러닝 5번)을 채우고 가입 */
    private void join(String token, String crewId) throws Exception {
        for (int i = 1; i <= 5; i++) {
            run(token, "2.0", 720, i);
        }
        mvc.perform(post("/api/crews/" + crewId + "/join").header("Authorization", token))
                .andExpect(status().is2xxSuccessful());
    }

    private String createCrew(String leader, String name) throws Exception {
        return first(CREW_ID, mvc.perform(post("/api/crews").header("Authorization", leader)
                .contentType(MediaType.APPLICATION_JSON)
                .content("{\"name\":\"" + name
                        + "\",\"region\":\"서울 송파구\",\"joinType\":\"AUTO\",\"maxMembers\":10,\"tags\":[]}"))
                .andExpect(status().is2xxSuccessful()).andReturn().getResponse().getContentAsString());
    }

    @Test
    @DisplayName("크루장이 탈퇴하면 먼저 가입한 멤버가 크루장이 된다")
    void leaderWithdrawHandsOver() throws Exception {
        String leader = signup("auditla");
        String member = signup("auditlb");
        String crewId = createCrew(leader, "탈퇴넘김크루");
        join(member, crewId);

        mvc.perform(delete("/api/members/me").header("Authorization", leader)).andExpect(status().is2xxSuccessful());

        mvc.perform(get("/api/crews/" + crewId + "/members").header("Authorization", member))
                .andExpect(jsonPath("$.length()").value(1))
                .andExpect(jsonPath("$[0].member.nickname").value("auditlb"))
                .andExpect(jsonPath("$[0].role").value("LEADER"));
    }

    @Test
    @DisplayName("혼자 있는 크루의 크루장이 탈퇴하면 크루가 없어진다")
    void loneLeaderWithdrawDisbands() throws Exception {
        String leader = signup("auditlc");
        String crewId = createCrew(leader, "탈퇴해체크루");

        mvc.perform(delete("/api/members/me").header("Authorization", leader)).andExpect(status().is2xxSuccessful());

        mvc.perform(get("/api/crews/" + crewId)).andExpect(status().isNotFound());
    }

    @Test
    @DisplayName("탈퇴하면 친구 목록에서도 사라진다")
    void withdrawRemovesFriendship() throws Exception {
        String a = signup("auditfa");
        String b = signup("auditfb");
        String friendshipId = first(FRIENDSHIP_ID, mvc.perform(post("/api/friends/requests").header("Authorization", a)
                .contentType(MediaType.APPLICATION_JSON).content("{\"memberId\":" + myId(b) + "}"))
                .andExpect(status().is2xxSuccessful()).andReturn().getResponse().getContentAsString());
        mvc.perform(patch("/api/friends/requests/" + friendshipId + "/accept").header("Authorization", b))
                .andExpect(status().is2xxSuccessful());
        mvc.perform(get("/api/friends").header("Authorization", a)).andExpect(jsonPath("$.length()").value(1));

        mvc.perform(delete("/api/members/me").header("Authorization", b)).andExpect(status().is2xxSuccessful());

        mvc.perform(get("/api/friends").header("Authorization", a)).andExpect(jsonPath("$.length()").value(0));
    }

    @Test
    @DisplayName("1km를 30초보다 빨리 달린 기록은 저장하지 않는다")
    void rejectsImpossibleRun() throws Exception {
        String token = signup("auditra");
        // 10km를 4분에 (1km 24초)
        mvc.perform(post("/api/runs").header("Authorization", token).contentType(MediaType.APPLICATION_JSON)
                .content("{\"distanceKm\":10.0,\"durationSec\":240,\"startedAt\":\"2026-11-01T07:00:00\"}"))
                .andExpect(status().isBadRequest());
        // 10km를 40분에 (1km 4분)은 된다
        run(token, "10.0", 2400, 1);
    }

    @Test
    @DisplayName("탈퇴하면 러닝 기록이 지워지고, 기록을 붙인 글은 남는다")
    void withdrawDeletesRuns() throws Exception {
        String token = signup("auditwd");
        String reader = signup("auditwr");
        String runBody = mvc.perform(post("/api/runs").header("Authorization", token)
                .contentType(MediaType.APPLICATION_JSON)
                .content("{\"distanceKm\":3.0,\"durationSec\":1200,\"startedAt\":\"2026-11-02T07:00:00\","
                        + "\"routePoints\":[{\"lat\":37.5,\"lng\":127.0,\"recordedAt\":\"2026-11-02T07:00:00\"}]}"))
                .andExpect(status().is2xxSuccessful()).andReturn().getResponse().getContentAsString();
        String recordId = first(Pattern.compile("\"recordId\":([0-9]+)"), runBody);
        String postId = first(Pattern.compile("\"postId\":([0-9]+)"), mvc.perform(post("/api/posts")
                .header("Authorization", token).contentType(MediaType.APPLICATION_JSON)
                .content("{\"boardType\":\"FREE\",\"title\":\"탈퇴 전 글\",\"content\":\"기록 첨부\",\"recordId\":" + recordId + "}"))
                .andExpect(status().is2xxSuccessful()).andReturn().getResponse().getContentAsString());
        long before = runRecords.count();

        mvc.perform(delete("/api/members/me").header("Authorization", token)).andExpect(status().is2xxSuccessful());

        org.junit.jupiter.api.Assertions.assertEquals(before - 1, runRecords.count());
        org.junit.jupiter.api.Assertions.assertFalse(runRecords.existsById(Long.valueOf(recordId)));
        mvc.perform(get("/api/posts/" + postId).header("Authorization", reader)).andExpect(status().isOk());
    }

    @Test
    @DisplayName("서로 다른 4명에게 신고된 글은 목록에서 빠지고 쓴 사람만 열 수 있다")
    void hidesPostAfterFourReports() throws Exception {
        String writer = signup("auditrw");
        String postId = first(Pattern.compile("\"postId\":([0-9]+)"), mvc.perform(post("/api/posts")
                .header("Authorization", writer).contentType(MediaType.APPLICATION_JSON)
                .content("{\"boardType\":\"FREE\",\"title\":\"신고숨김확인글\",\"content\":\"내용\"}"))
                .andExpect(status().is2xxSuccessful()).andReturn().getResponse().getContentAsString());
        String report = "{\"targetType\":\"POST\",\"targetId\":" + postId + ",\"reason\":\"스팸이에요\"}";
        String last = null;
        for (int i = 1; i <= 4; i++) {
            if (i == 4) {
                // 3명까지는 그대로 보인다
                mvc.perform(get("/api/posts?keyword=신고숨김확인글")).andExpect(jsonPath("$.content.length()").value(1));
            }
            last = signup("auditr" + i);
            mvc.perform(post("/api/reports").header("Authorization", last).contentType(MediaType.APPLICATION_JSON)
                    .content(report)).andExpect(status().is2xxSuccessful());
        }
        mvc.perform(get("/api/posts?keyword=신고숨김확인글")).andExpect(jsonPath("$.content.length()").value(0));
        mvc.perform(get("/api/posts/" + postId).header("Authorization", last)).andExpect(status().isNotFound());
        mvc.perform(get("/api/posts/" + postId).header("Authorization", writer)).andExpect(status().isOk());
    }

    @Test
    @DisplayName("같은 곳에서 같은 이메일로 10번 틀리면 맞는 비밀번호로도 잠깐 로그인이 막힌다")
    void locksLoginAfterManyFails() throws Exception {
        signup("auditlg");
        String wrong = "{\"email\":\"auditlg@runkk.app\",\"password\":\"wrong1234\"}";
        for (int i = 0; i < 10; i++) {
            mvc.perform(post("/api/auth/login").contentType(MediaType.APPLICATION_JSON).content(wrong))
                    .andExpect(status().isUnauthorized());
        }
        mvc.perform(post("/api/auth/login").contentType(MediaType.APPLICATION_JSON)
                .content("{\"email\":\"auditlg@runkk.app\",\"password\":\"audit1234\"}"))
                .andExpect(status().isTooManyRequests());
        // 다른 곳(IP)에서는 맞는 비밀번호로 로그인된다 (남이 일부러 틀려서 내 계정을 잠글 수 없게)
        mvc.perform(post("/api/auth/login").contentType(MediaType.APPLICATION_JSON)
                .with(request -> {
                    request.setRemoteAddr("10.9.8.7");
                    return request;
                })
                .content("{\"email\":\"auditlg@runkk.app\",\"password\":\"audit1234\"}"))
                .andExpect(status().isOk());
    }

    @Test
    @DisplayName("내가 차단한 사람의 코스 후기는 목록에 안 보인다")
    void hidesBlockedReviews() throws Exception {
        String me = signup("auditba");
        String other = signup("auditbb");
        String courseId = first(COURSE_ID, mvc.perform(get("/api/courses?size=1"))
                .andReturn().getResponse().getContentAsString());
        mvc.perform(post("/api/courses/" + courseId + "/reviews").header("Authorization", other)
                .contentType(MediaType.APPLICATION_JSON).content("{\"rating\":5,\"content\":\"좋아요\"}"))
                .andExpect(status().is2xxSuccessful());
        mvc.perform(get("/api/courses/" + courseId + "/reviews").header("Authorization", me))
                .andExpect(jsonPath("$.content.length()").value(1));

        mvc.perform(post("/api/blocks/" + myId(other)).header("Authorization", me))
                .andExpect(status().is2xxSuccessful());

        mvc.perform(get("/api/courses/" + courseId + "/reviews").header("Authorization", me))
                .andExpect(jsonPath("$.content.length()").value(0));
    }

    @Test
    @DisplayName("시험용 주소(/api/test-db)는 없앴다")
    void testDbEndpointIsGone() throws Exception {
        mvc.perform(get("/api/test-db")).andExpect(status().is4xxClientError());
    }
}
