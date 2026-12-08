package com.example.runkk.auth;

import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

import jakarta.servlet.http.HttpServletRequest;
import jakarta.validation.Valid;

/** 회원가입, 로그인 (로그인 없이 부를 수 있다) */
@RestController
@RequestMapping("/api/auth")
public class AuthController {

    private final AuthService service;

    public AuthController(AuthService service) {
        this.service = service;
    }

    @PostMapping("/signup")
    @ResponseStatus(HttpStatus.CREATED)
    public AuthDto.TokenResponse signup(@Valid @RequestBody AuthDto.SignupRequest req) {
        return service.signup(req);
    }

    @PostMapping("/login")
    public AuthDto.TokenResponse login(@Valid @RequestBody AuthDto.LoginRequest req, HttpServletRequest http) {
        // 접속한 곳(IP)도 넘겨요. 로그인 시도 횟수를 "이메일 + 접속한 곳"으로 세요
        return service.login(req, http.getRemoteAddr());
    }

    /** 로그인 연장: 앱을 열 때마다 불러서 새 토큰(14일)을 받는다. 그래서 14일 동안 앱을 안 열어야 로그인이 풀린다 */
    @PostMapping("/refresh")
    public AuthDto.TokenResponse refresh(@AuthenticationPrincipal Jwt jwt) {
        return service.refresh(CurrentUser.id(jwt));
    }

    @GetMapping("/check-email")
    public AuthDto.AvailableResponse checkEmail(@RequestParam String email) {
        return new AuthDto.AvailableResponse(service.emailAvailable(email));
    }

    @GetMapping("/check-nickname")
    public AuthDto.AvailableResponse checkNickname(@RequestParam String nickname) {
        return new AuthDto.AvailableResponse(service.nicknameAvailable(nickname));
    }

    /** 이메일 인증 코드 메일 보내기 (회원가입 1단계 · 비밀번호 찾기). 보냈으면 204 */
    @PostMapping("/send-code")
    public ResponseEntity<Void> sendCode(@Valid @RequestBody AuthDto.SendCodeRequest req) {
        service.sendCode(req);
        return ResponseEntity.noContent().build();
    }

    /** 이메일 인증 코드가 맞으면 204, 틀리면 400 */
    @PostMapping("/verify-code")
    public ResponseEntity<Void> verifyCode(@Valid @RequestBody AuthDto.VerifyCodeRequest req) {
        service.verifyCode(req.email(), req.code());
        return ResponseEntity.noContent().build();
    }

    /** 비밀번호 찾기: 인증 코드가 맞으면 새 비밀번호로 바꾸고 204 */
    @PostMapping("/password-reset")
    public ResponseEntity<Void> resetPassword(@Valid @RequestBody AuthDto.PasswordResetRequest req) {
        service.resetPassword(req);
        return ResponseEntity.noContent().build();
    }
}
