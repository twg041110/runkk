package com.example.runkk.friend;

import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import com.example.runkk.auth.CurrentUser;

/** 친구 상세 보기 · 이 친구 알림 끄기 (FriendProfileService) */
@RestController
@RequestMapping("/api/friends/{memberId}")
public class FriendProfileController {

    private final FriendProfileService service;

    public FriendProfileController(FriendProfileService service) {
        this.service = service;
    }

    @GetMapping("/profile")
    public FriendProfileService.FriendProfile profile(@AuthenticationPrincipal Jwt jwt, @PathVariable Long memberId) {
        return service.profile(CurrentUser.id(jwt), memberId);
    }

    @PutMapping("/mute")
    public FriendProfileService.MuteState mute(@AuthenticationPrincipal Jwt jwt, @PathVariable Long memberId) {
        return service.setMuted(CurrentUser.id(jwt), memberId, true);
    }

    @DeleteMapping("/mute")
    public FriendProfileService.MuteState unmute(@AuthenticationPrincipal Jwt jwt, @PathVariable Long memberId) {
        return service.setMuted(CurrentUser.id(jwt), memberId, false);
    }
}
