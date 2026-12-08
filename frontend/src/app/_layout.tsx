import { DarkTheme, DefaultTheme, router, Stack, ThemeProvider, type Href } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { useCallback, useEffect, useState } from 'react';
import { AppState, useColorScheme } from 'react-native';

import { AnimatedSplashOverlay } from '@/components/common/animated-icon';
import { GuestRunsMove } from '@/components/common/guest-runs-move';
import { API_URL } from '@/constants/api';
import { AuthContext } from '@/hooks/use-auth';
import { SettingsProvider } from '@/hooks/use-settings';
import { api, hasToken, setToken, setUnauthorizedHandler, type TokenResponse } from '@/lib/api';
import { registerPush, unregisterPush } from '@/lib/push';
import { takeReturnTo } from '@/lib/return-to';
import { clearStoredToken, loadStoredToken, saveStoredToken } from '@/lib/token-store';

SplashScreen.preventAutoHideAsync();

export default function RootLayout() {
  const colorScheme = useColorScheme();
  // 로그인 · 회원가입에 성공하거나 "계정 없이 시작하기"를 누르면 true
  const [signedIn, setSignedIn] = useState(false);
  // 앱을 켤 때 저장된 토큰(로그인 유지)을 꺼내는 동안은 true. 그동안 시작 화면(스플래시)을 그대로 보여 줘요
  const [restoring, setRestoring] = useState(true);

  // 로그아웃: 이 폰에 푸시가 안 오게 하고, 지금 쓰는 토큰과 폰에 저장한 토큰을 둘 다 지우고 로그인 화면으로
  const signOut = useCallback(() => {
    unregisterPush();
    setToken(null);
    clearStoredToken();
    setSignedIn(false);
  }, []);

  // 로그인 유지: 저장된 토큰이 있으면 바로 로그인된 채로 시작해요 (만료됐으면 아래 "로그인 연장"이 401을 받아 로그아웃돼요)
  useEffect(() => {
    loadStoredToken().then((saved) => {
      if (saved) {
        setToken(saved);
        setSignedIn(true);
      }
      setRestoring(false);
    });
  }, []);

  // 계정 없이 보던 화면에서 "로그인이 필요해요" 시트로 로그인했으면, 로그인된 뒤 그 화면을 다시 열어요 (lib/return-to.ts).
  // 로그인하면 홈이 먼저 열리고 그 위에 보던 화면이 올라와서, 뒤로 가면 홈이에요
  useEffect(() => {
    if (!signedIn) return;
    const path = takeReturnTo();
    if (path) router.navigate(path as Href);
  }, [signedIn]);

  // 로그인 연장: 앱을 열 때마다(켤 때 + 다른 앱에 갔다 돌아올 때) 서버에서 새 토큰(14일)을 받아 저장해요.
  // 그래서 14일 동안 앱을 한 번도 안 열면 토큰이 끝나서 로그아웃되고, 다시 로그인해야 해요
  useEffect(() => {
    if (!signedIn || !hasToken()) return; // 계정 없이 시작했으면 할 일 없음
    let alive = true; // 로그아웃한 뒤에 늦게 온 토큰을 다시 넣지 않게
    const refresh = () =>
      api<TokenResponse>('POST', '/api/auth/refresh')
        .then((res) => {
          if (!alive) return;
          setToken(res.accessToken);
          saveStoredToken(res.accessToken);
        })
        .catch(() => {}); // 인터넷이 안 되면 지금 토큰을 그대로 써요 (401이면 api()가 로그아웃시켜요)
    refresh();
    const sub = AppState.addEventListener('change', (state) => state === 'active' && refresh());
    return () => {
      alive = false;
      sub.remove();
    };
  }, [signedIn]);

  // 계정으로 로그인하면 이 폰을 푸시 알림 받을 폰으로 서버에 알려요 (lib/push.ts)
  useEffect(() => {
    if (signedIn && hasToken()) registerPush();
  }, [signedIn]);

  // 쓰는 도중 로그인이 풀리면(서버가 401) 로그아웃
  useEffect(() => {
    setUnauthorizedHandler(signOut);
    return () => setUnauthorizedHandler(null);
  }, [signOut]);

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
      {/* 저장된 토큰을 다 꺼낸 뒤에 시작 화면을 걷어요 (로그인 화면이 잠깐 보였다가 홈으로 바뀌지 않게) */}
      {!restoring && <AnimatedSplashOverlay />}
      {/* signOut: 로그인 토큰도 같이 지워요 (토큰은 로그인 · 회원가입 화면이 setToken으로 넣어요) */}
      <AuthContext value={{ signIn: () => setSignedIn(true), signOut }}>
        {/* 설정 값(거리 단위, 알림 등)을 모든 화면이 같이 쓰도록 감싼다 */}
        <SettingsProvider signedIn={signedIn}>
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
            {/* 비밀번호 찾기: 로그인 화면에서도, 로그인한 뒤 설정 → 비밀번호 변경에서도 열려요 */}
            <Stack.Screen name="(auth)/password-reset" />
          </Stack>
          {/* 로그인하면 "계정 없이 달린 기록을 내 계정으로 옮길까요?"를 물어봐요 (폰에 기록이 있을 때만) */}
          {signedIn && <GuestRunsMove />}
        </SettingsProvider>
      </AuthContext>
    </ThemeProvider>
  );
}
