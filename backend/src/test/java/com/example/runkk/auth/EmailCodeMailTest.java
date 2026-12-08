package com.example.runkk.auth;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.doThrow;
import static org.mockito.Mockito.mock;

import java.time.Clock;
import java.util.Map;

import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.springframework.beans.factory.ObjectProvider;
import org.springframework.beans.factory.support.StaticListableBeanFactory;
import org.springframework.boot.test.system.CapturedOutput;
import org.springframework.boot.test.system.OutputCaptureExtension;
import org.springframework.mail.MailAuthenticationException;
import org.springframework.mail.SimpleMailMessage;
import org.springframework.mail.javamail.JavaMailSender;
import org.springframework.mail.javamail.JavaMailSenderImpl;

import com.example.runkk.common.ApiException;

/**
 * 메일 설정 다듬기: 앱 비밀번호 띄어쓰기 빼기, 메일을 못 보냈을 때 Gmail이 알려 준 이유를 로그에 남기기
 */
@ExtendWith(OutputCaptureExtension.class)
class EmailCodeMailTest {

    private static EmailCodeService service(JavaMailSender sender) {
        ObjectProvider<JavaMailSender> mail = new StaticListableBeanFactory(Map.of("mail", sender))
                .getBeanProvider(JavaMailSender.class);
        ObjectProvider<Clock> clock = new StaticListableBeanFactory().getBeanProvider(Clock.class);
        return new EmailCodeService(mail, clock, "runkk.sender@gmail.com", "");
    }

    @Test
    @DisplayName("Google 화면에서 복사한 앱 비밀번호의 띄어쓰기는 빼고 쓴다")
    void stripsSpacesFromAppPassword() {
        JavaMailSenderImpl sender = new JavaMailSenderImpl();
        sender.setPassword(" abcd efgh ijkl mnop ");
        service(sender);
        assertThat(sender.getPassword()).isEqualTo("abcdefghijklmnop");
    }

    @Test
    @DisplayName("메일을 못 보내면 503이고, Gmail이 알려 준 이유(535 등)를 로그에 남긴다")
    void logsGmailReason(CapturedOutput output) {
        JavaMailSender sender = mock(JavaMailSender.class);
        doThrow(new MailAuthenticationException("Authentication failed",
                new Exception("535-5.7.8 Username and Password not accepted")))
                .when(sender).send(any(SimpleMailMessage.class));

        assertThatThrownBy(() -> service(sender).send("someone@runkk.app")).isInstanceOf(ApiException.class);
        assertThat(output).contains("535-5.7.8 Username and Password not accepted");
    }
}
