/**
 * 주간 러닝 (Figma: 주간 러닝, 주간 러닝 - 지난 주 · 목표 달성 · 빈 화면)
 * 들어오는 곳: 홈 "이번 주 러닝" 카드
 * 화면 내용은 기록 통계 주간 탭과 같아서 components/records/weekly-view.tsx에 있어요.
 */
import { StyleSheet, View } from 'react-native';

import { ScreenHeader } from '@/components/common/screen-header';
import { WeeklyView } from '@/components/records/weekly-view';
import { Palette } from '@/constants/theme';

export default function WeeklyRunScreen() {
  return (
    <View style={styles.screen}>
      <ScreenHeader title="주간 러닝" />
      <WeeklyView />
    </View>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: Palette.background,
  },
});
