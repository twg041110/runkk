package com.example.runkk.member;

import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.delete;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.multipart;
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
import org.springframework.mock.web.MockMultipartFile;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.ResultActions;

/**
 * 프로필 사진: PATCH /api/members/me 의 profileImageUrl
 * - 서버에 올린 사진(/uploads/…)이나 빈 글자(기본 이미지)만 받는다
 * - 바꾸거나 지우거나 탈퇴하면 옛 사진 파일도 지운다 (글이나 다른 회원이 같은 사진을 쓰면 남긴다)
 */
@SpringBootTest(properties = {
        "spring.datasource.url=jdbc:h2:mem:profilephototest;MODE=MySQL;DATABASE_TO_LOWER=TRUE;CASE_INSENSITIVE_IDENTIFIERS=TRUE",
        "spring.datasource.driver-class-name=org.h2.Driver",
        "spring.datasource.username=sa",
        "spring.datasource.password=",
        "spring.jpa.show-sql=false",
        "runkk.upload.dir=build/test-uploads" })
@AutoConfigureMockMvc
class ProfilePhotoTest {

    private static final Pattern TOKEN = Pattern.compile("\"accessToken\":\"([^\"]+)\"");
    private static final Pattern URL = Pattern.compile("\"url\":\"([^\"]+)\"");
    private static final byte[] JPG = { (byte) 0xFF, (byte) 0xD8, (byte) 0xFF, (byte) 0xE0, 1, 2, 3, 4 };

    @Autowired
    MockMvc mvc;

    private static int seq; // 테스트마다 객체가 새로 생겨서, 이메일이 겹치지 않게 static

    private String signup() throws Exception {
        seq++;
        String res = mvc.perform(post("/api/auth/signup").contentType(MediaType.APPLICATION_JSON).content("""
                {"email":"face%d@runkk.app","password":"face1234","nickname":"face%d","agreedTerms":["SERVICE","PRIVACY","LOCATION","AGE14"]}
                """.formatted(seq, seq))).andReturn().getResponse().getContentAsString();
        Matcher m = TOKEN.matcher(res);
        m.find();
        return m.group(1);
    }

    private String upload(String token) throws Exception {
        String res = mvc.perform(multipart("/api/uploads").file(new MockMultipartFile("file", "a.jpg", "image/jpeg", JPG))
                .header("Authorization", "Bearer " + token))
                .andExpect(status().isOk()).andReturn().getResponse().getContentAsString();
        Matcher m = URL.matcher(res);
        m.find();
        return m.group(1);
    }

    private ResultActions setPhoto(String token, String url) throws Exception {
        return mvc.perform(patch("/api/members/me").header("Authorization", "Bearer " + token)
                .contentType(MediaType.APPLICATION_JSON).content("{\"profileImageUrl\":\"%s\"}".formatted(url)));
    }

    @Test
    @DisplayName("올린 사진을 프로필 사진으로 정하면 내 정보에 나오고, 바꾸면 옛 사진 파일은 지운다")
    void setAndChange() throws Exception {
        String token = signup();
        String first = upload(token);
        String second = upload(token);

        setPhoto(token, first).andExpect(status().isOk()).andExpect(jsonPath("$.profileImageUrl").value(first));
        setPhoto(token, second).andExpect(status().isOk()).andExpect(jsonPath("$.profileImageUrl").value(second));

        mvc.perform(get(first)).andExpect(status().isNotFound());
        mvc.perform(get(second)).andExpect(status().isOk());
    }

    @Test
    @DisplayName("빈 글자를 보내면 기본 이미지(null)로 돌아가고 사진 파일도 지운다")
    void clear() throws Exception {
        String token = signup();
        String photo = upload(token);
        setPhoto(token, photo).andExpect(status().isOk());

        setPhoto(token, "").andExpect(status().isOk()).andExpect(jsonPath("$.profileImageUrl").isEmpty());
        mvc.perform(get(photo)).andExpect(status().isNotFound());
    }

    @Test
    @DisplayName("서버에 올린 사진이 아닌 주소(다른 사이트 등)는 400")
    void rejectsOtherUrls() throws Exception {
        String token = signup();
        setPhoto(token, "https://example.com/a.jpg").andExpect(status().isBadRequest());
        setPhoto(token, "/uploads/../application.yaml").andExpect(status().isBadRequest());
    }

    @Test
    @DisplayName("글이 같은 사진을 쓰고 있으면, 프로필 사진을 바꿔도 파일은 남는다")
    void keepsFileUsedByPost() throws Exception {
        String token = signup();
        String shared = upload(token);
        mvc.perform(post("/api/posts").header("Authorization", "Bearer " + token).contentType(MediaType.APPLICATION_JSON)
                .content("{\"boardType\":\"FREE\",\"title\":\"사진 글\",\"content\":\"내용\",\"imageUrls\":[\"%s\"]}"
                        .formatted(shared)))
                .andExpect(status().isCreated());
        setPhoto(token, shared).andExpect(status().isOk());

        setPhoto(token, "").andExpect(status().isOk());
        mvc.perform(get(shared)).andExpect(status().isOk());
    }

    @Test
    @DisplayName("프로필 사진으로 쓰는 사진을 글에 붙였다가 글을 지워도, 파일은 남는다")
    void keepsFileUsedByProfile() throws Exception {
        String token = signup();
        String shared = upload(token);
        setPhoto(token, shared).andExpect(status().isOk());
        String res = mvc.perform(post("/api/posts").header("Authorization", "Bearer " + token)
                .contentType(MediaType.APPLICATION_JSON)
                .content("{\"boardType\":\"FREE\",\"title\":\"사진 글\",\"content\":\"내용\",\"imageUrls\":[\"%s\"]}"
                        .formatted(shared)))
                .andExpect(status().isCreated()).andReturn().getResponse().getContentAsString();
        Matcher m = Pattern.compile("\"postId\":(\\d+)").matcher(res);
        m.find();

        mvc.perform(delete("/api/posts/" + m.group(1)).header("Authorization", "Bearer " + token))
                .andExpect(status().is2xxSuccessful());
        mvc.perform(get(shared)).andExpect(status().isOk());
    }

    @Test
    @DisplayName("회원 탈퇴하면 프로필 사진 파일도 지운다")
    void deletesOnWithdraw() throws Exception {
        String token = signup();
        String photo = upload(token);
        setPhoto(token, photo).andExpect(status().isOk());

        mvc.perform(delete("/api/members/me").header("Authorization", "Bearer " + token)
                .contentType(MediaType.APPLICATION_JSON).content("{}"))
                .andExpect(status().is2xxSuccessful());
        mvc.perform(get(photo)).andExpect(status().isNotFound());
    }
}
