package com.example.runkk.auth;

import java.security.SecureRandom;
import java.time.LocalDateTime;
import java.util.EnumSet;
import java.util.Locale;
import java.util.Set;

import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import com.example.runkk.common.ApiException;
import com.example.runkk.member.Member;
import com.example.runkk.member.MemberDto;
import com.example.runkk.member.MemberRepository;
import com.example.runkk.member.MemberSettings;
import com.example.runkk.member.MemberSettingsRepository;
import com.example.runkk.member.TermsAgreement;
import com.example.runkk.member.TermsAgreementRepository;

@Service
public class AuthService {

    private static final Set<TermsAgreement.TermsType> REQUIRED_TERMS = EnumSet.allOf(TermsAgreement.TermsType.class);
    /** 헷갈리는 글자(0, O, 1, I)를 뺀 친구 코드용 글자 */
    private static final String CODE_CHARS = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
    private static final SecureRandom RANDOM = new SecureRandom();

    private final MemberRepository members;
    private final MemberSettingsRepository settings;
    private final TermsAgreementRepository terms;
    private final PasswordEncoder passwordEncoder;
    private final JwtService jwtService;
    /** 이메일 인증 코드 (메일 보내기 · 확인. 메일 설정이 없으면 정해 둔 코드 하나만 통과) */
    private final EmailCodeService emailCodes;
    private final LoginAttempts loginAttempts;

    public AuthService(MemberRepository members, MemberSettingsRepository settings, TermsAgreementRepository terms,
            PasswordEncoder passwordEncoder, JwtService jwtService, EmailCodeService emailCodes,
            LoginAttempts loginAttempts) {
        this.loginAttempts = loginAttempts;
        this.members = members;
        this.settings = settings;
        this.terms = terms;
        this.passwordEncoder = passwordEncoder;
        this.jwtService = jwtService;
        this.emailCodes = emailCodes;
    }

    @Transactional
    public AuthDto.TokenResponse signup(AuthDto.SignupRequest req) {
        if (!req.agreedTerms().containsAll(REQUIRED_TERMS)) {
            throw ApiException.badRequest("필수 약관에 모두 동의해 주세요.");
        }
        String email = normalizeEmail(req.email());
        String nickname = req.nickname().trim();
        if (members.existsByEmail(email)) {
            throw ApiException.conflict("이미 가입한 이메일이에요.");
        }
        if (members.existsByNickname(nickname)) {
            throw ApiException.conflict("이미 쓰고 있는 닉네임이에요.");
        }
        emailCodes.requireVerified(email); // 메일 설정이 켜진 서버에서만: 인증 코드를 맞힌 이메일만 가입

        Member m = new Member();
        m.setEmail(email);
        m.setPassword(passwordEncoder.encode(req.password()));
        m.setNickname(nickname);
        m.setGender(req.gender());
        m.setBirthYear(req.birthYear());
        m.setRegion(req.region());
        m.setHeightCm(req.heightCm());
        m.setWeightKg(req.weightKg());
        if (req.level() != null) {
            m.setLevel(req.level());
        }
        m.setFriendCode(newFriendCode());
        m.setLastLoginAt(LocalDateTime.now());
        members.save(m);

        settings.save(new MemberSettings(m));
        emailCodes.consume(email);

        LocalDateTime now = LocalDateTime.now();
        for (TermsAgreement.TermsType type : req.agreedTerms()) {
            TermsAgreement t = new TermsAgreement();
            t.setMember(m);
            t.setTermsType(type);
            t.setTermsVersion(TermsAgreement.CURRENT_VERSION);
            t.setAgreed(true);
            t.setAgreedAt(now);
            terms.save(t);
        }
        return token(m);
    }

