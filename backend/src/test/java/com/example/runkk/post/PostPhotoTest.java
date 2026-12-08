package com.example.runkk.post;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.delete;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.multipart;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.content;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.header;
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

/**
 * 글 사진 올리기 (POST /api/uploads) · 보기 (GET /uploads/{파일}) · 글을 지우거나 사진을 빼면 파일도 지우기
 */
@SpringBootTest(properties = {
        "spring.datasource.url=jdbc:h2:mem:phototest;MODE=MySQL;DATABASE_TO_LOWER=TRUE;CASE_INSENSITIVE_IDENTIFIERS=TRUE",
        "spring.datasource.driver-class-name=org.h2.Driver",
        "spring.datasource.username=sa",
        "spring.datasource.password=",
        "spring.jpa.show-sql=false",
        "runkk.upload.dir=build/test-uploads" })
@AutoConfigureMockMvc
class PostPhotoTest {

    private static final Pattern TOKEN = Pattern.compile("\"accessToken\":\"([^\"]+)\"");
    private static final Pattern POST_ID = Pattern.compile("\"postId\":(\\d+)");
    private static final Pattern URL = Pattern.compile("\"url\":\"([^\"]+)\"");

    /** 진짜 JPG · PNG 파일의 맨 앞 글자들 (서버는 이걸 보고 사진인지 알아봐요) */
    private static final byte[] JPG = { (byte) 0xFF, (byte) 0xD8, (byte) 0xFF, (byte) 0xE0, 1, 2, 3, 4 };
    private static final byte[] PNG = { (byte) 0x89, 'P', 'N', 'G', '\r', '\n', 0x1A, '\n', 5, 6 };

    @Autowired
    MockMvc mvc;

    private static int seq; // 테스트마다 객체가 새로 생겨서, 이메일이 겹치지 않게 static

    private String signup() throws Exception {
        seq++;
        String res = mvc.perform(post("/api/auth/signup").contentType(MediaType.APPLICATION_JSON).content("""
                {"email":"photo%d@runkk.app","password":"photo1234","nickname":"photo%d","agreedTerms":["SERVICE","PRIVACY","LOCATION","AGE14"]}
                """.formatted(seq, seq))).andReturn().getResponse().getContentAsString();
        Matcher m = TOKEN.matcher(res);
        m.find();
        return m.group(1);
    }

    /** 사진을 올리고 서버가 준 주소("/uploads/…")를 돌려준다 */
    private String upload(String token, byte[] bytes, String name) throws Exception {
        String res = mvc.perform(multipart("/api/uploads").file(new MockMultipartFile("file", name, "image/jpeg", bytes))
                .header("Authorization", "Bearer " + token))
                .andExpect(status().isOk()).andReturn().getResponse().getContentAsString();
        Matcher m = URL.matcher(res);
        m.find();
        return m.group(1);
    }

    private long write(String token, String imageUrls) throws Exception {
        String res = mvc.perform(post("/api/posts").header("Authorization", "Bearer " + token)
                .contentType(MediaType.APPLICATION_JSON)
                .content("{\"boardType\":\"FREE\",\"title\":\"사진 글\",\"content\":\"내용\",\"imageUrls\":[%s]}"
                        .formatted(imageUrls)))
                .andExpect(status().isCreated()).andReturn().getResponse().getContentAsString();
        Matcher m = POST_ID.matcher(res);
        m.find();
        return Long.parseLong(m.group(1));
    }

    @Test
    @DisplayName("JPG · PNG를 올리면 /uploads/ 주소를 주고, 그 주소로 로그인 없이 같은 파일을 받을 수 있다")
    void uploadAndView() throws Exception {
        String token = signup();
        String jpg = upload(token, JPG, "a.jpg");
        String png = upload(token, PNG, "b.png");
        assertThat(jpg).matches("/uploads/[0-9a-f-]{36}\\.jpg");
        assertThat(png).matches("/uploads/[0-9a-f-]{36}\\.png");

        mvc.perform(get(jpg)).andExpect(status().isOk())
                .andExpect(header().string("Content-Type", "image/jpeg"))
                .andExpect(content().bytes(JPG));
        mvc.perform(get(png)).andExpect(status().isOk())
                .andExpect(header().string("Content-Type", "image/png"));
    }

