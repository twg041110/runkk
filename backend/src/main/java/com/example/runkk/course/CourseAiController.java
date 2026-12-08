package com.example.runkk.course;

import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RestController;

import com.example.runkk.auth.CurrentUser;

/** AI 코스 추천 (코스 추천 탭 맨 위 카드). 로그인한 사람만 */
@RestController
public class CourseAiController {

    private final CourseAiService service;

    public CourseAiController(CourseAiService service) {
        this.service = service;
    }

    @GetMapping("/api/courses/ai-picks")
    public CourseAiService.Result aiPicks(@AuthenticationPrincipal Jwt jwt) {
        return service.recommend(CurrentUser.id(jwt));
    }
}
