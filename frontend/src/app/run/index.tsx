import AsyncStorage from '@react-native-async-storage/async-storage';
import { router, useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Svg, { Path, Polygon } from 'react-native-svg';

import { Palette } from '@/constants/theme';
import { getRunRecords, STORAGE_KEYS } from '@/utils/runStorage';

const DARK_TRACK = '#2E3137';
const DARK_TEXT = '#C9CBD1';
const WEEK = ['월', '화', '수', '목', '금', '토', '일'];

function getCurrentWeekRange() {
  const now = new Date();
  const day = now.getDay();
  const diffToMon = day === 0 ? -6 : 1 - day;
  const monday = new Date(now);
  monday.setHours(0, 0, 0, 0);
  monday.setDate(now.getDate() + diffToMon);

  const sunday = new Date(monday);
  sunday.setDate(monday.getDate() + 6);
  sunday.setHours(23, 59, 59, 999);
  return { monday, sunday };
}

function getTodayLabel() {
  const idx = new Date().getDay();
  return WEEK[idx === 0 ? 6 : idx - 1];
}

function getRemainingDaysInWeek() {
  const day = new Date().getDay(); // 0(일) ~ 6(토)
  return day === 0 ? 1 : 8 - day;
}

export default function RunModeSelectScreen() {
  const insets = useSafeAreaInsets();
  const [weeklyKm, setWeeklyKm] = useState(0);
  const [goalKm, setGoalKm] = useState(15);
  const [runDays, setRunDays] = useState<string[]>([]);

  const loadWeeklySummary = useCallback(async () => {
    try {
      const records = await getRunRecords();
      const savedGoal = await AsyncStorage.getItem(STORAGE_KEYS.GOAL_KM);
      const currentGoal = savedGoal ? Number(savedGoal) : 15;
      setGoalKm(currentGoal);

      const { monday, sunday } = getCurrentWeekRange();
      let thisWeekTotal = 0;
      const activeDaySet = new Set<string>();

      for (const rec of records) {
        const d = new Date(rec.date);
        if (d >= monday && d <= sunday) {
          thisWeekTotal += Number(rec.distanceKm) || 0;
          const dayIdx = d.getDay();
          activeDaySet.add(WEEK[dayIdx === 0 ? 6 : dayIdx - 1]);
        }
      }

      setWeeklyKm(thisWeekTotal);
      setRunDays(Array.from(activeDaySet));
    } catch (e) {
      console.warn('러닝 시작 화면 데이터 로드 실패:', e);
    }
  }, []);

  useFocusEffect(
    useCallback(() => {
      loadWeeklySummary();
    }, [loadWeeklySummary])
  );

  const todayLabel = getTodayLabel();
  const leftKm = Math.max(goalKm - weeklyKm, 0);
  const remainingDays = getRemainingDaysInWeek();
  const dailyRecommendKm = leftKm > 0 ? leftKm / remainingDays : 0;

  return (
    <View style={[styles.screen, { paddingTop: insets.top + 12, paddingBottom: Math.max(insets.bottom, 20) }]}>
      <View style={styles.topBar}>
        <Pressable
          style={styles.closeButton}
          onPress={() => router.back()}
          accessibilityRole="button"
          accessibilityLabel="닫기">
          <Svg width={24} height={24} viewBox="0 0 24 24" fill="none">
            <Path
              d="M18 6L6 18M6 6L18 18"
              stroke={Palette.ink}
              strokeWidth={2}
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          </Svg>
        </Pressable>
      </View>

      <View style={styles.header}>
        <Text style={styles.title}>어떻게 달릴까요?</Text>
        <Text style={styles.subtitle}>오늘의 러닝 방식을 골라주세요</Text>
      </View>

      {/* 이번 주 러닝 요약 카드 (실제 기록 연동, 초기값 0.0) */}
      <View style={styles.weekCard}>
        <Text style={styles.weekLabel}>이번 주 러닝</Text>

        <View style={styles.progress}>
          <View style={styles.distanceRow}>
            <View style={styles.distanceValue}>
              <Text style={styles.distance}>
                {weeklyKm.toFixed(1)} / {goalKm}
              </Text>
              <Text style={styles.distanceUnit}>km</Text>
            </View>
            <Text style={styles.leftText}>{leftKm.toFixed(1)}km 남았어요</Text>
          </View>
          <View style={styles.track}>
            <View
              style={[
                styles.trackFill,
                { width: `${Math.min(weeklyKm / Math.max(goalKm, 1), 1) * 100}%` },
              ]}
            />
          </View>
        </View>

        <View style={styles.week}>
          {WEEK.map((day) => (
            <View key={day} style={styles.day}>
              <View
                style={[
                  styles.dayDot,
                  runDays.includes(day) && styles.dayDotDone,
                  day === todayLabel && styles.dayDotToday,
                ]}
              />
              <Text style={[styles.dayLabel, day === todayLabel && styles.dayLabelToday]}>
                {day}
              </Text>
            </View>
          ))}
        </View>

        <View style={styles.divider} />

        <View style={styles.recommendRow}>
          <View style={styles.recommendBadge}>
            <Text style={styles.recommendBadgeText}>오늘 추천</Text>
          </View>
          <Text style={styles.recommendText}>
            {leftKm > 0 ? (
              <>
                <Text style={styles.recommendBold}>하루 {dailyRecommendKm.toFixed(1)}km씩</Text> {remainingDays}일이면 목표 달성
              </>
            ) : (
              <Text style={styles.recommendBold}>이번 주 목표를 달성했어요!</Text>
            )}
          </Text>
        </View>
      </View>

      {/* 러닝 방식 선택 카드들 */}
      <View style={styles.options}>
        <Pressable
          style={styles.optionCard}
          onPress={() => router.push('/run/countdown')}
          accessibilityRole="button">
          <View style={styles.optionTextWrap}>
            <Text style={styles.optionTitle}>바로 러닝</Text>
            <Text style={styles.optionDesc}>코스 없이 원하는 만큼 달려요</Text>
          </View>
          <View style={styles.optionCircle}>
            <Svg width={16} height={16} viewBox="0 0 24 24" fill="none">
              <Polygon points="8,5 19,12 8,19" fill={Palette.ink} />
            </Svg>
          </View>
        </Pressable>

        <Pressable
          style={styles.optionCard}
          onPress={() => router.push('/run/goal')}
          accessibilityRole="button">
          <View style={styles.optionTextWrap}>
            <Text style={styles.optionTitle}>목표 정하고 달리기</Text>
            <Text style={styles.optionDesc}>거리나 시간 목표를 정해서 달려요</Text>
          </View>
          <View style={styles.optionCircle}>
            <Svg width={18} height={18} viewBox="0 0 24 24" fill="none">
              <Path
                d="M9 18L15 12L9 6"
                stroke={Palette.ink}
                strokeWidth={2}
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            </Svg>
          </View>
        </Pressable>

        <Pressable
          style={styles.optionCard}
          onPress={() => router.push('/run/course')}
          accessibilityRole="button">
          <View style={styles.optionTextWrap}>
            <Text style={styles.optionTitle}>코스 정하기</Text>
            <Text style={styles.optionDesc}>추천 코스를 따라 달려요</Text>
          </View>
          <View style={styles.optionCircle}>
            <Svg width={18} height={18} viewBox="0 0 24 24" fill="none">
              <Path
                d="M9 18L15 12L9 6"
                stroke={Palette.ink}
                strokeWidth={2}
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            </Svg>
          </View>
        </Pressable>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: Palette.background,
    paddingHorizontal: 20,
  },
  topBar: {
    flexDirection: 'row',
    justifyContent: 'flex-end',
  },
  closeButton: {
    width: 40,
    height: 40,
    alignItems: 'center',
    justifyContent: 'center',
  },
  header: {
    gap: 6,
    marginTop: 4,
    marginBottom: 20,
  },
  title: {
    fontSize: 28,
    fontWeight: '900',
    color: Palette.ink,
  },
  subtitle: {
    fontSize: 15,
    color: Palette.muted,
  },
  weekCard: {
    gap: 16,
    padding: 20,
    borderRadius: 20,
    backgroundColor: Palette.ink,
    marginBottom: 14,
  },
  weekLabel: {
    fontSize: 14,
    fontWeight: '700',
    color: Palette.surface,
  },
  progress: {
    gap: 10,
  },
  distanceRow: {
    flexDirection: 'row',
    alignItems: 'baseline',
    justifyContent: 'space-between',
  },
  distanceValue: {
    flexDirection: 'row',
    alignItems: 'baseline',
    gap: 4,
  },
  distance: {
    fontSize: 32,
    fontWeight: '800',
    color: Palette.surface,
  },
  distanceUnit: {
    fontSize: 15,
    fontWeight: '700',
    color: Palette.surface,
  },
  leftText: {
    fontSize: 13,
    fontWeight: '500',
    color: DARK_TEXT,
  },
  track: {
    height: 10,
    borderRadius: 999,
    backgroundColor: DARK_TRACK,
    overflow: 'hidden',
  },
  trackFill: {
    height: '100%',
    borderRadius: 999,
    backgroundColor: Palette.accent,
  },
  week: {
    flexDirection: 'row',
    gap: 4,
  },
  day: {
    flex: 1,
    alignItems: 'center',
    gap: 6,
  },
  dayDot: {
    width: 34,
    height: 34,
    borderRadius: 17,
    backgroundColor: DARK_TRACK,
  },
  dayDotDone: {
    backgroundColor: Palette.accent,
  },
  dayDotToday: {
    backgroundColor: Palette.surface,
  },
  dayLabel: {
    fontSize: 12,
    fontWeight: '500',
    color: DARK_TEXT,
  },
  dayLabelToday: {
    fontWeight: '700',
    color: Palette.surface,
  },
  divider: {
    height: 1,
    backgroundColor: '#2E3137',
  },
  recommendRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  recommendBadge: {
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 999,
    backgroundColor: '#008FFF',
  },
  recommendBadgeText: {
    fontSize: 12,
    fontWeight: '700',
    color: '#FFFFFF',
  },
  recommendText: {
    fontSize: 13,
    color: DARK_TEXT,
  },
  recommendBold: {
    fontWeight: '700',
    color: Palette.surface,
  },
  options: {
    gap: 12,
  },
  optionCard: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 20,
    paddingHorizontal: 22,
    borderRadius: 20,
    backgroundColor: Palette.surface,
  },
  optionTextWrap: {
    gap: 4,
  },
  optionTitle: {
    fontSize: 18,
    fontWeight: '800',
    color: Palette.ink,
  },
  optionDesc: {
    fontSize: 13,
    color: Palette.muted,
  },
  optionCircle: {
    width: 42,
    height: 42,
    borderRadius: 21,
    backgroundColor: '#ECEEF1',
    alignItems: 'center',
    justifyContent: 'center',
  },
});