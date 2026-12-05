/**
 * 주간 목표 (Figma: 주간 목표 설정)
 * 들어오는 곳: 내 정보 → 주간 목표 (로그인한 사람만. 주소의 km = 지금 목표)
 *
 * - − / + 로 1km씩, 아래 칩(5 · 10 · 15 · 20 · 30km)으로 바로 골라요 (1 ~ 100km)
 * - 추천: 최근 4주 동안 일주일에 평균 몇 km 달렸는지 보고, 그보다 조금 높은 5km 단위를 추천해요 (8.7km → 10km).
 *   최근 4주에 기록이 없으면 추천 카드는 안 보여요. 누르면 그 값으로 바뀌어요
 * - 저장하기: 서버에 저장(PATCH /api/members/me)하고 내 정보로 돌아가서 "주간 목표를 15km로 저장했어요"
 */
import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useState, type ReactNode } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { MinusIcon, PlusIcon } from '@/components/common/icons';
import { ScreenHeader } from '@/components/common/screen-header';
import { Palette } from '@/constants/theme';
import { errorMessage } from '@/lib/api';
import { setProfileNotice, updateMe } from '@/lib/me';
import { fetchMyRuns } from '@/lib/runs';

const GOAL_CHIPS = [5, 10, 15, 20, 30]; // 자주 고르는 주간 목표 (km)
const MIN_KM = 1;
const MAX_KM = 100;
const CARD_LABEL = '#C9CBD1'; // 검은 카드의 작은 글자 (Figma)

export default function WeeklyGoalScreen() {
  const insets = useSafeAreaInsets();
  const params = useLocalSearchParams<{ km?: string }>();
  const [goalKm, setGoalKm] = useState(Number(params.km) || 15); // 목표가 없었으면 15km부터
  const [avgKm, setAvgKm] = useState(0); // 최근 4주 일주일 평균 거리
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    const since = new Date(Date.now() - 28 * 24 * 60 * 60 * 1000);
    fetchMyRuns(since)
      .then((list) => setAvgKm(list.reduce((s, r) => s + r.distanceKm, 0) / 4))
      .catch(() => {}); // 못 받으면 추천 카드만 안 보여요
  }, []);

  // 평균보다 조금 높은 5km 단위 (8.7 → 10, 10 → 10, 0.4 → 5)
  const recommendKm = Math.min(Math.max(Math.ceil(avgKm / 5) * 5, 5), MAX_KM);

  const save = async () => {
    if (saving) return;
    setSaving(true);
    setError('');
    try {
      await updateMe({ weeklyGoalKm: goalKm });
      setProfileNotice(`주간 목표를 ${goalKm}km로 저장했어요`);
      router.back();
    } catch (e) {
      setError(errorMessage(e));
      setSaving(false);
    }
  };

  return (
    <View style={styles.screen}>
      <ScreenHeader title="주간 목표" />
      <View style={styles.content}>
        <Text style={styles.title}>{'일주일에 몇 km를\n달려볼까요?'}</Text>
        <Text style={styles.subtitle}>목표는 이번 주부터 바로 적용돼요</Text>

        <View style={styles.stepper}>
          <RoundButton a11y="1km 줄이기" disabled={goalKm <= MIN_KM} onPress={() => setGoalKm(goalKm - 1)}>
            <MinusIcon color={Palette.ink} size={22} />
          </RoundButton>
          <View style={styles.valueRow}>
            <Text style={styles.value}>{goalKm}</Text>
            <Text style={styles.unit}>km</Text>
          </View>
          <RoundButton a11y="1km 늘리기" disabled={goalKm >= MAX_KM} onPress={() => setGoalKm(goalKm + 1)}>
            <PlusIcon color={Palette.ink} size={22} />
          </RoundButton>
        </View>

        <View style={styles.chips}>
          {GOAL_CHIPS.map((km) => (
            <Pressable
              key={km}
              style={[styles.chip, km === goalKm && styles.chipOn]}
              onPress={() => setGoalKm(km)}
              accessibilityRole="button"
              accessibilityState={{ selected: km === goalKm }}>
              <Text style={[styles.chipText, km === goalKm && styles.chipTextOn]}>{km}km</Text>
            </Pressable>
          ))}
        </View>

        {avgKm > 0 && (
          <Pressable style={styles.recommend} onPress={() => setGoalKm(recommendKm)} accessibilityRole="button">
            <View style={styles.badge}>
              <Text style={styles.badgeText}>추천</Text>
            </View>
            <View style={styles.recommendText}>
              <Text style={styles.recommendTitle}>{recommendKm}km는 어때요?</Text>
              <Text style={styles.recommendCaption}>최근 4주 동안 평균 {avgKm.toFixed(1)}km를 달렸어요</Text>
            </View>
          </Pressable>
        )}
      </View>

      <View style={[styles.bottom, { paddingBottom: insets.bottom + 32 }]}>
        {error !== '' && <Text style={styles.error}>{error}</Text>}
        <Pressable
          style={styles.button}
          onPress={save}
          accessibilityRole="button"
          accessibilityLabel="저장하기"
          accessibilityState={{ busy: saving }}>
          {saving ? <ActivityIndicator color={Palette.background} /> : <Text style={styles.buttonLabel}>저장하기</Text>}
        </Pressable>
      </View>
    </View>
  );
}

