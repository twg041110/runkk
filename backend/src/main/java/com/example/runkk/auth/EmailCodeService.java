package com.example.runkk.auth;

import java.security.SecureRandom;
import java.time.Clock;
import java.time.Duration;
import java.time.Instant;
import java.time.LocalDate;
import java.util.Map;
import java.util.concurrent.ConcurrentHashMap;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.ObjectProvider;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.core.NestedExceptionUtils;
import org.springframework.http.HttpStatus;
import org.springframework.mail.MailException;
import org.springframework.mail.SimpleMailMessage;
import org.springframework.mail.javamail.JavaMailSender;
import org.springframework.mail.javamail.JavaMailSenderImpl;
import org.springframework.stereotype.Service;

import com.example.runkk.common.ApiException;

/**
 * 이메일 인증 코드 (회원가입 · 비밀번호 찾기)
 *
 * 메일 설정이 켜진 서버 (spring.mail.username, 서버는 .env 의 MAIL_USERNAME · MAIL_PASSWORD):
 * - send(): 무작위 6자리 코드를 만들어 그 이메일로 보낸다 (Gmail). 다시 받기는 1분 간격, 하루 10번까지
 * - verify(): 코드는 5분 동안, 5번까지 맞혀 볼 수 있다. 맞히면 그 이메일을 30분 동안 "인증됨"으로 기억한다
 * - requireVerified(): 회원가입 · 비밀번호 바꾸기 전에 인증됐는지 확인한다. 다 쓰면 consume()으로 지운다
 * - 코드는 서버 메모리에만 둔다 (서버를 다시 켜면 사라지지만 5분짜리라 괜찮다). DB는 쓰지 않는다
 *
 * 메일 설정이 없는 서버 (내 PC local 프로필 · 테스트): 메일을 보내지 않고, 예전처럼
 * runkk.auth.verify-code 에 적은 코드 하나만 통과시킨다. 가입할 때 인증 확인도 하지 않는다.
 */
@Service
public class EmailCodeService {

    public enum Purpose {
        SIGNUP, // 회원가입
        RESET // 비밀번호 찾기
    }

    private static final Duration CODE_TTL = Duration.ofMinutes(5);
    private static final Duration VERIFIED_TTL = Duration.ofMinutes(30); // 인증한 뒤 가입 · 비밀번호 바꾸기를 마칠 시간
    private static final Duration RESEND_GAP = Duration.ofMinutes(1);
    private static final int MAX_TRIES = 5;
    private static final int DAILY_LIMIT = 10;

    private static final Logger log = LoggerFactory.getLogger(EmailCodeService.class);
    private static final SecureRandom RANDOM = new SecureRandom();

    /** 이메일 하나의 인증 상태 */
    private static final class Entry {
        String code;
        Instant sentAt;
        int triesLeft;
        Instant verifiedUntil; // 맞힌 뒤에만 값이 있다
    }

    /** 이메일 하나가 오늘 코드를 받은 횟수 */
    private record DailyCount(LocalDate day, int count) {
    }

    private final Map<String, Entry> entries = new ConcurrentHashMap<>();
    private final Map<String, DailyCount> daily = new ConcurrentHashMap<>();
    private final ObjectProvider<JavaMailSender> mailSender;
    private final Clock clock;
    private final String from; // 보내는 Gmail 주소. 비어 있으면 메일 설정이 없는 서버
    private final String fixedCode; // 메일 설정이 없을 때 통과시키는 코드

    public EmailCodeService(ObjectProvider<JavaMailSender> mailSender, ObjectProvider<Clock> clock,
            @Value("${spring.mail.username:}") String from, @Value("${runkk.auth.verify-code:}") String fixedCode) {
        this.mailSender = mailSender;
        this.clock = clock.getIfAvailable(Clock::systemDefaultZone); // 테스트는 시간을 돌릴 수 있는 시계를 넣는다
        this.from = from.trim();
        this.fixedCode = fixedCode.trim();
        // 앱 비밀번호를 Google 화면에서 복사하면 "abcd efgh ijkl mnop"처럼 띄어쓰기가 들어가요. 띄어쓰기를 빼고 써요
        if (mailSender.getIfAvailable() instanceof JavaMailSenderImpl impl && impl.getPassword() != null) {
            impl.setPassword(impl.getPassword().replaceAll("\\s", ""));
        }
    }

    /** 메일 설정이 켜진 서버인지 */
    public boolean mailOn() {
        return !from.isEmpty();
    }

