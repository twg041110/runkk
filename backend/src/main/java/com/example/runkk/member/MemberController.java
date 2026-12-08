package com.example.runkk.member;

import java.util.List;

import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PatchMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

import com.example.runkk.auth.CurrentUser;

import jakarta.validation.Valid;

@RestController
@RequestMapping("/api/members")
public class MemberController {

    private final MemberService service;

    public MemberController(MemberService service) {
        this.service = service;
    }

    @GetMapping("/me")
    public MemberDto.Me me(@AuthenticationPrincipal Jwt jwt) {
        return service.me(CurrentUser.id(jwt));
    }

    @PatchMapping("/me")
    public MemberDto.Me update(@AuthenticationPrincipal Jwt jwt, @Valid @RequestBody MemberDto.UpdateRequest req) {
        return service.update(CurrentUser.id(jwt), req);
    }

    /** 회원 탈퇴 */
    @DeleteMapping("/me")
    public ResponseEntity<Void> withdraw(@AuthenticationPrincipal Jwt jwt,
            @Valid @RequestBody(required = false) MemberDto.WithdrawRequest req) {
        service.withdraw(CurrentUser.id(jwt), req == null ? null : req.reason());
        return ResponseEntity.noContent().build();
    }

    /** 비밀번호 변경. 현재 비밀번호가 맞아야 바뀐다 */
    @PatchMapping("/me/password")
    public ResponseEntity<Void> changePassword(@AuthenticationPrincipal Jwt jwt,
            @Valid @RequestBody MemberDto.PasswordChangeRequest req) {
        service.changePassword(CurrentUser.id(jwt), req.currentPassword(), req.newPassword());
        return ResponseEntity.noContent().build();
    }

    @GetMapping("/me/settings")
    public MemberDto.Settings settings(@AuthenticationPrincipal Jwt jwt) {
        return service.settings(CurrentUser.id(jwt));
    }

    @PatchMapping("/me/settings")
    public MemberDto.Settings updateSettings(@AuthenticationPrincipal Jwt jwt,
            @RequestBody MemberDto.SettingsUpdate req) {
        return service.updateSettings(CurrentUser.id(jwt), req);
    }

    /** 이 폰의 푸시 토큰 저장 (앱이 로그인할 때) */
    @PutMapping("/me/push-token")
    public ResponseEntity<Void> setPushToken(@AuthenticationPrincipal Jwt jwt,
            @Valid @RequestBody MemberDto.PushTokenRequest req) {
        service.setPushToken(CurrentUser.id(jwt), req.token());
        return ResponseEntity.noContent().build();
    }

    /** 푸시 토큰 지우기 (앱이 로그아웃할 때) */
    @DeleteMapping("/me/push-token")
    public ResponseEntity<Void> deletePushToken(@AuthenticationPrincipal Jwt jwt) {
        service.setPushToken(CurrentUser.id(jwt), null);
        return ResponseEntity.noContent().build();
    }

    /** 닉네임으로 회원 찾기 (친구 추가 화면) */
    @GetMapping("/search")
    public List<MemberDto.Profile> search(@AuthenticationPrincipal Jwt jwt, @RequestParam String nickname) {
        CurrentUser.id(jwt);
        return service.search(nickname);
    }

    @GetMapping("/{memberId}")
    public MemberDto.Profile profile(@PathVariable Long memberId) {
        return service.profile(memberId);
    }
}
