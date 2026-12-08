package com.example.runkk.course;

import java.util.List;

import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import com.example.runkk.auth.CurrentUser;

/** 이 코스를 달린 친구 (로그인 필요) */
@RestController
@RequestMapping("/api/courses")
public class CourseFriendController {

    private final CourseFriendService service;

    public CourseFriendController(CourseFriendService service) {
        this.service = service;
    }

    @GetMapping("/{courseId}/friend-runs")
    public List<CourseFriendService.FriendRun> friendRuns(@AuthenticationPrincipal Jwt jwt,
            @PathVariable Long courseId) {
        return service.friendRuns(CurrentUser.id(jwt), courseId);
    }
}
