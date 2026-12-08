package com.example.runkk.auth;

import java.time.Duration;
import java.time.Instant;
import java.util.Map;
import java.util.concurrent.ConcurrentHashMap;

import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Component;

import com.example.runkk.common.ApiException;

/**
 * 로그인 실패 횟수 세기: 같은 이메일로 10분 안에 10번 틀리면, 그 10분이 끝날 때까지 로그인을 막아요.
 * 비밀번호를 계속 넣어 보며 맞히는 걸 어렵게 하려는 거예요. 서버 메모리에만 둬요 (서버를 다시 켜면 풀려요).
 */
@Component
public class LoginAttempts {

    private static final int MAX_FAILS = 10;
    private static final Duration WINDOW = Duration.ofMinutes(10);
    private static final int MAX_ENTRIES = 10_000;

    private record Fails(int count, Instant since) {
    }

    private final Map<String, Fails> fails = new ConcurrentHashMap<>();

    /** 막힌 이메일이면 안내와 함께 거절 (429) */
    public void check(String email) {
        Fails f = fails.get(email);
        if (f == null) {
            return;
        }
        if (Instant.now().isAfter(f.since().plus(WINDOW))) {
            fails.remove(email);
        } else if (f.count() >= MAX_FAILS) {
            throw new ApiException(HttpStatus.TOO_MANY_REQUESTS, "로그인을 여러 번 틀렸어요. 10분 뒤에 다시 시도해 주세요.");
        }
    }

    public void failed(String email) {
        if (fails.size() > MAX_ENTRIES) {
            fails.clear(); // 메모리가 끝없이 늘지 않게
        }
        Instant now = Instant.now();
        fails.merge(email, new Fails(1, now),
                (old, one) -> now.isAfter(old.since().plus(WINDOW)) ? one : new Fails(old.count() + 1, old.since()));
    }

    public void succeeded(String email) {
        fails.remove(email);
    }
}