    @Test
    @DisplayName("사진이 아닌 파일 · 빈 파일은 400, 로그인 안 하면 401, 없는 파일 · 이상한 이름은 404")
    void rejectsBadInput() throws Exception {
        String token = signup();
        mvc.perform(multipart("/api/uploads").file(new MockMultipartFile("file", "a.jpg", "image/jpeg",
                "<script>".getBytes())).header("Authorization", "Bearer " + token))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.message").value("사진(JPG · PNG)만 올릴 수 있어요."));
        mvc.perform(multipart("/api/uploads").file(new MockMultipartFile("file", "a.jpg", "image/jpeg", new byte[0]))
                .header("Authorization", "Bearer " + token))
                .andExpect(status().isBadRequest());
        mvc.perform(multipart("/api/uploads").file(new MockMultipartFile("file", "a.jpg", "image/jpeg", JPG)))
                .andExpect(status().isUnauthorized());

        mvc.perform(get("/uploads/00000000-0000-0000-0000-000000000000.jpg")).andExpect(status().isNotFound());
        mvc.perform(get("/uploads/application.yaml")).andExpect(status().isNotFound());
    }

    @Test
    @DisplayName("10MB가 넘는 사진은 400")
    void rejectsTooLarge() throws Exception {
        String token = signup();
        byte[] big = new byte[10 * 1024 * 1024 + 1];
        System.arraycopy(JPG, 0, big, 0, JPG.length);
        mvc.perform(multipart("/api/uploads").file(new MockMultipartFile("file", "big.jpg", "image/jpeg", big))
                .header("Authorization", "Bearer " + token))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.message").value("사진은 한 장에 10MB까지 올릴 수 있어요."));
    }

    @Test
    @DisplayName("글 수정에서 뺀 사진 · 지운 글의 사진은 파일도 지운다. 남긴 사진은 그대로")
    void deletesFilesWithPost() throws Exception {
        String token = signup();
        String keep = upload(token, JPG, "keep.jpg");
        String drop = upload(token, JPG, "drop.jpg");
        long postId = write(token, "\"%s\",\"%s\"".formatted(keep, drop));
        mvc.perform(get("/api/posts/" + postId)).andExpect(jsonPath("$.imageUrls[0]").value(keep))
                .andExpect(jsonPath("$.imageUrls[1]").value(drop));

        mvc.perform(put("/api/posts/" + postId).header("Authorization", "Bearer " + token)
                .contentType(MediaType.APPLICATION_JSON)
                .content("{\"boardType\":\"FREE\",\"title\":\"사진 글\",\"content\":\"내용\",\"imageUrls\":[\"%s\"]}"
                        .formatted(keep)))
                .andExpect(status().isOk());
        mvc.perform(get(drop)).andExpect(status().isNotFound());
        mvc.perform(get(keep)).andExpect(status().isOk());

        mvc.perform(delete("/api/posts/" + postId).header("Authorization", "Bearer " + token))
                .andExpect(status().is2xxSuccessful());
        mvc.perform(get(keep)).andExpect(status().isNotFound());
    }

    @Test
    @DisplayName("다른 글도 같은 사진을 쓰고 있으면, 한 글을 지워도 파일은 남는다")
    void keepsSharedFile() throws Exception {
        String token = signup();
        String shared = upload(token, JPG, "shared.jpg");
        long first = write(token, "\"%s\"".formatted(shared));
        write(token, "\"%s\"".formatted(shared));
        mvc.perform(delete("/api/posts/" + first).header("Authorization", "Bearer " + token))
                .andExpect(status().is2xxSuccessful());
        mvc.perform(get(shared)).andExpect(status().isOk());
    }

    @Test
    @DisplayName("글 사진으로 바깥 주소나 다른 경로를 넣으면 거절한다")
    void rejectsOutsidePhotoAddress() throws Exception {
        String token = signup();
        for (String url : new String[] { "https://example.com/a.jpg", "/uploads/../api/ping", "/api/ping" }) {
            mvc.perform(post("/api/posts").header("Authorization", "Bearer " + token)
                    .contentType(MediaType.APPLICATION_JSON)
                    .content("{\"boardType\":\"FREE\",\"title\":\"사진 글\",\"content\":\"내용\",\"imageUrls\":[\"%s\"]}"
                            .formatted(url)))
                    .andExpect(status().isBadRequest());
        }
    }
}
