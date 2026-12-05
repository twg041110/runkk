import AsyncStorage from '@react-native-async-storage/async-storage';
import { router, useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Svg, { Path } from 'react-native-svg';

import { Palette } from '@/constants/theme';
import { fetchMyRuns } from '@/lib/runs';
import { STORAGE_KEYS } from '@/utils/runStorage';

const CHALLENGE_GOAL_KM = 10;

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

export default function ChallengeScreen() {
  const insets = useSafeAreaInsets();
  const [weeklyKm, setWeeklyKm] = useState(0);
  const [bestWeekKm, setBestWeekKm] = useState(0);
  const [joined, setJoined] = useState(false);

  const loadChallengeData = useCallback(async () => {
    try {
      const records = await fetchMyRuns(); // 로그인했으면 서버 기록, 계정 없이면 폰 기록
      const savedBest = await AsyncStorage.getItem(STORAGE_KEYS.BEST_WEEK_KM);

      const { monday, sunday } = getCurrentWeekRange();
      let thisWeekTotal = 0;

      for (const rec of records) {
        const d = new Date(rec.date);
        if (d >= monday && d <= sunday) {
          thisWeekTotal += Number(rec.distanceKm) || 0;
        }
      }

      setWeeklyKm(thisWeekTotal);
      const prevBest = savedBest ? Number(savedBest) : 0;
      setBestWeekKm(Math.max(prevBest, thisWeekTotal));
    } catch (e) {
      console.warn('챌린지 데이터 로드 실패:', e);
    }
  }, []);

  useFocusEffect(
    useCallback(() => {
      loadChallengeData();
    }, [loadChallengeData])
  );

  const leftKm = Math.max(CHALLENGE_GOAL_KM - weeklyKm, 0);
  const progressPct = Math.min(weeklyKm / CHALLENGE_GOAL_KM, 1) * 100;

  return (
    <View style={styles.screen}>
      <View style={[styles.header, { paddingTop: insets.top + 12 }]}>
        <Pressable
          style={styles.backButton}
          onPress={() => router.back()}
          accessibilityRole="button"
          accessibilityLabel="뒤로 가기">
          <Svg width={24} height={24} viewBox="0 0 24 24" fill="none">
            <Path
              d="M15 18L9 12L15 6"
              stroke={Palette.ink}
              strokeWidth={2}
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          </Svg>
        </Pressable>
        <Text style={styles.headerTitle}>챌린지</Text>
        <View style={styles.backButton} />
      </View>

      <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
        {/* 이번 주 챌린지 배너 */}
        <View style={styles.heroCard}>
          <View style={styles.heroTop}>
            <Text style={styles.heroSub}>이번 주 챌린지</Text>
            <View style={styles.dDayBadge}>
              <Text style={styles.dDayText}>D-3</Text>
            </View>
          </View>
          <Text style={styles.heroTitle}>한강 러닝 10km 함께 달리기</Text>
          <Text style={styles.heroMeta}>
            나의 주간 최고기록 {bestWeekKm.toFixed(1)} km
          </Text>
          <View style={styles.darkTrack}>
            <View style={[styles.accentFill, { width: `${progressPct}%` }]} />
          </View>
        </View>

        {/* 내 진행 현황 (실제 러닝 기록 연동, 초기값 0.0) */}
        <View style={styles.card}>
          <Text style={styles.cardTitle}>내 진행</Text>
          <View style={styles.distanceRow}>
            <Text style={styles.distanceBig}>{weeklyKm.toFixed(1)}</Text>
            <Text style={styles.distanceGoal}>/ {CHALLENGE_GOAL_KM} km</Text>
          </View>
          <View style={styles.lightTrack}>
            <View style={[styles.inkFill, { width: `${progressPct}%` }]} />
          </View>
          <Text style={styles.leftText}>
            {leftKm > 0
              ? `목표까지 ${leftKm.toFixed(1)} km 남았어요`
              : '이번 주 챌린지 목표를 달성했어요!'}
          </Text>
        </View>

        {/* 참여 러너 TOP 3 */}
        <View style={styles.card}>
          <Text style={styles.cardTitle}>참여 러너 TOP 3</Text>
          <View style={styles.rankList}>
            <View style={styles.rankRow}>
              <View style={[styles.rankBadge, styles.rankBadgeFirst]}>
                <Text style={styles.rankNumFirst}>1</Text>
              </View>
              <Text style={styles.rankName}>나 (내 기록)</Text>
              <Text style={styles.rankKm}>{weeklyKm.toFixed(1)} km</Text>
            </View>
            <View style={styles.divider} />
            <View style={styles.rankRow}>
              <View style={styles.rankBadge}>
                <Text style={styles.rankNum}>2</Text>
              </View>
              <Text style={styles.rankName}>주간 최고기록</Text>
              <Text style={styles.rankKm}>{bestWeekKm.toFixed(1)} km</Text>
            </View>
          </View>
        </View>
      </ScrollView>

      <View style={[styles.footer, { paddingBottom: Math.max(insets.bottom, 16) }]}>
        <Pressable
          style={[styles.ctaButton, joined && styles.ctaButtonJoined]}
          onPress={() => setJoined((prev) => !prev)}
          accessibilityRole="button">
          <Text style={[styles.ctaText, joined && styles.ctaTextJoined]}>
            {joined ? '챌린지 참여 중' : '챌린지 참여하기'}
          </Text>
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
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingBottom: 12,
  },
  backButton: {
    width: 40,
    height: 40,
    alignItems: 'center',
    justifyContent: 'center',
  },
  headerTitle: {
    fontSize: 18,
    fontWeight: '700',
    color: Palette.ink,
  },
  content: {
    paddingHorizontal: 20,
    paddingTop: 8,
    paddingBottom: 24,
    gap: 14,
  },
  heroCard: {
    padding: 20,
    borderRadius: 20,
    backgroundColor: Palette.ink,
    gap: 10,
  },
  heroTop: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  heroSub: {
    fontSize: 13,
    fontWeight: '600',
    color: '#A1A5AE',
  },
  dDayBadge: {
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 999,
    backgroundColor: Palette.accent,
  },
  dDayText: {
    fontSize: 12,
    fontWeight: '800',
    color: Palette.ink,
  },
  heroTitle: {
    fontSize: 21,
    fontWeight: '800',
    color: Palette.surface,
  },
  heroMeta: {
    fontSize: 13,
    color: '#C9CBD1',
  },
  darkTrack: {
    height: 8,
    marginTop: 4,
    borderRadius: 999,
    backgroundColor: '#2E3137',
    overflow: 'hidden',
  },
  accentFill: {
    height: '100%',
    borderRadius: 999,
    backgroundColor: Palette.accent,
  },
  card: {
    padding: 20,
    borderRadius: 20,
    backgroundColor: Palette.surface,
    gap: 12,
  },
  cardTitle: {
    fontSize: 16,
    fontWeight: '700',
    color: Palette.ink,
  },
  distanceRow: {
    flexDirection: 'row',
    alignItems: 'baseline',
    gap: 6,
  },
  distanceBig: {
    fontSize: 34,
    fontWeight: '900',
    color: Palette.ink,
  },
  distanceGoal: {
    fontSize: 15,
    fontWeight: '600',
    color: Palette.muted,
  },
  lightTrack: {
    height: 8,
    borderRadius: 999,
    backgroundColor: '#E5E7EB',
    overflow: 'hidden',
  },
  inkFill: {
    height: '100%',
    borderRadius: 999,
    backgroundColor: Palette.ink,
  },
  leftText: {
    fontSize: 13,
    color: Palette.muted,
  },
  rankList: {
    gap: 12,
    marginTop: 4,
  },
  rankRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  rankBadge: {
    width: 28,
    height: 28,
    borderRadius: 14,
    backgroundColor: '#ECEEF1',
    alignItems: 'center',
    justifyContent: 'center',
  },
  rankBadgeFirst: {
    backgroundColor: Palette.accent,
  },
  rankNum: {
    fontSize: 13,
    fontWeight: '700',
    color: Palette.muted,
  },
  rankNumFirst: {
    fontSize: 13,
    fontWeight: '800',
    color: Palette.ink,
  },
  rankName: {
    flex: 1,
    fontSize: 15,
    fontWeight: '600',
    color: Palette.ink,
  },
  rankKm: {
    fontSize: 15,
    fontWeight: '600',
    color: Palette.muted,
  },
  divider: {
    height: 1,
    backgroundColor: '#F0F1F4',
  },
  footer: {
    paddingHorizontal: 20,
    paddingTop: 12,
    backgroundColor: Palette.background,
  },
  ctaButton: {
    height: 54,
    borderRadius: 999,
    backgroundColor: Palette.ink,
    alignItems: 'center',
    justifyContent: 'center',
  },
  ctaButtonJoined: {
    backgroundColor: Palette.accent,
  },
  ctaText: {
    fontSize: 16,
    fontWeight: '700',
    color: Palette.surface,
  },
  ctaTextJoined: {
    color: Palette.ink,
  },
});