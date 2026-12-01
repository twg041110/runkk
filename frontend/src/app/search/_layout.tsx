/**
 * 커뮤니티 검색 화면 묶음 (주소: /search/...)
 *
 *   search/index.tsx     → /search            검색 (돋보기 자리에서 검색창이 늘어나며 열려요)
 *   search/post/[id].tsx → /search/post/p1    검색 결과에서 연 글 상세 (커뮤니티의 글 상세와 같은 화면)
 *
 * 검색은 뒤 화면 위에 투명하게 겹쳐 여는 화면이라(app/_layout.tsx), 그 위에서 연 글이 아래에서 올라오는 창이 되지 않도록
 * 이 묶음 안에서 옆으로 밀려 들어오는 전체 화면으로 열어요 (러닝 화면 묶음과 같은 방식).
 */
import { Stack } from 'expo-router';
import { Platform } from 'react-native';

export default function SearchLayout() {
  return (
    <Stack screenOptions={{ headerShown: false }}>
      {/* 검색창이 늘어나는 동안 뒤 화면이 보이게 바탕을 투명하게 둬요.
          웹은 화면 바탕색이 따로 칠해져서, 웹에서만 투명 화면(transparentModal)으로 표시해요 */}
      <Stack.Screen
        name="index"
        options={{
          contentStyle: { backgroundColor: 'transparent' },
          presentation: Platform.OS === 'web' ? 'transparentModal' : undefined,
        }}
      />
      <Stack.Screen name="post/[id]" />
    </Stack>
  );
}
