package com.example.runkk.auth;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.http.MediaType;
import org.springframework.test.web.servlet.MockMvc;

/**
 * 이메일 인증 코드 확인 (POST /api/auth/verify-code), 비밀번호 찾기 (POST /api/auth/password-reset)
 * 메일 보내기 기능이 생기기 전까지는 설정에 적은 인증 코드 하나만 통과한다. 이 테스트에서는 123456으로 둔다.
 */
@SpringBootTest(properties = {
        "spring.datasource.url=jdbc:h2:mem:resettest;MODE=MySQL;DATABASE_TO_LOWER=TRUE;CASE_INSENSITIVE_IDENTIFIERS=TRUE",
        "spring.datasource.driver-class-name=org.h2.Driver",
        "spring.datasource.username=sa",
        "spring.datasource.password=",
        "spring.jpa.show-sql=false",
        "runkk.auth.verify-code=123456" })
@AutoConfigureMockMvc
class PasswordResetTest {

    @Autowired
    MockMvc mvc;

    private void signup(String email, String password) throws Exception {
        String body = """
                {"email":"%s","password":"%s","nickname":"%s","agreedTerms":["SERVICE","PRIVACY","LOCATION","AGE14"]}
                """.formatted(email, password, email.substring(0, email.indexOf('@')));
        mvc.perform(post("/api/auth/signup").contentType(MediaType.APPLICATION_JSON).content(body))
                .andExpect(status().isCreated());
    }

    private int login(String email, String password) throws Exception {
        String body = """
                {"email":"%s","password":"%s"}
                """.formatted(email, password);
        return mvc.perform(post("/api/auth/login").contentType(MediaType.APPLICATION_JSON).content(body))
                .andReturn().getResponse().getStatus();
    }

    private static String reset(String email, String code, String newPassword) {
        return """
                {"email":"%s","code":"%s","newPassword":"%s"}
                """.formatted(email, code, newPassword);
    }

    @Test
    @DisplayName("인증 코드가 맞으면 204, 틀리면 400")
    void verifiesCode() throws Exception {
        mvc.perform(post("/api/auth/verify-code").contentType(MediaType.APPLICATION_JSON)
                .content("{\"email\":\"new@runkk.app\",\"code\":\"123456\"}"))
                .andExpect(status().isNoContent());

        mvc.perform(post("/api/auth/verify-code").contentType(MediaType.APPLICATION_JSON)
                .content("{\"email\":\"new@runkk.app\",\"code\":\"111111\"}"))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.message").value("인증 코드가 맞지 않아요."));
    }

    @Test
    @DisplayName("인증 코드가 맞으면 비밀번호가 바뀌고, 새 비밀번호로만 로그인된다")
    void resetsPasswordWithRightCode() throws Exception {
        signup("reset1@runkk.app", "oldpass123");

        mvc.perform(post("/api/auth/password-reset").contentType(MediaType.APPLICATION_JSON)
                .content(reset("reset1@runkk.app", "123456", "newpass456")))
                .andExpect(status().isNoContent());

        assertThat(login("reset1@runkk.app", "newpass456")).isEqualTo(200);
        assertThat(login("reset1@runkk.app", "oldpass123")).isEqualTo(401);
    }

    @Test
    @DisplayName("인증 코드가 틀리면 400이고 비밀번호는 그대로다")
    void rejectsWrongCode() throws Exception {
        signup("reset2@runkk.app", "oldpass123");

        mvc.perform(post("/api/auth/password-reset").contentType(MediaType.APPLICATION_JSON)
                .content(reset("reset2@runkk.app", "000000", "newpass456")))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.message").value("인증 코드가 맞지 않아요."));

        assertThat(login("reset2@runkk.app", "oldpass123")).isEqualTo(200);
    }

    @Test
    @DisplayName("가입하지 않은 이메일이면 404")
    void rejectsUnknownEmail() throws Exception {
        mvc.perform(post("/api/auth/password-reset").contentType(MediaType.APPLICATION_JSON)
                .content(reset("nobody@runkk.app", "123456", "newpass456")))
                .andExpect(status().isNotFound())
                .andExpect(jsonPath("$.message").value("가입되지 않은 이메일이에요."));
    }

    @Test
    @DisplayName("새 비밀번호가 규칙(영문+숫자 8자 이상)에 안 맞으면 400")
    void rejectsWeakNewPassword() throws Exception {
        signup("reset3@runkk.app", "oldpass123");

        mvc.perform(post("/api/auth/password-reset").contentType(MediaType.APPLICATION_JSON)
                .content(reset("reset3@runkk.app", "123456", "short1")))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.fields.newPassword").exists());

        assertThat(login("reset3@runkk.app", "oldpass123")).isEqualTo(200);
    }
}
