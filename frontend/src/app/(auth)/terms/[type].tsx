// 회원가입 중에 약관 "보기"를 누르면 여는 화면.
// 설정의 약관 화면(app/settings/terms/[type].tsx)은 로그인한 뒤에만 열리니까, 같은 화면을 로그인 전 주소로도 열 수 있게 그대로 가져와요.
export { default } from '@/app/settings/terms/[type]';
