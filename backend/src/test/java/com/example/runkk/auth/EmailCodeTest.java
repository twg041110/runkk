package com.example.runkk.auth;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.clearInvocations;
import static org.mockito.Mockito.doThrow;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.reset;
import static org.mockito.Mockito.verify;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import java.time.Clock;
import java.time.Duration;
import java.time.Instant;
import java.time.ZoneId;
import java.util.regex.Matcher;
import java.util.regex.Pattern;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.mockito.ArgumentCaptor;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.test.context.TestConfiguration;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Import;
import org.springframework.http.MediaType;
import org.springframework.mail.MailSendException;
import org.springframework.mail.SimpleMailMessage;
import org.springframework.mail.javamail.JavaMailSender;
import org.springframework.test.context.bean.override.mockito.MockitoBean;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.ResultActions;

/**
 * 이메일 인증 코드 메일 (메일 설정이 켜진 서버)
 * - POST /api/auth/send-code 로 무작위 6자리 코드를 메일로 보낸다 (메일 보내기는 가짜로 바꿔서 확인)
 * - 코드는 5분 동안, 5번까지 맞혀 볼 수 있다. 다시 받기는 1분 간격, 하루 10번까지
 * - 인증한 이메일만 회원가입 · 비밀번호 바꾸기를 할 수 있다
 * 시간은 테스트용 시계(TestClock)를 앞으로 돌려서 확인한다.
 */
@SpringBootTest(properties = {
        "spring.datasource.url=jdbc:h2:mem:emailcodetest;MODE=MySQL;DATABASE_TO_LOWER=TRUE;CASE_INSENSITIVE_IDENTIFIERS=TRUE",
        "spring.datasource.driver-class-name=org.h2.Driver",
        "spring.datasource.username=sa",
        "spring.datasource.password=",
        "spring.jpa.show-sql=false",
        "spring.mail.username=runkk.sender@gmail.com" })
@AutoConfigureMockMvc
@Import(EmailCodeTest.ClockConfig.class)
class EmailCodeTest {

    /** 테스트에서 시간을 앞으로 돌릴 수 있는 시계 */
    static class TestClock extends Clock {
        Instant now = Instant.parse("2026-12-08T03:00:00Z");

        @Override
        public ZoneId getZone() {
            return ZoneId.of("Asia/Seoul");
        }

        @Override
        public Clock withZone(ZoneId zone) {
            return this;
        }

        @Override
        public Instant instant() {
            return now;
        }

        void plus(Duration d) {
            now = now.plus(d);
        }
    }

    @TestConfiguration
    static class ClockConfig {
        @Bean
        TestClock testClock() {
            return new TestClock();
        }
    }

    private static final Pattern CODE = Pattern.compile("(\\d{6})");

    @Autowired
    MockMvc mvc;

    @Autowired
    TestClock clock;

    @MockitoBean
    JavaMailSender mail;

    private static int seq; // 테스트마다 객체가 새로 생겨서, 이메일이 겹치지 않게 static

    @BeforeEach
    void setUp() {
        reset(mail);
        clock.plus(Duration.ofDays(1)); // 테스트마다 하루를 넘겨서 "하루 10번" 셈이 섞이지 않게
    }

    private static String newEmail() {
        seq++;
        return "code" + seq + "@runkk.app";
    }

    private ResultActions send(String email, String purpose) throws Exception {
        return mvc.perform(post("/api/auth/send-code").contentType(MediaType.APPLICATION_JSON)
                .content("{\"email\":\"%s\",\"purpose\":\"%s\"}".formatted(email, purpose)));
    }

    private ResultActions verifyCode(String email, String code) throws Exception {
        return mvc.perform(post("/api/auth/verify-code").contentType(MediaType.APPLICATION_JSON)
                .content("{\"email\":\"%s\",\"code\":\"%s\"}".formatted(email, code)));
    }

    private ResultActions signup(String email) throws Exception {
        return mvc.perform(post("/api/auth/signup").contentType(MediaType.APPLICATION_JSON).content("""
                {"email":"%s","password":"abcd1234","nickname":"%s","agreedTerms":["SERVICE","PRIVACY","LOCATION","AGE14"]}
                """.formatted(email, email.substring(0, email.indexOf('@')))));
    }

    /** 가장 최근에 보낸 메일 */
    private SimpleMailMessage lastMail() {
        ArgumentCaptor<SimpleMailMessage> sent = ArgumentCaptor.forClass(SimpleMailMessage.class);
        verify(mail, org.mockito.Mockito.atLeastOnce()).send(sent.capture());
        return sent.getValue();
    }

    private String lastCode() {
        Matcher m = CODE.matcher(lastMail().getText());
        assertThat(m.find()).isTrue();
        return m.group(1);
    }

    /** 코드 받기 → 맞히기 → 회원가입까지 */
    private void signupVerified(String email) throws Exception {
        send(email, "SIGNUP").andExpect(status().isNoContent());
        verifyCode(email, lastCode()).andExpect(status().isNoContent());
        signup(email).andExpect(status().isCreated());
    }

    @Test
    @DisplayName("코드 받기: 그 이메일로 6자리 코드 메일을 보낸다 (보내는 사람 · 제목 · 내용)")
    void sendsCodeMail() throws Exception {
        String email = newEmail();
        send(email, "SIGNUP").andExpect(status().isNoContent());

        SimpleMailMessage m = lastMail();
        String code = lastCode();
        assertThat(m.getTo()).containsExactly(email);
        assertThat(m.getFrom()).contains("runkk.sender@gmail.com");
        assertThat(m.getSubject()).isEqualTo("[런크크] 인증 코드: " + code);
        assertThat(m.getText()).contains(code).contains("5분");
    }