    @Transactional
    public AuthDto.TokenResponse login(AuthDto.LoginRequest req, String ip) {
        // 이메일이 없는 경우와 비밀번호가 틀린 경우를 같은 말로 답해서, 가입 여부를 알 수 없게 한다
        String email = normalizeEmail(req.email());
        loginAttempts.reserve(email, ip); // 비밀번호를 보기 전에 한 번을 먼저 세요. 10분 안에 10번 넘게 틀렸으면 막아요
        Member m = members.findByEmail(email)
                .filter(found -> passwordEncoder.matches(req.password(), found.getPassword()))
                .orElse(null);
        if (m == null) {
            throw ApiException.unauthorized("이메일 또는 비밀번호가 맞지 않아요.");
        }
        loginAttempts.succeeded(email, ip);
        if (!m.isActive()) {
            throw ApiException.unauthorized("탈퇴한 계정이에요.");
        }
        m.setLastLoginAt(LocalDateTime.now());
        return token(m);
    }

    /** 로그인 연장. 탈퇴했거나 없는 회원이면 401(다시 로그인) */
    @Transactional
    public AuthDto.TokenResponse refresh(Long memberId) {
        Member m = members.findById(memberId)
                .filter(Member::isActive)
                .orElseThrow(() -> ApiException.unauthorized("다시 로그인해 주세요."));
        m.setLastLoginAt(LocalDateTime.now()); // 마지막으로 앱을 연 때 (푸시를 보낼지 정할 때 씀)
        return token(m);
    }

    public boolean emailAvailable(String email) {
        return email != null && !email.isBlank() && !members.existsByEmail(normalizeEmail(email));
    }

    public boolean nicknameAvailable(String nickname) {
        return nickname != null && !nickname.isBlank() && !members.existsByNickname(nickname.trim());
    }

    /**
     * 인증 코드 메일 보내기. 가입용인데 이미 가입한 이메일이면 409, 비밀번호 찾기용인데 가입 안 한 이메일이면 404
     * (메일 설정이 없는 서버에서는 확인만 하고 메일은 보내지 않는다)
     */
    public void sendCode(AuthDto.SendCodeRequest req) {
        String email = normalizeEmail(req.email());
        if (req.purpose() == EmailCodeService.Purpose.SIGNUP && members.existsByEmail(email)) {
            throw ApiException.conflict("이미 가입한 이메일이에요.");
        }
        if (req.purpose() == EmailCodeService.Purpose.RESET
                && members.findByEmail(email).filter(Member::isActive).isEmpty()) {
            throw ApiException.notFound("가입되지 않은 이메일이에요.");
        }
        emailCodes.send(email);
    }

    /** 인증 코드가 맞는지 확인한다. 틀리면 400 */
    public void verifyCode(String email, String code) {
        emailCodes.verify(normalizeEmail(email), code);
    }

    /** 비밀번호 찾기: 가입한 이메일 + 맞는 인증 코드면 새 비밀번호로 바꾼다 */
    @Transactional
    public void resetPassword(AuthDto.PasswordResetRequest req) {
        Member m = members.findByEmail(normalizeEmail(req.email()))
                .filter(Member::isActive)
                .orElseThrow(() -> ApiException.notFound("가입되지 않은 이메일이에요."));
        String email = normalizeEmail(req.email());
        emailCodes.verify(email, req.code());
        m.setPassword(passwordEncoder.encode(req.newPassword()));
        emailCodes.consume(email);
    }

    private AuthDto.TokenResponse token(Member m) {
        return new AuthDto.TokenResponse(jwtService.issue(m), "Bearer", jwtService.expireSeconds(),
                MemberDto.Me.of(m));
    }

    private static String normalizeEmail(String email) {
        return email.trim().toLowerCase(Locale.ROOT);
    }

    private String newFriendCode() {
        for (int attempt = 0; attempt < 20; attempt++) {
            StringBuilder sb = new StringBuilder("RKK-");
            for (int i = 0; i < 4; i++) {
                sb.append(CODE_CHARS.charAt(RANDOM.nextInt(CODE_CHARS.length())));
            }
            String code = sb.toString();
            if (!members.existsByFriendCode(code)) {
                return code;
            }
        }
        throw new IllegalStateException("친구 코드를 만들지 못했습니다");
    }
}
