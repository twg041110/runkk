package com.example.runkk.friend;

import java.util.List;

import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import com.example.runkk.auth.CurrentUser;

import jakarta.validation.Valid;

/** 달리는 중 위치: 내 위치 올리기 · 지우기, 달리는 중인 친구 위치 보기 (모두 로그인 필요) */
@RestController
@RequestMapping("/api/live-location")
public class LiveLocationController {

    private final LiveLocationService service;

    public LiveLocationController(LiveLocationService service) {
        this.service = service;
    }

    @PutMapping
    public ResponseEntity<Void> update(@AuthenticationPrincipal Jwt jwt,
            @Valid @RequestBody LiveLocationService.UpdateRequest req) {
        service.update(CurrentUser.id(jwt), req);
        return ResponseEntity.noContent().build();
    }

    @DeleteMapping
    public ResponseEntity<Void> stop(@AuthenticationPrincipal Jwt jwt) {
        service.stop(CurrentUser.id(jwt));
        return ResponseEntity.noContent().build();
    }

    @GetMapping("/friends")
    public List<LiveLocationService.FriendLocation> friends(@AuthenticationPrincipal Jwt jwt) {
        return service.friendLocations(CurrentUser.id(jwt));
    }
}
