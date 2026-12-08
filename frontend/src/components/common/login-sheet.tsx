/**
 * 로그인 필요 시트 (Figma: 로그인 필요 시트)
 *
 * "계정 없이 시작하기"로 들어온 사람이 글쓰기 · 좋아요 · 댓글처럼 계정이 있어야 하는 걸 누르면 아래에서 올라와요.
 * - 로그인하기: 로그인 화면으로
 * - 회원가입하기: 로그인 화면을 거쳐 회원가입 화면으로
 * - 로그인 · 가입이 끝나면 보던 화면으로 돌아와요 (lib/return-to.ts)
 *
 * 쓰는 법: const gate = useLoginGate();
 *   onPress={() => gate.check() && 좋아요()}   ← 로그인했으면 true, 아니면 시트를 띄우고 false
 *   화면 안에 {gate.sheet} 를 한 번 넣어 두세요
 */
import { router, useGlobalSearchParams, usePathname, useSegments } from 'expo-router';
import { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { BottomSheet } from '@/components/common/bottom-sheet';
import { Palette } from '@/constants/theme';
import { useAuth } from '@/hooks/use-auth';
import { hasToken } from '@/lib/api';
import { setReturnTo } from '@/lib/return-to';

const REASONS = ['러닝 기록과 주간 목표 저장', '알림과 내 정보 확인', '커뮤니티, 크루, 친구와 러닝'];

export function LoginSheet({ visible, onClose }: { visible: boolean; onClose: () => void }) {
  const { signOut } = useAuth();
  const pathname = usePathname(); // 지금 보고 있는 화면 주소 (예: /posts/12)
  const params = useGlobalSearchParams(); // 주소에 딸린 값들 (예: /crew/info?id=3 의 id)
  const segments = useSegments() as string[]; // 화면 파일 경로 조각 (예: ['posts', '[id]'])
  // 돌아올 주소 = 화면 주소 + ? 뒤 값. /posts/12의 12처럼 이미 주소 안에 들어 있는 값([id])은 다시 붙이지 않아요
  const returnPath = () => {
    const inPath = segments.filter((seg) => seg.startsWith('[')).map((seg) => seg.replace(/[\[\].]/g, ''));
    const query = Object.entries(params)
      .filter(([key, value]) => typeof value === 'string' && !inPath.includes(key))
      .map(([key, value]) => `${encodeURIComponent(key)}=${encodeURIComponent(value as string)}`)
      .join('&');
    return query ? `${pathname}?${query}` : pathname;
  };
  // signOut(): "계정 없이" 상태를 끝내면 _layout.tsx가 로그인 화면을 열어요
  const goLogin = () => {
    onClose();
    setReturnTo(returnPath()); // 로그인이 끝나면 이 화면으로 돌아와요
    signOut();
  };
  const goSignup = () => {
    onClose();
    setReturnTo(returnPath());
    signOut();
    // 로그인 화면이 열린 다음에 그 위로 회원가입 화면을 열어요
    setTimeout(() => router.push('/signup'), 0);
  };

  return (
    <BottomSheet visible={visible} onClose={onClose}>
      <Text style={styles.title}>로그인이 필요해요</Text>
      <Text style={styles.caption}>로그인하면 이런 걸 할 수 있어요.</Text>
      <View style={styles.box}>
        {REASONS.map((r) => (
          <View key={r} style={styles.reason}>
            <View style={styles.dot} />
            <Text style={styles.reasonText}>{r}</Text>
          </View>
        ))}
      </View>
      <Pressable style={[styles.button, styles.primary]} onPress={goLogin} accessibilityRole="button">
        <Text style={[styles.buttonLabel, styles.primaryLabel]}>로그인하기</Text>
      </Pressable>
      <Pressable style={[styles.button, styles.secondary]} onPress={goSignup} accessibilityRole="button">
        <Text style={styles.buttonLabel}>회원가입하기</Text>
      </Pressable>
    </BottomSheet>
  );
}

export function useLoginGate() {
  const [visible, setVisible] = useState(false);
  return {
    check: () => {
      if (hasToken()) return true;
      setVisible(true);
      return false;
    },
    sheet: <LoginSheet visible={visible} onClose={() => setVisible(false)} />,
  };
}

// Figma 크기 · 색 그대로
const styles = StyleSheet.create({
  title: {
    fontSize: 22,
    fontWeight: '900',
    color: Palette.ink,
  },
  caption: {
    marginTop: 6,
    fontSize: 14,
    color: Palette.muted,
  },
  box: {
    gap: 12,
    marginTop: 16,
    marginBottom: 20,
    paddingVertical: 16,
    paddingHorizontal: 18,
    borderRadius: 16,
    backgroundColor: '#ECEDF1',
  },
  reason: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  dot: {
    width: 5,
    height: 5,
    borderRadius: 3,
    backgroundColor: Palette.ink,
  },
  reasonText: {
    fontSize: 13,
    color: Palette.muted,
  },
  button: {
    height: 60,
    marginBottom: 10,
    borderRadius: 20,
    alignItems: 'center',
    justifyContent: 'center',
  },
  primary: {
    backgroundColor: Palette.ink,
  },
  secondary: {
    borderWidth: 1,
    borderColor: Palette.border,
    backgroundColor: Palette.surface,
  },
  buttonLabel: {
    fontSize: 17,
    fontWeight: '700',
    color: Palette.ink,
  },
  primaryLabel: {
    color: Palette.background,
  },
});