    @Test
    @DisplayName("인증하지 않은 이메일로는 가입이 안 되고, 코드를 맞히면 가입된다")
    void signupNeedsVerifiedEmail() throws Exception {
        String email = newEmail();
        signup(email).andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.message").value("이메일 인증을 먼저 해 주세요."));

        send(email, "SIGNUP").andExpect(status().isNoContent());
        String code = lastCode();
        String wrong = code.equals("000000") ? "111111" : "000000";
        verifyCode(email, wrong).andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.message").value("인증 코드가 맞지 않아요."));
        verifyCode(email, code).andExpect(status().isNoContent());
        signup(email).andExpect(status().isCreated());
    }

    @Test
    @DisplayName("다른 이메일의 코드로는 인증이 안 된다")
    void codeBelongsToEmail() throws Exception {
        String a = newEmail();
        String b = newEmail();
        send(a, "SIGNUP").andExpect(status().isNoContent());
        String codeA = lastCode();
        verifyCode(b, codeA).andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.message").value("인증 코드를 먼저 받아 주세요."));
    }

    @Test
    @DisplayName("5분이 지나면 코드가 만료된다")
    void codeExpiresAfterFiveMinutes() throws Exception {
        String email = newEmail();
        send(email, "SIGNUP").andExpect(status().isNoContent());
        String code = lastCode();
        clock.plus(Duration.ofMinutes(5).plusSeconds(1));
        verifyCode(email, code).andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.message").value("인증 코드가 만료됐어요. 다시 받아 주세요."));
    }

    @Test
    @DisplayName("5번 틀리면 맞는 코드도 안 되고, 다시 받아야 한다")
    void locksAfterFiveWrongTries() throws Exception {
        String email = newEmail();
        send(email, "SIGNUP").andExpect(status().isNoContent());
        String code = lastCode();
        String wrong = code.equals("000000") ? "111111" : "000000";
        for (int i = 0; i < 5; i++) {
            verifyCode(email, wrong).andExpect(status().isBadRequest());
        }
        verifyCode(email, code).andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.message").value("틀린 횟수가 많아요. 인증 코드를 다시 받아 주세요."));

        clock.plus(Duration.ofMinutes(1));
        send(email, "SIGNUP").andExpect(status().isNoContent());
        verifyCode(email, lastCode()).andExpect(status().isNoContent());
    }

    @Test
    @DisplayName("다시 받기는 1분 간격, 하루 10번까지")
    void limitsResend() throws Exception {
        String email = newEmail();
        send(email, "SIGNUP").andExpect(status().isNoContent());
        send(email, "SIGNUP").andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.message").value("인증 코드는 1분 뒤에 다시 받을 수 있어요."));

        for (int i = 2; i <= 10; i++) {
            clock.plus(Duration.ofSeconds(61));
            send(email, "SIGNUP").andExpect(status().isNoContent());
        }
        clock.plus(Duration.ofSeconds(61));
        send(email, "SIGNUP").andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.message").value("오늘은 인증 코드를 더 받을 수 없어요. 내일 다시 시도해 주세요."));
    }

    @Test
    @DisplayName("가입용은 이미 가입한 이메일이면 409, 비밀번호 찾기용은 가입 안 한 이메일이면 404 (메일은 안 보냄)")
    void checksPurpose() throws Exception {
        String member = newEmail();
        signupVerified(member);
        clearInvocations(mail);

        send(member, "SIGNUP").andExpect(status().isConflict())
                .andExpect(jsonPath("$.message").value("이미 가입한 이메일이에요."));
        send(newEmail(), "RESET").andExpect(status().isNotFound())
                .andExpect(jsonPath("$.message").value("가입되지 않은 이메일이에요."));
        verify(mail, never()).send(any(SimpleMailMessage.class));
    }

    @Test
    @DisplayName("비밀번호 찾기: 코드를 받아 인증하면 새 비밀번호로 바뀌고, 인증 없이는 안 된다")
    void resetsPasswordWithMailedCode() throws Exception {
        String email = newEmail();
        signupVerified(email);

        String body = "{\"email\":\"%s\",\"code\":\"%s\",\"newPassword\":\"newpass999\"}";
        mvc.perform(post("/api/auth/password-reset").contentType(MediaType.APPLICATION_JSON)
                .content(body.formatted(email, "123456")))
                .andExpect(status().isBadRequest());

        clock.plus(Duration.ofMinutes(1));
        send(email, "RESET").andExpect(status().isNoContent());
        String code = lastCode();
        verifyCode(email, code).andExpect(status().isNoContent());
        mvc.perform(post("/api/auth/password-reset").contentType(MediaType.APPLICATION_JSON)
                .content(body.formatted(email, code)))
                .andExpect(status().isNoContent());
        mvc.perform(post("/api/auth/login").contentType(MediaType.APPLICATION_JSON)
                .content("{\"email\":\"%s\",\"password\":\"newpass999\"}".formatted(email)))
                .andExpect(status().isOk());
    }

    @Test
    @DisplayName("메일 보내기가 실패하면 안내하고, 1분을 기다리지 않고 바로 다시 받을 수 있다")
    void mailFailure() throws Exception {
        String email = newEmail();
        doThrow(new MailSendException("smtp down")).when(mail).send(any(SimpleMailMessage.class));
        send(email, "SIGNUP").andExpect(status().isServiceUnavailable())
                .andExpect(jsonPath("$.message").value("인증 메일을 보내지 못했어요. 잠시 후 다시 시도해 주세요."));

        reset(mail);
        send(email, "SIGNUP").andExpect(status().isNoContent());
        verifyCode(email, lastCode()).andExpect(status().isNoContent());
    }
}
