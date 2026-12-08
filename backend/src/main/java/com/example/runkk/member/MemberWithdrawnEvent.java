package com.example.runkk.member;

/**
 * 회원이 탈퇴했다는 알림. 크루 · 친구 쪽이 이걸 듣고 그 회원이 남긴 것을 정리해요.
 * (MemberService가 크루 · 친구 서비스를 직접 부르면 서로를 부르는 고리가 생겨서, 알림으로 넘겨요)
 */
public record MemberWithdrawnEvent(Long memberId) {
}
