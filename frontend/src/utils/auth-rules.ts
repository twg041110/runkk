// 로그인 · 회원가입에서 같이 쓰는 입력 규칙 (서버 backend/.../auth/AuthDto.java의 규칙과 같아요)

// 이메일 모양 검사: "글자@글자.글자" (빈칸 없이)
export const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

// 비밀번호 규칙 세 가지: 8자 이상, 영문 포함, 숫자 포함
export function passwordRules(password: string) {
  return {
    length: password.length >= 8,
    letter: /[A-Za-z]/.test(password),
    digit: /\d/.test(password),
  };
}
