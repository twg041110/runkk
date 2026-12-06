/**
 * 주간 러닝 (Figma: 주간 러닝, 주간 러닝 - 지난 주 · 목표 달성 · 빈 화면)
 * 들어오는 곳: 홈 "이번 주 러닝" 카드
 * 이번 주만 보여요 (다른 주는 내 정보 → 기록 통계 주간 탭에서 넘겨 보거나 골라요).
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
      <WeeklyView navigable={false} />
    </View>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: Palette.background,
  },
});
