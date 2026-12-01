import { DarkTheme, DefaultTheme, Stack, ThemeProvider } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { useEffect, useState } from 'react';
import { useColorScheme } from 'react-native';

import { AnimatedSplashOverlay } from '@/components/common/animated-icon';
import { API_URL } from '@/constants/api';
import { AuthContext } from '@/hooks/use-auth';
import { LocalDataProvider } from '@/hooks/use-local-data';
import { SettingsProvider } from '@/hooks/use-settings';
import { setToken } from '@/lib/api';

SplashScreen.preventAutoHideAsync();

export default function RootLayout() {
  const colorScheme = useColorScheme();
  // 로그인 · 회원가입에 성공하거나 "계정 없이 시작하기"를 누르면 true (앱을 다시 켜면 false부터)
  const [signedIn, setSignedIn] = useState(false);

  // 앱을 켤 때 서버 연결을 한 번 확인한다 (결과는 expo start 터미널에 표시)
  useEffect(() => {
    if (!API_URL) {
      console.warn('EXPO_PUBLIC_API_URL이 없어요. frontend/.env.local 파일을 확인하세요.');
      return;
    }
    fetch(`${API_URL}/api/ping`)
      .then((res) => res.text())
      .then((text) => console.log('서버 연결:', text))
      .catch((error) => console.warn('서버 연결 실패:', error.message));
  }, []);

  return (
    <ThemeProvider value={colorScheme === 'dark' ? DarkTheme : DefaultTheme}>
      <AnimatedSplashOverlay />
      {/* signOut: 로그인 토큰도 같이 지워요 (토큰은 로그인 · 회원가입 화면이 setToken으로 넣어요) */}
      <AuthContext
        value={{
          signIn: () => setSignedIn(true),
          signOut: () => {
            setToken(null);
            setSignedIn(false);
          },
        }}>
        {/* 설정 값(거리 단위, 알림 등)을 모든 화면이 같이 쓰도록 감싼다 */}
        <SettingsProvider>
          {/* 친구 · 크루 · 코스 추천에서 입력한 값을 탭끼리 함께 쓰도록 감싼다 (hooks/use-local-data.tsx) */}
          <LocalDataProvider>
          {/* 로그인 전에는 로그인 화면만, 로그인 후에는 탭 화면만 열린다 */}
          <Stack screenOptions={{ headerShown: false }}>
            <Stack.Protected guard={signedIn}>
              <Stack.Screen name="(tabs)" />
              {/* 내 정보는 홈 오른쪽 위 버튼으로 열리고, 탭 바 없이 전체 화면으로 열린다 */}
              <Stack.Screen name="profile" />
              {/* 설정은 탭 바 없이 전체 화면으로 열린다 */}
              <Stack.Screen name="settings" />
              {/* 커뮤니티의 글 상세 · 글쓰기, 챌린지도 탭 바 없이 전체 화면으로 열린다 */}
              <Stack.Screen name="posts" />
              <Stack.Screen name="challenge" />
              {/* 커뮤니티 검색: 돋보기 자리에서 검색창이 늘어나며 나타나도록, 밀려 들어오는 효과 없이 투명하게 겹쳐 연다 */}
              <Stack.Screen
                name="search"
                options={{ presentation: 'transparentModal', animation: 'none', contentStyle: { backgroundColor: 'transparent' } }}
              />
              {/* 러닝(시작 → 카운트다운 → 러닝 중 → 결과)도 탭 바 없이 전체 화면으로 열린다.
                  홈 버튼에서 원이 커지며 나타나도록, 밀려 들어오는 효과 없이 투명하게 홈 위에 겹쳐 연다 */}
              <Stack.Screen
                name="run"
                options={{ presentation: 'transparentModal', animation: 'none', contentStyle: { backgroundColor: 'transparent' } }}
              />
            </Stack.Protected>
            <Stack.Protected guard={!signedIn}>
              <Stack.Screen name="(auth)/login" />
              <Stack.Screen name="(auth)/signup" />
              {/* 회원가입 중 약관 "보기" (설정의 약관 화면과 같은 화면) */}
              <Stack.Screen name="(auth)/terms/[type]" />
            </Stack.Protected>
          </Stack>
          </LocalDataProvider>
        </SettingsProvider>
      </AuthContext>
    </ThemeProvider>
  );
}
