package com.example.runkk.course;

import java.time.Duration;
import java.util.ArrayList;
import java.util.List;
import java.util.Map;
import java.util.Optional;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.MediaType;
import org.springframework.http.client.SimpleClientHttpRequestFactory;
import org.springframework.stereotype.Component;
import org.springframework.web.client.RestClient;
import org.springframework.web.client.RestClientException;

/**
 * Google Gemini에 글을 보내고 답(JSON 글자)을 받아 온다. AI 코스 추천(CourseAiService)에서 쓴다.
 *
 * - 키: 서버 .env 의 GEMINI_API_KEY (저장소에 적지 않음). 비어 있으면 부르지 않고 빈 답(Optional.empty)을 준다
 * - 모델: runkk.ai.models 에 적은 순서대로 시도한다. 앞 모델이 바쁘거나(503) 실패하면 다음 모델로.
 *   모두 실패하면 빈 답 → 추천 쪽에서 기본 추천으로 바꿔 보여 준다
 * - 답 모양은 schema(JSON 모양 설명)로 정해서, Gemini가 그 모양의 JSON만 돌려주게 한다
 */
@Component
public class GeminiClient {

    private static final Logger log = LoggerFactory.getLogger(GeminiClient.class);
    private static final String URL = "https://generativelanguage.googleapis.com/v1beta/models/{model}:generateContent";

    private final RestClient http;
    private final String key;
    private final List<String> models;

    public GeminiClient(@Value("${runkk.ai.gemini-key}") String key,
            @Value("${runkk.ai.models}") List<String> models) {
        // 답이 너무 늦으면 기다리지 않고 다음 모델로 넘어간다 (앱 화면이 오래 멈추지 않게)
        SimpleClientHttpRequestFactory timeouts = new SimpleClientHttpRequestFactory();
        timeouts.setConnectTimeout(Duration.ofSeconds(5));
        timeouts.setReadTimeout(Duration.ofSeconds(25));
        this.http = RestClient.builder().requestFactory(timeouts).build();
        this.key = key;
        this.models = models;
    }

    /** prompt를 보내고 schema 모양의 JSON 글자를 받는다. 키가 없거나 모든 모델이 실패하면 빈 답 */
    public Optional<String> generate(String prompt, Map<String, Object> schema) {
        if (key == null || key.isBlank()) {
            return Optional.empty();
        }
        Map<String, Object> body = Map.of(
                "contents", List.of(Map.of("role", "user", "parts", List.of(Map.of("text", prompt)))),
                "generationConfig", Map.of("responseMimeType", "application/json", "responseSchema", schema));
        for (String model : models) {
            try {
                Map<?, ?> res = http.post().uri(URL, model.trim())
                        .header("x-goog-api-key", key)
                        .contentType(MediaType.APPLICATION_JSON)
                        .body(body)
                        .retrieve()
                        .body(Map.class);
                String text = textOf(res);
                if (!text.isBlank()) {
                    return Optional.of(text);
                }
                log.warn("Gemini {} 빈 답", model);
            } catch (RestClientException e) {
                log.warn("Gemini {} 실패: {}", model, e.getMessage());
            }
        }
        return Optional.empty();
    }

    /** 답에서 글자만 꺼낸다: candidates[0].content.parts 중 생각(thought)이 아닌 것의 text */
    private static String textOf(Map<?, ?> res) {
        if (res == null || !(res.get("candidates") instanceof List<?> candidates) || candidates.isEmpty()
                || !(candidates.get(0) instanceof Map<?, ?> first)
                || !(first.get("content") instanceof Map<?, ?> content)
                || !(content.get("parts") instanceof List<?> parts)) {
            return "";
        }
        List<String> texts = new ArrayList<>();
        for (Object p : parts) {
            if (p instanceof Map<?, ?> part && !Boolean.TRUE.equals(part.get("thought"))
                    && part.get("text") instanceof String t) {
                texts.add(t);
            }
        }
        return String.join("", texts);
    }
}
