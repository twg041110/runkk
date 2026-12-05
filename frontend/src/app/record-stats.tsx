import React, { useState, useCallback, useMemo } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Feather } from '@expo/vector-icons';
import { useRouter, useFocusEffect } from 'expo-router';
import { fetchMyRuns, type RunItem } from '@/lib/runs';
import { formatPace, formatDuration } from '../utils/runStorage';

const Palette = {
  background: '#F4F5F7',
  ink: '#212124',
  muted: '#767676',
  subText: '#8E9299',
  surface: '#FFFFFF',
  border: '#E5E5E5',
  accent: '#D9FA4B',
};

const WEEK_LABELS = ['월', '화', '수', '목', '금', '토', '일'];
const MONTH_WEEK_LABELS = ['1주', '2주', '3주', '4주', '5주'];

export default function RecordStatsScreen() {
  const insets = useSafeAreaInsets();
  const router = useRouter();

  const [tab, setTab] = useState<'weekly' | 'monthly'>('weekly');
  const [records, setRecords] = useState<RunItem[]>([]);

  useFocusEffect(
    useCallback(() => {
      // 로그인했으면 서버 기록, 계정 없이면 폰 기록. 서버에 연결되지 않으면 빈 기록
      fetchMyRuns().then(setRecords).catch(() => setRecords([]));
    }, [])
  );

  // 주간 / 월간 실제 데이터 집계
  const statsData = useMemo(() => {
    const now = new Date();

    if (tab === 'weekly') {
      // 이번 주 월요일 00:00 계산
      const dayOfWeek = now.getDay(); // 0(일) ~ 6(토)
      const diffToMon = dayOfWeek === 0 ? -6 : 1 - dayOfWeek;
      const monday = new Date(now);
      monday.setDate(now.getDate() + diffToMon);
      monday.setHours(0, 0, 0, 0);

      const sunday = new Date(monday);
      sunday.setDate(monday.getDate() + 6);
      sunday.setHours(23, 59, 59, 999);

      const dailyDistances = [0, 0, 0, 0, 0, 0, 0]; // 월~일
      const filtered = records.filter((r) => {
        const d = new Date(r.date);
        return d >= monday && d <= sunday;
      });

      filtered.forEach((r) => {
        const d = new Date(r.date);
        const idx = d.getDay() === 0 ? 6 : d.getDay() - 1;
        dailyDistances[idx] += r.distanceKm;
      });

      const totalDist = filtered.reduce((s, r) => s + r.distanceKm, 0);
      const totalSec = filtered.reduce((s, r) => s + r.durationSec, 0);
      const totalCal = filtered.reduce((s, r) => s + (r.calories || 0), 0);
      const maxSingleDist =
        filtered.length > 0 ? Math.max(...filtered.map((r) => r.distanceKm)) : 0;
      const avgPaceSec = totalDist > 0 ? totalSec / totalDist : 0;

      return {
        periodTitle: '이번 주 러닝 거리',
        totalDistText: totalDist.toFixed(1),
        count: filtered.length,
        avgPaceText: formatPace(avgPaceSec),
        totalDurationText: totalSec > 0 ? formatDuration(totalSec) : '00:00',
        maxDistText: `${maxSingleDist.toFixed(1)} km`,
        caloriesText: `${totalCal} kcal`,
        bars: WEEK_LABELS.map((label, idx) => ({
          label,
          value: Number(dailyDistances[idx].toFixed(1)),
          isToday: idx === (now.getDay() === 0 ? 6 : now.getDay() - 1),
        })),
      };
    } else {
      // 이번 달 집계
      const year = now.getFullYear();
      const month = now.getMonth();
      const weekBuckets = [0, 0, 0, 0, 0];

      const filtered = records.filter((r) => {
        const d = new Date(r.date);
        return d.getFullYear() === year && d.getMonth() === month;
      });

      filtered.forEach((r) => {
        const d = new Date(r.date);
        const weekIdx = Math.min(4, Math.floor((d.getDate() - 1) / 7));
        weekBuckets[weekIdx] += r.distanceKm;
      });

      const totalDist = filtered.reduce((s, r) => s + r.distanceKm, 0);
      const totalSec = filtered.reduce((s, r) => s + r.durationSec, 0);
      const totalCal = filtered.reduce((s, r) => s + (r.calories || 0), 0);
      const maxSingleDist =
        filtered.length > 0 ? Math.max(...filtered.map((r) => r.distanceKm)) : 0;
      const avgPaceSec = totalDist > 0 ? totalSec / totalDist : 0;
      const currentWeekIdx = Math.min(4, Math.floor((now.getDate() - 1) / 7));

      return {
        periodTitle: `${month + 1}월 러닝 거리`,
        totalDistText: totalDist.toFixed(1),
        count: filtered.length,
        avgPaceText: formatPace(avgPaceSec),
        totalDurationText: totalSec > 0 ? formatDuration(totalSec) : '00:00',
        maxDistText: `${maxSingleDist.toFixed(1)} km`,
        caloriesText: `${totalCal} kcal`,
        bars: MONTH_WEEK_LABELS.map((label, idx) => ({
          label,
          value: Number(weekBuckets[idx].toFixed(1)),
          isToday: idx === currentWeekIdx,
        })),
      };
    }
  }, [records, tab]);

  const maxBarValue = Math.max(5, ...statsData.bars.map((b) => b.value));

  return (
    <View style={[styles.screen, { paddingTop: insets.top }]}>
      <View style={styles.header}>
        <TouchableOpacity style={styles.backBtn} onPress={() => router.back()}>
          <Feather name="chevron-left" size={26} color={Palette.ink} />
        </TouchableOpacity>
        <Text style={styles.headerTitle}>기록 통계</Text>
        <View style={styles.backBtn} />
      </View>

      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.content}>
        {/* 주간 / 월간 세그먼트 탭 */}
        <View style={styles.tabBar}>
          <TouchableOpacity
            style={[styles.tabBtn, tab === 'weekly' && styles.tabBtnActive]}
            activeOpacity={0.85}
            onPress={() => setTab('weekly')}
          >
            <Text style={[styles.tabText, tab === 'weekly' && styles.tabTextActive]}>
              주간
            </Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={[styles.tabBtn, tab === 'monthly' && styles.tabBtnActive]}
            activeOpacity={0.85}
            onPress={() => setTab('monthly')}
          >
            <Text style={[styles.tabText, tab === 'monthly' && styles.tabTextActive]}>
              월간
            </Text>
          </TouchableOpacity>
        </View>

        {/* 메인 차트 카드 */}
        <View style={styles.chartCard}>
          <Text style={styles.periodLabel}>{statsData.periodTitle}</Text>
          <View style={styles.bigDistRow}>
            <Text style={styles.bigDistNum}>{statsData.totalDistText}</Text>
            <Text style={styles.bigDistUnit}>km</Text>
          </View>

          {/* 막대 그래프 영역 */}
          <View style={styles.chartArea}>
            {statsData.bars.map((bar, idx) => {
              const heightRatio = bar.value > 0 ? Math.max(0.08, bar.value / maxBarValue) : 0.04;
              const barHeight = Math.round(heightRatio * 120);

              return (
                <View key={idx} style={styles.barCol}>
                  <Text style={styles.barValueText}>
                    {bar.value > 0 ? bar.value : ''}
                  </Text>
                  <View style={styles.barTrack}>
                    <View
                      style={[
                        styles.barFill,
                        {
                          height: barHeight,
                          backgroundColor:
                            bar.value > 0
                              ? bar.isToday
                                ? Palette.accent
                                : Palette.ink
                              : '#ECEEF2',
                        },
                      ]}
                    />
                  </View>
                  <Text
                    style={[
                      styles.barLabel,
                      bar.isToday && { color: Palette.ink, fontWeight: '900' },
                    ]}
                  >
                    {bar.label}
                  </Text>
                </View>
              );
            })}
          </View>
        </View>

        {/* 상세 지표 2x2 그리드 */}
        <View style={styles.gridRow}>
          <View style={styles.metricCard}>
            <Text style={styles.metricLabel}>러닝 횟수</Text>
            <Text style={styles.metricVal}>{statsData.count}회</Text>
          </View>

          <View style={styles.metricCard}>
            <Text style={styles.metricLabel}>평균 페이스</Text>
            <Text style={styles.metricVal}>{statsData.avgPaceText}</Text>
          </View>
        </View>

        <View style={styles.gridRow}>
          <View style={styles.metricCard}>
            <Text style={styles.metricLabel}>누적 시간</Text>
            <Text style={styles.metricVal}>{statsData.totalDurationText}</Text>
          </View>

          <View style={styles.metricCard}>
            <Text style={styles.metricLabel}>최장 거리</Text>
            <Text style={styles.metricVal}>{statsData.maxDistText}</Text>
          </View>
        </View>

        <View style={styles.calorieCard}>
          <Text style={styles.metricLabel}>소모 칼로리</Text>
          <Text style={styles.calorieVal}>{statsData.caloriesText}</Text>
        </View>

        <View style={{ height: 80 }} />
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: Palette.background },
  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 16, height: 52 },
  backBtn: { width: 44, height: 40, justifyContent: 'center' },
  headerTitle: { fontSize: 18, fontWeight: '900', color: Palette.ink },
  content: { paddingHorizontal: 20, paddingTop: 8 },
  tabBar: { flexDirection: 'row', backgroundColor: '#E8EAEE', borderRadius: 14, padding: 4, marginBottom: 16 },
  tabBtn: { flex: 1, paddingVertical: 10, borderRadius: 11, alignItems: 'center' },
  tabBtnActive: { backgroundColor: Palette.surface },
  tabText: { fontSize: 14, fontWeight: '700', color: Palette.muted },
  tabTextActive: { color: Palette.ink, fontWeight: '900' },
  chartCard: { backgroundColor: Palette.surface, borderRadius: 24, padding: 22, borderWidth: 1, borderColor: Palette.border, marginBottom: 14 },
  periodLabel: { fontSize: 13, fontWeight: '600', color: Palette.muted, marginBottom: 6 },
  bigDistRow: { flexDirection: 'row', alignItems: 'baseline', gap: 6, marginBottom: 24 },
  bigDistNum: { fontSize: 36, fontWeight: '900', color: Palette.ink },
  bigDistUnit: { fontSize: 16, fontWeight: '800', color: Palette.ink },
  chartArea: { flexDirection: 'row', alignItems: 'flex-end', justifyContent: 'space-between', height: 165, paddingTop: 10 },
  barCol: { flex: 1, alignItems: 'center', justifyContent: 'flex-end' },
  barValueText: { fontSize: 11, fontWeight: '700', color: Palette.muted, marginBottom: 6, height: 14 },
  barTrack: { height: 120, justifyContent: 'flex-end', alignItems: 'center' },
  barFill: { width: 22, borderRadius: 8 },
  barLabel: { fontSize: 12, fontWeight: '600', color: Palette.subText, marginTop: 10 },
  gridRow: { flexDirection: 'row', gap: 12, marginBottom: 12 },
  metricCard: { flex: 1, backgroundColor: Palette.surface, borderRadius: 20, padding: 20, borderWidth: 1, borderColor: Palette.border, gap: 8 },
  metricLabel: { fontSize: 13, color: Palette.muted, fontWeight: '600' },
  metricVal: { fontSize: 22, fontWeight: '900', color: Palette.ink },
  calorieCard: { backgroundColor: Palette.ink, borderRadius: 20, padding: 20, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  calorieVal: { fontSize: 22, fontWeight: '900', color: Palette.accent },
});