function RoundButton({ a11y, disabled, onPress, children }: { a11y: string; disabled: boolean; onPress: () => void; children: ReactNode }) {
  return (
    <Pressable
      style={[styles.round, disabled && styles.dim]}
      onPress={onPress}
      disabled={disabled}
      accessibilityRole="button"
      accessibilityLabel={a11y}>
      {children}
    </Pressable>
  );
}

// Figma 크기 · 색 그대로
const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: Palette.background,
  },
  content: {
    flex: 1,
    gap: 16,
    paddingTop: 8,
    paddingHorizontal: 20,
  },
  title: {
    fontSize: 26,
    fontWeight: '900',
    color: Palette.ink,
  },
  subtitle: {
    fontSize: 15,
    color: Palette.muted,
  },
  stepper: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 20,
    paddingTop: 20,
    paddingBottom: 12,
  },
  round: {
    width: 52,
    height: 52,
    borderRadius: 26,
    borderWidth: 1,
    borderColor: Palette.border,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: Palette.surface,
  },
  dim: {
    opacity: 0.4,
  },
  valueRow: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    gap: 4,
  },
  value: {
    fontSize: 56,
    fontWeight: '900',
    color: Palette.ink,
  },
  unit: {
    paddingBottom: 12,
    fontSize: 18,
    fontWeight: '700',
    color: Palette.muted,
  },
  chips: {
    flexDirection: 'row',
    justifyContent: 'center',
    gap: 8,
  },
  chip: {
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: Palette.border,
    backgroundColor: Palette.surface,
  },
  chipOn: {
    borderColor: Palette.ink,
    backgroundColor: Palette.ink,
  },
  chipText: {
    fontSize: 13,
    fontWeight: '500',
    color: Palette.muted,
  },
  chipTextOn: {
    fontWeight: '700',
    color: '#FFFFFF',
  },
  recommend: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingHorizontal: 18,
    paddingVertical: 16,
    borderRadius: 16,
    backgroundColor: Palette.ink,
  },
  badge: {
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 999,
    backgroundColor: Palette.accent,
  },
  badgeText: {
    fontSize: 11,
    fontWeight: '900',
    color: Palette.ink,
  },
  recommendText: {
    flex: 1,
    gap: 2,
  },
  recommendTitle: {
    fontSize: 15,
    fontWeight: '700',
    color: '#FFFFFF',
  },
  recommendCaption: {
    fontSize: 13,
    fontWeight: '500',
    color: CARD_LABEL,
  },
  bottom: {
    gap: 10,
    paddingTop: 8,
    paddingHorizontal: 20,
  },
  error: {
    textAlign: 'center',
    fontSize: 13,
    color: Palette.alert,
  },
  button: {
    alignItems: 'center',
    justifyContent: 'center',
    height: 56,
    borderRadius: 14,
    backgroundColor: Palette.ink,
  },
  buttonLabel: {
    fontSize: 17,
    fontWeight: '700',
    color: Palette.background,
  },
});
