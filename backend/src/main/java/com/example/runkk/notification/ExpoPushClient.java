package com.example.runkk.notification;

import java.time.Duration;
import java.util.Map;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.http.MediaType;
import org.springframework.http.client.SimpleClientHttpRequestFactory;
import org.springframework.stereotype.Component;
import org.springframework.web.client.RestClient;
import org.springframework.web.client.RestClientException;

/**
 * 폰에 푸시 알림을 띄운다 (Expo 푸시 서버에 보내면 Expo가 애플 · 구글을 거쳐 폰에 전해 준다).
 *
 * - 받는 폰은 앱이 알려 준 Expo 푸시 토큰(Member.pushToken)으로 정한다. 키는 필요 없다
 * - 보내기는 따로 실행해서(가상 스레드) 친구 요청 같은 원래 요청이 푸시 때문에 느려지지 않게 한다
 * - 실패해도(인터넷, 지워진 앱 등) 경고 로그만 남긴다. 알림은 앱 알림 목록에 이미 저장돼 있다
 */
@Component
public class ExpoPushClient {

    private static final Logger log = LoggerFactory.getLogger(ExpoPushClient.class);
    private static final String URL = "https://exp.host/--/api/v2/push/send";

    private final RestClient http;

    public ExpoPushClient() {
        SimpleClientHttpRequestFactory timeouts = new SimpleClientHttpRequestFactory();
        timeouts.setConnectTimeout(Duration.ofSeconds(5));
        timeouts.setReadTimeout(Duration.ofSeconds(10));
        this.http = RestClient.builder().requestFactory(timeouts).build();
    }

    public void send(String token, String title, String body) {
        Thread.startVirtualThread(() -> {
            try {
                http.post().uri(URL)
                        .contentType(MediaType.APPLICATION_JSON)
                        .body(Map.of("to", token, "title", title, "body", body, "sound", "default"))
                        .retrieve()
                        .toBodilessEntity();
            } catch (RestClientException e) {
                log.warn("푸시 알림을 보내지 못했어요: {}", e.getMessage());
            }
        });
    }
}
