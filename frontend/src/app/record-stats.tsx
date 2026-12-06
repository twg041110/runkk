/**
 * 기록 통계 (Figma: 기록 통계 / 주간, 기록 통계 / 월간)
 * 들어오는 곳: 내 정보 → 기록 통계
 *
 * 맨 위 [주간 | 월간] 버튼으로 바꿔요.
 * - 주간: 주간 러닝 화면과 같은 내용 (components/records/weekly-view.tsx)
 * - 월간: 그 달 거리 · 지난달 비교 · 주차별 거리 · 최근 6개월 거리 (components/records/monthly-view.tsx)
 */
import { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { ScreenHeader } from '@/components/common/screen-header';
import { MonthlyView } from '@/components/records/monthly-view';
import { WeeklyView } from '@/components/records/weekly-view';
import { Palette } from '@/constants/theme';

export default function RecordStatsScreen() {
  const [tab, setTab] = useState<'week' | 'month'>('week');

  // 주간 · 월간 버튼 (각 화면의 맨 위에 들어가요)
  const toggle = (
    <View style={styles.toggle}>
      {(['week', 'month'] as const).map((t) => (
        <Pressable
          key={t}
          style={[styles.option, tab === t && styles.optionOn]}
          onPress={() => setTab(t)}
          accessibilityRole="tab"
          accessibilityState={{ selected: tab === t }}>
          <Text style={[styles.optionLabel, tab === t && styles.optionLabelOn]}>{t === 'week' ? '주간' : '월간'}</Text>
        </Pressable>
      ))}
    </View>
  );

  return (
    <View style={styles.screen}>
      <ScreenHeader title="기록 통계" />
      {tab === 'week' ? <WeeklyView top={toggle} /> : <MonthlyView top={toggle} />}
    </View>
  );
}

// Figma 크기 · 색 그대로
const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: Palette.background,
  },
  toggle: {
    flexDirection: 'row',
    padding: 4,
    borderRadius: 12,
    backgroundColor: Palette.border,
  },
  option: {
    flex: 1,
    alignItems: 'center',
    paddingVertical: 9,
    borderRadius: 9,
  },
  optionOn: {
    backgroundColor: '#FFFFFF',
  },
  optionLabel: {
    fontSize: 14,
    fontWeight: '500',
    color: Palette.muted,
  },
  optionLabelOn: {
    fontWeight: '700',
    color: Palette.ink,
  },
});
