package com.example.runkk.auth;

import java.time.Duration;
import java.time.Instant;
import java.util.Comparator;
import java.util.List;
import java.util.Map;
import java.util.concurrent.ConcurrentHashMap;

import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Component;

import com.example.runkk.common.ApiException;

/**
 * 로그인 시도 횟수 세기. 비밀번호를 계속 넣어 보며 맞히는 걸 어렵게 하려는 거예요.
 *
 * - 같은 곳(IP)에서 같은 이메일로 10분 안에 10번 틀리면, 그 10분이 끝날 때까지 막아요.
 *   "이메일 + 접속한 곳"으로 세기 때문에, 남이 내 이메일로 일부러 틀려도 내 폰에서는 로그인할 수 있어요.
 * - 같은 곳(IP)에서 이메일을 바꿔 가며 10분 안에 50번 틀려도 막아요.
 *
 * 비밀번호를 확인하기 "전에" 한 번을 먼저 세요(reserve). 확인한 뒤에 세면, 동시에 여러 번 보내서 제한을 넘길 수 있어요.
 * 서버 메모리에만 둬요 (서버를 다시 켜면 풀려요).
 */
@Component
public class LoginAttempts {

    private static final int MAX_PER_EMAIL = 10;
    private static final int MAX_PER_IP = 50;
    private static final Duration WINDOW = Duration.ofMinutes(10);
    private static final int MAX_ENTRIES = 50_000;

    private record Tries(int count, Instant since) {
    }

    private final Map<String, Tries> tries = new ConcurrentHashMap<>();

    /** 로그인 한 번을 세고, 제한을 넘었으면 안내와 함께 거절 (429). 비밀번호를 확인하기 전에 불러요 */
    public void reserve(String email, String ip) {
        makeRoom();
        boolean ipOver = add(ipKey(ip)) > MAX_PER_IP;
        boolean emailOver = add(emailKey(email, ip)) > MAX_PER_EMAIL;
        if (ipOver || emailOver) {
            throw new ApiException(HttpStatus.TOO_MANY_REQUESTS, "로그인을 여러 번 틀렸어요. 10분 뒤에 다시 시도해 주세요.");
        }
    }

    /** 로그인에 성공하면 이 이메일의 횟수를 지우고, 방금 센 한 번도 접속한 곳 횟수에서 빼요 */
    public void succeeded(String email, String ip) {
        tries.remove(emailKey(email, ip));
        tries.computeIfPresent(ipKey(ip), (k, old) -> old.count() <= 1 ? null : new Tries(old.count() - 1, old.since()));
    }

    /** 한 번 더하고 지금까지의 횟수를 돌려줘요. 10분이 지난 기록이면 1부터 다시 세요 (한 번에 처리돼서 동시에 불러도 안전해요) */
    private int add(String key) {
        Instant now = Instant.now();
        return tries.merge(key, new Tries(1, now),
                (old, one) -> expired(old, now) ? one : new Tries(old.count() + 1, old.since())).count();
    }

    /**
     * 메모리가 끝없이 늘지 않게 해요. 10분이 지난 기록만 지우고, 그래도 꽉 차 있으면 가장 오래된 것부터 지워요.
     * (전부 지워 버리면, 기록을 일부러 가득 채워서 제한을 풀 수 있어요)
     */
    private void makeRoom() {
        if (tries.size() < MAX_ENTRIES) {
            return;
        }
        Instant now = Instant.now();
        tries.entrySet().removeIf(e -> expired(e.getValue(), now));
        if (tries.size() < MAX_ENTRIES) {
            return;
        }
        List<Map.Entry<String, Tries>> oldest = tries.entrySet().stream()
                .sorted(Comparator.comparing((Map.Entry<String, Tries> e) -> e.getValue().since()))
                .limit(MAX_ENTRIES / 10)
                .toList();
        oldest.forEach(e -> tries.remove(e.getKey()));
    }

    private static boolean expired(Tries t, Instant now) {
        return now.isAfter(t.since().plus(WINDOW));
    }

    private static String emailKey(String email, String ip) {
        return "e|" + email + "|" + ip;
    }

    private static String ipKey(String ip) {
        return "i|" + ip;
    }
}
