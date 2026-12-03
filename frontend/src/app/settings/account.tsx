/**
 * 계정 관리 (Figma: 계정 관리, 계정 관리 - 로그아웃 확인, 계정 관리 - 비밀번호 변경 완료)
 * 들어오는 곳: 설정 → 계정 관리
 *
 * - 이메일은 서버의 내 정보(GET /api/members/me), 차단한 친구 수는 서버 차단 목록(GET /api/blocks)이에요.
 *   차단을 풀고 돌아오면 수가 바로 맞게, 이 화면이 보일 때마다 다시 받아요.
 * - 계정 없이 시작했으면 "로그인하지 않았어요"만 보이고, 비밀번호 · 차단 · 탈퇴 줄은 숨겨요.
 *   로그아웃 자리는 "로그인하기"예요 (누르면 로그인 화면으로).
 */
import { router, useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { ConfirmDialog } from '@/components/common/confirm-dialog';
import { ScreenHeader } from '@/components/common/screen-header';
import { SettingRow, SettingSection } from '@/components/settings/setting-list';
import { Palette } from '@/constants/theme';
import { useAuth } from '@/hooks/use-auth';
import { api, hasToken } from '@/lib/api';

export default function AccountScreen() {
  const { signOut } = useAuth();
  const [logoutOpen, setLogoutOpen] = useState(false); // 로그아웃 확인 팝업이 열려 있는지
  const member = hasToken(); // 계정으로 로그인했는지 (계정 없이 시작했으면 false)
  const [email, setEmail] = useState('');
  const [blockedCount, setBlockedCount] = useState<number | null>(null);

  useFocusEffect(
    useCallback(() => {
      if (!hasToken()) return;
      api<{ email: string }>('GET', '/api/members/me')
        .then((me) => setEmail(me.email))
        .catch(() => {});
      api<unknown[]>('GET', '/api/blocks')
        .then((list) => setBlockedCount(list.length))
        .catch(() => {});
    }, []),
  );

  // 계정 없이 시작: 로그인하기만
  if (!member) {
    return (
      <View style={styles.screen}>
        <ScreenHeader title="계정 관리" />
        <View style={styles.content}>
          <SettingSection title="내 계정">
            <SettingRow title="이메일" value="로그인하지 않았어요" />
          </SettingSection>
          <SettingSection>
            {/* signOut: 로그인 상태를 끄면 로그인 화면이 열려요 */}
            <SettingRow title="로그인하기" onPress={signOut} />
          </SettingSection>
        </View>
      </View>
    );
  }

  return (
    <View style={styles.screen}>
      <ScreenHeader title="계정 관리" />

      <View style={styles.content}>
        <SettingSection title="내 계정">
          <SettingRow title="이메일" value={email} />
          <SettingRow title="로그인 방식" value="이메일" />
          <SettingRow title="비밀번호 변경" onPress={() => router.push('/settings/password')} />
          <SettingRow
            title="차단한 친구"
            value={blockedCount === null ? '' : `${blockedCount}명`}
            onPress={() => router.push('/settings/blocked-friends')}
          />
        </SettingSection>

        <SettingSection>
          <SettingRow title="로그아웃" onPress={() => setLogoutOpen(true)} />
        </SettingSection>

        <SettingSection>
          <SettingRow
            title="회원 탈퇴"
            description="탈퇴하면 기록이 모두 삭제돼요"
            danger
            onPress={() => router.push('/settings/withdraw')}
          />
        </SettingSection>
      </View>

      <ConfirmDialog
        visible={logoutOpen}
        title="로그아웃할까요?"
        message="다시 로그인하면 러닝 기록과 저장한 코스를 그대로 볼 수 있어요."
        confirmLabel="로그아웃"
        onCancel={() => setLogoutOpen(false)}
        onConfirm={() => {
          setLogoutOpen(false);
          // signOut(): 로그인 토큰(폰에 저장한 것까지)을 지우고, 로그인 상태가 false가 되면 _layout.tsx의 Stack.Protected가
          // 설정·탭 화면을 막고 로그인 화면으로 보내요. 그래서 뒤로가기로 돌아올 수 없어요.
          signOut();
        }}
      />

    </View>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: Palette.background,
  },
  content: {
    gap: 20,
    paddingTop: 8,
    paddingHorizontal: 20,
  },
});
