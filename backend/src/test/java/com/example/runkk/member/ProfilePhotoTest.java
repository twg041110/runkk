package com.example.runkk.member;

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

/** 프로필 사진 주소는 우리 서버에 올린 사진("/uploads/파일이름")만 받는다 */
@SpringBootTest(properties = {
        "spring.datasource.url=jdbc:h2:mem:profilephototest;MODE=MySQL;DATABASE_TO_LOWER=TRUE;CASE_INSENSITIVE_IDENTIFIERS=TRUE",
        "spring.datasource.driver-class-name=org.h2.Driver",
        "spring.datasource.username=sa",
        "spring.datasource.password=",
        "spring.jpa.show-sql=false" })
@AutoConfigureMockMvc
class ProfilePhotoTest {

    private static final Pattern TOKEN = Pattern.compile("\"accessToken\":\"([^\"]+)\"");

    @Autowired
    MockMvc mvc;

    private String signup(String name) throws Exception {
        String res = mvc.perform(post("/api/auth/signup").contentType(MediaType.APPLICATION_JSON).content("""
                {"email":"%s@runkk.app","password":"photo1234","nickname":"%s","agreedTerms":["SERVICE","PRIVACY","LOCATION","AGE14"]}
                """.formatted(name, name))).andReturn().getResponse().getContentAsString();
        Matcher m = TOKEN.matcher(res);
        m.find();
        return "Bearer " + m.group(1);
    }

    private org.springframework.test.web.servlet.ResultActions setPhoto(String token, String url) throws Exception {
        return mvc.perform(patch("/api/members/me").header("Authorization", token)
                .contentType(MediaType.APPLICATION_JSON).content("{\"profileImageUrl\":\"" + url + "\"}"));
    }

    @Test
    @DisplayName("서버에 올린 사진 주소는 받고, 빈 글자를 보내면 사진을 뺀다")
    void acceptsUploadedPhotoAndClears() throws Exception {
        String token = signup("photoa");
        setPhoto(token, "/uploads/abc-123.jpg").andExpect(status().isOk())
                .andExpect(jsonPath("$.profileImageUrl").value("/uploads/abc-123.jpg"));
        setPhoto(token, "").andExpect(status().isOk()).andExpect(jsonPath("$.profileImageUrl").doesNotExist());
    }

    @Test
    @DisplayName("바깥 주소나 다른 경로는 거절한다")
    void rejectsOutsideAddress() throws Exception {
        String token = signup("photob");
        setPhoto(token, "https://example.com/a.jpg").andExpect(status().isBadRequest());
        setPhoto(token, "/uploads/../api/ping").andExpect(status().isBadRequest());
        setPhoto(token, "//example.com/uploads/a.jpg").andExpect(status().isBadRequest());
    }
}
