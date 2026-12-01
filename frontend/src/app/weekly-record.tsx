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
import {
  getRunRecords,
  getWeeklyGoal,
  formatDuration,
  formatPace,
  RunRecord,
} from '../utils/runStorage';

const Palette = {
  background: '#F4F5F7',
  ink: '#212124',
  muted: '#767676',
  subText: '#8E9299',
  surface: '#FFFFFF',
  border: '#E5E5E5',
  accent: '#D9FA4B',
};

const WEEK_DAYS = ['월', '화', '수', '목', '금', '토', '일'];

export default function WeeklyRecordScreen() {
  const insets = useSafeAreaInsets();
  const router = useRouter();

  const [records, setRecords] = useState<RunRecord[]>([]);
  const [goalKm, setGoalKm] = useState(15);
  // 0: 이번 주, -1: 지난 주, -2: 지지난 주 ...
  const [weekOffset, setWeekOffset] = useState(0);

  useFocusEffect(
    useCallback(() => {
      getRunRecords().then(setRecords);
      getWeeklyGoal().then(setGoalKm);
    }, [])
  );

  // 선택된 주차(weekOffset)의 날짜 범위 및 기록 집계
  const weekViewData = useMemo(() => {
    const now = new Date();
    const todayIdx = now.getDay() === 0 ? 6 : now.getDay() - 1;

    // 기준 주 월요일 00:00 계산
    const baseMonday = new Date(now);
    baseMonday.setDate(now.getDate() - todayIdx + weekOffset * 7);
    baseMonday.setHours(0, 0, 0, 0);

    const baseSunday = new Date(baseMonday);
    baseSunday.setDate(baseMonday.getDate() + 6);
    baseSunday.setHours(23, 59, 59, 999);

    // 주차 타이틀 (예: "12월 1주차", "11.30 ~ 12.06")
    const monthNum = baseMonday.getMonth() + 1;
    const weekOfMonth = Math.ceil(baseMonday.getDate() / 7);
    const titleLabel = `${monthNum}월 ${weekOfMonth}주차`;

    const pad = (n: number) => String(n).padStart(2, '0');
    const rangeLabel = `${baseMonday.getMonth() + 1}.${pad(baseMonday.getDate())} ~ ${
      baseSunday.getMonth() + 1
    }.${pad(baseSunday.getDate())}`;

    // 해당 주차 기록 필터링
    const weekRuns = records.filter((r) => {
      const d = new Date(r.isoDate);
      return d >= baseMonday && d <= baseSunday;
    });

    const dailyDist = [0, 0, 0, 0, 0, 0, 0];
    weekRuns.forEach((r) => {
      const d = new Date(r.isoDate);
      const idx = d.getDay() === 0 ? 6 : d.getDay() - 1;
      dailyDist[idx] += r.distanceKm;
    });

    const totalDist = weekRuns.reduce((s, r) => s + r.distanceKm, 0);
    const totalSec = weekRuns.reduce((s, r) => s + r.durationSec, 0);
    const avgPaceSec = totalDist > 0 ? totalSec / totalDist : 0;
    const remainKm = Math.max(0, goalKm - totalDist);

    return {
      titleLabel,
      rangeLabel,
      isCurrentWeek: weekOffset === 0,
      todayIdx,
      weekRuns,
      totalDistText: totalDist.toFixed(1),
      remainText:
        totalDist >= goalKm
          ? '목표를 달성했어요!'
          : `${remainKm.toFixed(1)}km 남았어요`,
      progressPercent: Math.min(100, (totalDist / goalKm) * 100),
      count: weekRuns.length,
      totalDurationText: totalSec > 0 ? formatDuration(totalSec) : '00:00',
      avgPaceText: formatPace(avgPaceSec),
      dailyBars: WEEK_DAYS.map((day, idx) => ({
        day,
        dist: Number(dailyDist[idx].toFixed(1)),
        isDone: dailyDist[idx] > 0,
        isToday: weekOffset === 0 && idx === todayIdx,
      })),
    };
  }, [records, goalKm, weekOffset]);

  const maxBarDist = Math.max(4, ...weekViewData.dailyBars.map((b) => b.dist));

  return (
    <View style={[styles.screen, { paddingTop: insets.top }]}>
      {/* 상단 헤더 */}
      <View style={styles.header}>
        <TouchableOpacity style={styles.backBtn} onPress={() => router.back()}>
          <Feather name="chevron-left" size={26} color={Palette.ink} />
        </TouchableOpacity>
        <Text style={styles.headerTitle}>주간 러닝</Text>
        <View style={styles.backBtn} />
      </View>

      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.content}>
        {/* 주차 네비게이터 */}
        <View style={styles.weekNavRow}>
          <TouchableOpacity
            style={styles.navArrowBtn}
            onPress={() => setWeekOffset((prev) => prev - 1)}
          >
            <Feather name="chevron-left" size={20} color={Palette.ink} />
          </TouchableOpacity>

          <View style={styles.weekTitleBox}>
            <Text style={styles.weekTitleText}>{weekViewData.titleLabel}</Text>
            <Text style={styles.weekRangeText}>{weekViewData.rangeLabel}</Text>
          </View>

          <TouchableOpacity
            style={styles.navArrowBtn}
            disabled={weekViewData.isCurrentWeek}
            onPress={() => setWeekOffset((prev) => Math.min(0, prev + 1))}
          >
            <Feather
              name="chevron-right"
              size={20}
              color={weekViewData.isCurrentWeek ? '#D1D5DB' : Palette.ink}
            />
          </TouchableOpacity>
        </View>

        {/* 검은색 주간 요약 카드 */}
        <View style={styles.darkSummaryCard}>
          <Text style={styles.darkCardLabel}>
            {weekViewData.isCurrentWeek ? '이번 주 러닝' : '주간 러닝'}
          </Text>

          <View style={styles.darkDistRow}>
            <View style={styles.darkDistLeft}>
              <Text style={styles.darkBigDist}>{weekViewData.totalDistText}</Text>
              <Text style={styles.darkGoalText}>/ {goalKm} km</Text>
            </View>
            <Text style={styles.remainText}>{weekViewData.remainText}</Text>
          </View>

          <View style={styles.darkTrack}>
            <View
              style={[
                styles.darkTrackFill,
                { width: `${weekViewData.progressPercent}%` },
              ]}
            />
          </View>

          <View style={styles.dotsRow}>
            {weekViewData.dailyBars.map((item) => (
              <View key={item.day} style={styles.dotCol}>
                <View
                  style={[
                    styles.dayCircle,
                    item.isDone && styles.dayCircleDone,
                    item.isToday && !item.isDone && styles.dayCircleToday,
                  ]}
                />
                <Text
                  style={[
                    styles.dayText,
                    item.isToday && { color: Palette.surface, fontWeight: '800' },
                  ]}
                >
                  {item.day}
                </Text>
              </View>
            ))}
          </View>
        </View>

        {/* 3단 서브 지표 카드 (러닝 횟수 / 총 시간 / 평균 페이스) */}
        <View style={styles.subMetricsRow}>
          <View style={styles.subMetricCard}>
            <Text style={styles.subMetricLabel}>러닝</Text>
            <Text style={styles.subMetricVal}>
              {weekViewData.count} <Text style={styles.subMetricUnit}>회</Text>
            </Text>
          </View>

          <View style={styles.subMetricCard}>
            <Text style={styles.subMetricLabel}>총 시간</Text>
            <Text style={styles.subMetricVal}>{weekViewData.totalDurationText}</Text>
          </View>

          <View style={styles.subMetricCard}>
            <Text style={styles.subMetricLabel}>평균 페이스</Text>
            <Text style={styles.subMetricVal}>{weekViewData.avgPaceText}</Text>
          </View>
        </View>

        {/* 요일별 거리 막대 그래프 카드 */}
        <View style={styles.barCard}>
          <Text style={styles.sectionCardTitle}>요일별 거리</Text>

          <View style={styles.barsContainer}>
            {weekViewData.dailyBars.map((bar) => {
              const barHeight =
                bar.dist > 0
                  ? Math.max(14, Math.round((bar.dist / maxBarDist) * 110))
                  : 5;

              return (
                <View key={bar.day} style={styles.barCol}>
                  <Text style={styles.barTopNum}>
                    {bar.dist > 0 ? bar.dist.toFixed(1) : ''}
                  </Text>

                  <View style={styles.barSlot}>
                    <View
                      style={[
                        styles.barRect,
                        {
                          height: barHeight,
                          backgroundColor:
                            bar.dist > 0
                              ? bar.isToday
                                ? Palette.accent
                                : Palette.ink
                              : '#E5E7EB',
                        },
                        bar.isToday &&
                          bar.dist > 0 && {
                            borderWidth: 1.5,
                            borderColor: Palette.ink,
                          },
                      ]}
                    />
                  </View>

                  <Text
                    style={[
                      styles.barDayLabel,
                      bar.isToday && { color: Palette.ink, fontWeight: '900' },
                    ]}
                  >
                    {bar.day}
                  </Text>
                </View>
              );
            })}
          </View>
        </View>

        {/* 이번 주 기록 리스트 카드 */}
        <View style={styles.recordsCard}>
          <Text style={styles.sectionCardTitle}>
            {weekViewData.isCurrentWeek ? '이번 주 기록' : '주간 기록'}
          </Text>

          {weekViewData.weekRuns.length === 0 ? (
            <View style={styles.emptyWrap}>
              <Text style={styles.emptyText}>아직 기록된 러닝이 없어요</Text>
            </View>
          ) : (
            weekViewData.weekRuns.map((run, idx) => (
              <View
                key={run.id}
                style={[
                  styles.runItemRow,
                  idx < weekViewData.weekRuns.length - 1 && styles.runItemBorder,
                ]}
              >
                <View style={styles.runItemLeft}>
                  <Text style={styles.runItemDate}>{run.dateLabel}</Text>
                  <Text style={styles.runItemTitle}>{run.title}</Text>
                </View>

                <View style={styles.runItemRight}>
                  <Text style={styles.runItemDist}>{run.distanceKm.toFixed(2)} km</Text>
                  <Text style={styles.runItemMeta}>
                    {formatDuration(run.durationSec)} · {formatPace(run.paceSecPerKm)}
                  </Text>
                </View>
              </View>
            ))
          )}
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
  content: { paddingHorizontal: 20, paddingTop: 6 },
  weekNavRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 36, marginBottom: 18 },
  navArrowBtn: { padding: 8 },
  weekTitleBox: { alignItems: 'center', gap: 3 },
  weekTitleText: { fontSize: 18, fontWeight: '900', color: Palette.ink },
  weekRangeText: { fontSize: 12, color: Palette.subText, fontWeight: '600' },
  darkSummaryCard: { backgroundColor: Palette.ink, borderRadius: 26, padding: 22, marginBottom: 14 },
  darkCardLabel: { fontSize: 13, fontWeight: '600', color: '#B8BDC6', marginBottom: 10 },
  darkDistRow: { flexDirection: 'row', alignItems: 'baseline', justifyContent: 'space-between', marginBottom: 16 },
  darkDistLeft: { flexDirection: 'row', alignItems: 'baseline', gap: 8 },
  darkBigDist: { fontSize: 44, fontWeight: '900', color: Palette.surface, letterSpacing: -1 },
  darkGoalText: { fontSize: 16, fontWeight: '600', color: '#9CA3AF' },
  remainText: { fontSize: 13, color: '#9CA3AF', fontWeight: '600' },
  darkTrack: { height: 8, borderRadius: 999, backgroundColor: '#32353D', overflow: 'hidden', marginBottom: 20 },
  darkTrackFill: { height: '100%', borderRadius: 999, backgroundColor: Palette.accent },
  dotsRow: { flexDirection: 'row', justifyContent: 'space-between' },
  dotCol: { alignItems: 'center', gap: 8 },
  dayCircle: { width: 34, height: 34, borderRadius: 17, backgroundColor: '#32353D' },
  dayCircleDone: { backgroundColor: Palette.accent },
  dayCircleToday: { backgroundColor: Palette.surface },
  dayText: { fontSize: 12, color: '#9CA3AF', fontWeight: '600' },
  subMetricsRow: { flexDirection: 'row', gap: 10, marginBottom: 14 },
  subMetricCard: { flex: 1, backgroundColor: Palette.surface, borderRadius: 20, paddingVertical: 18, paddingHorizontal: 14, borderWidth: 1, borderColor: Palette.border, gap: 8 },
  subMetricLabel: { fontSize: 12, color: Palette.muted, fontWeight: '600' },
  subMetricVal: { fontSize: 22, fontWeight: '900', color: Palette.ink },
  subMetricUnit: { fontSize: 14, fontWeight: '700', color: Palette.ink },
  barCard: { backgroundColor: Palette.surface, borderRadius: 24, padding: 22, borderWidth: 1, borderColor: Palette.border, marginBottom: 14 },
  sectionCardTitle: { fontSize: 17, fontWeight: '900', color: Palette.ink, marginBottom: 16 },
  barsContainer: { flexDirection: 'row', alignItems: 'flex-end', justifyContent: 'space-between', height: 155 },
  barCol: { flex: 1, alignItems: 'center', justifyContent: 'flex-end' },
  barTopNum: { fontSize: 12, fontWeight: '700', color: Palette.muted, marginBottom: 8, height: 16 },
  barSlot: { height: 110, justifyContent: 'flex-end', alignItems: 'center' },
  barRect: { width: 22, borderRadius: 7 },
  barDayLabel: { fontSize: 12, color: Palette.muted, fontWeight: '600', marginTop: 10 },
  recordsCard: { backgroundColor: Palette.surface, borderRadius: 24, paddingHorizontal: 22, paddingTop: 22, paddingBottom: 12, borderWidth: 1, borderColor: Palette.border },
  emptyWrap: { paddingVertical: 28, alignItems: 'center' },
  emptyText: { fontSize: 14, color: Palette.subText, fontWeight: '600' },
  runItemRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingVertical: 14 },
  runItemBorder: { borderBottomWidth: 1, borderBottomColor: '#F1F2F4' },
  runItemLeft: { gap: 3 },
  runItemDate: { fontSize: 12, color: Palette.subText, fontWeight: '600' },
  runItemTitle: { fontSize: 15, fontWeight: '800', color: Palette.ink },
  runItemRight: { alignItems: 'flex-end', gap: 3 },
  runItemDist: { fontSize: 16, fontWeight: '900', color: Palette.ink },
  runItemMeta: { fontSize: 12, color: Palette.muted },
});