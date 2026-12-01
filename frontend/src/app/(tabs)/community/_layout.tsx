import { Stack } from 'expo-router';

// 커뮤니티 탭 안의 화면 묶음: 메인 → 게시판 글 목록 · HOT 게시글 · 내가 쓴 글 (Figma처럼 아래 탭 바가 계속 보여요)
// 글 상세 · 글쓰기 · 검색 · 챌린지는 탭 바 없이 전체 화면으로 열려요 (app/posts, app/challenge.tsx)
export default function CommunityLayout() {
  return <Stack screenOptions={{ headerShown: false }} />;
}
