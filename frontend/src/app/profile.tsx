import { router } from 'expo-router';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { ComingSoon } from '@/components/common/coming-soon';
import { ScreenHeader } from '@/components/common/screen-header';
import { Palette } from '@/constants/theme';

export default function ProfileScreen() {
  return (
    // 내 정보는 탭이 아니라 홈 오른쪽 위 버튼으로 들어오는 화면이라, 뒤로가기 헤더가 있어요 (Figma "내 정보")
    <View style={styles.screen}>
      <ScreenHeader title="내 정보" />
      <ComingSoon title="내 정보" />
      {/* TODO(임시 입구): 내 정보 화면이 만들어지면 그 화면의 메뉴(내 러닝 기록 · 설정)로 옮기고 이 버튼들은 지워요 */}
      <View style={styles.buttons}>
        <Pressable style={styles.button} onPress={() => router.push('/my-records')} accessibilityRole="button">
          <Text style={styles.label}>내 러닝 기록 (임시)</Text>
        </Pressable>
        <Pressable style={styles.button} onPress={() => router.push('/settings')} accessibilityRole="button">
          <Text style={styles.label}>설정 열기 (임시)</Text>
        </Pressable>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: Palette.background,
  },
  buttons: {
    position: 'absolute',
    alignSelf: 'center',
    bottom: 140,
    gap: 10,
  },
  button: {
    alignItems: 'center',
    paddingVertical: 12,
    paddingHorizontal: 20,
    borderRadius: 999,
    backgroundColor: Palette.ink,
  },
  label: {
    fontSize: 14,
    fontWeight: '700',
    color: Palette.background,
  },
});
