import { Stack } from 'expo-router';

// 글 상세 · 글쓰기 · 검색 (탭 바 없이 전체 화면으로 열려요)
export default function PostsLayout() {
  return <Stack screenOptions={{ headerShown: false }} />;
}