    /** 코드를 만들어 메일로 보낸다. 메일 설정이 없으면 아무것도 하지 않는다 (정해 둔 코드를 쓰면 된다) */
    public void send(String email) {
        if (!mailOn()) {
            return;
        }
        Instant now = clock.instant();
        Entry old = entries.get(email);
        if (old != null && now.isBefore(old.sentAt.plus(RESEND_GAP))) {
            throw ApiException.badRequest("인증 코드는 1분 뒤에 다시 받을 수 있어요.");
        }
        LocalDate today = LocalDate.now(clock);
        DailyCount count = daily.get(email);
        int sentToday = count != null && count.day().equals(today) ? count.count() : 0;
        if (sentToday >= DAILY_LIMIT) {
            throw ApiException.badRequest("오늘은 인증 코드를 더 받을 수 없어요. 내일 다시 시도해 주세요.");
        }

        Entry e = new Entry();
        e.code = String.format("%06d", RANDOM.nextInt(1_000_000));
        e.sentAt = now;
        e.triesLeft = MAX_TRIES;

        SimpleMailMessage m = new SimpleMailMessage();
        m.setFrom("런크크 <" + from + ">");
        m.setTo(email);
        m.setSubject("[런크크] 인증 코드: " + e.code);
        m.setText("""
                런크크 인증 코드: %s
                5분 안에 앱에 입력해 주세요.
                메일이 안 보였다면 스팸함도 확인해 주세요.

                직접 요청하지 않았다면 이 메일은 무시해 주세요.
                """.formatted(e.code));
        try {
            mailSender.getObject().send(m);
        } catch (MailException ex) {
            // 보내지 못했으면 기록을 남기지 않아서, 1분을 기다리지 않고 바로 다시 받을 수 있다
            // Gmail이 알려 준 이유(예: 535 아이디 · 비밀번호 틀림)는 안쪽 오류에 들어 있어서 같이 남겨요
            log.warn("인증 메일을 보내지 못했어요: {} / 이유: {}", ex.getMessage(),
                    NestedExceptionUtils.getMostSpecificCause(ex).getMessage());
            throw new ApiException(HttpStatus.SERVICE_UNAVAILABLE, "인증 메일을 보내지 못했어요. 잠시 후 다시 시도해 주세요.");
        }
        entries.put(email, e);
        daily.put(email, new DailyCount(today, sentToday + 1));
    }

    /** 코드가 맞는지 확인한다. 맞으면 그 이메일을 30분 동안 인증됨으로 기억하고, 틀리면 400 */
    public void verify(String email, String code) {
        if (!mailOn()) {
            checkFixedCode(code);
            return;
        }
        Instant now = clock.instant();
        Entry e = entries.get(email);
        if (e == null) {
            throw ApiException.badRequest("인증 코드를 먼저 받아 주세요.");
        }
        if (e.verifiedUntil != null && now.isBefore(e.verifiedUntil) && e.code.equals(code.trim())) {
            return; // 이미 맞힌 코드 (화면에서 한 번 더 확인해도 괜찮게)
        }
        if (!now.isBefore(e.sentAt.plus(CODE_TTL))) {
            throw ApiException.badRequest("인증 코드가 만료됐어요. 다시 받아 주세요.");
        }
        if (e.triesLeft <= 0) {
            throw ApiException.badRequest("틀린 횟수가 많아요. 인증 코드를 다시 받아 주세요.");
        }
        if (!e.code.equals(code.trim())) {
            e.triesLeft--;
            throw ApiException.badRequest("인증 코드가 맞지 않아요.");
        }
        e.verifiedUntil = now.plus(VERIFIED_TTL);
    }

    /** 회원가입 · 비밀번호 바꾸기 전에: 이 이메일을 인증했는지. 메일 설정이 없으면 확인하지 않는다 */
    public void requireVerified(String email) {
        if (!mailOn()) {
            return;
        }
        Entry e = entries.get(email);
        if (e == null || e.verifiedUntil == null || !clock.instant().isBefore(e.verifiedUntil)) {
            throw ApiException.badRequest("이메일 인증을 먼저 해 주세요.");
        }
    }

    /** 가입 · 비밀번호 바꾸기를 마치면 인증 기록을 지운다 (같은 인증으로 두 번 쓰지 못하게) */
    public void consume(String email) {
        entries.remove(email);
    }

    private void checkFixedCode(String code) {
        if (fixedCode.isEmpty()) {
            log.warn("이메일 인증 코드가 설정되지 않았습니다. 서버 .env 에 AUTH_VERIFY_CODE 또는 MAIL_USERNAME 을 넣어 주세요.");
            throw ApiException.badRequest("지금은 인증을 할 수 없어요. 잠시 후 다시 시도해 주세요.");
        }
        if (!fixedCode.equals(code.trim())) {
            throw ApiException.badRequest("인증 코드가 맞지 않아요.");
        }
    }
}
