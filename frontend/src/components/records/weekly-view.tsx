/**
 * 주간 기록 (Figma: 주간 러닝, 주간 러닝 - 지난 주 · 목표 달성 · 빈 화면, 기록 통계 / 주간)
 * 주간 러닝 화면(weekly-run.tsx)과 기록 통계 주간 탭(record-stats.tsx)이 같이 써요. top: 맨 위에 둘 것(기록 통계의 주간 · 월간 버튼)
 * navigable: 주를 넘길 수 있는지. 홈에서 들어오는 주간 러닝은 이번 주만 보여서 false, 기록 통계 주간 탭은 true
 *
 * - "< 12월 1주차 >": (기록 통계에서만) 주를 넘겨요. 이번 주보다 뒤(미래)로는 못 가요
 *   몇째 주인지는 그 주 목요일이 있는 달로 세요 (10.26 ~ 11.1 → 목요일 10.29 → 10월 5주차)
 *   가운데 "12월 1주차"를 누르면 아래에서 휠(년 · 월 · 주차)이 올라와서 바로 그 주로 갈 수 있어요
 * - 검은 카드: 그 주 거리 / 주간 목표, 진행 막대, 달린 요일(오늘은 흰 동그라미)
 *   이번 주는 "6.6km 남았어요", 지난 주들은 "7.8km 부족했어요", 목표를 넘으면 "목표 달성!"
 * - 러닝 횟수 · 총 시간 · 평균 페이스, 요일별 거리 막대, 그 주 기록(누르면 기록 상세)
 * - 주간 목표 수정: 주간 목표 화면(weekly-goal.tsx). 계정 없이 들어왔으면 로그인 시트
 * 기록은 lib/runs.ts의 fetchMyRuns로 받아서 앱에서 그 주만 골라 계산해요 (로그인했으면 서버, 계정 없이면 폰).
 * 서버에는 지금 주간 목표 하나만 있어서, 지난 주들도 지금 목표로 비교해요.
 */
import AsyncStorage from '@react-native-async-storage/async-storage';
import { router, useFocusEffect } from 'expo-router';
import { useCallback, useState, type ReactNode } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { BottomSheet } from '@/components/common/bottom-sheet';
import { ChevronRightIcon } from '@/components/common/icons';
import { useLoginGate } from '@/components/common/login-sheet';
import { Toast } from '@/components/common/toast';
import { WheelPicker } from '@/components/common/wheel-picker';
import {
  BarChart,
  DARK_TEXT,
  DARK_TRACK,
  dayIndex,
  FIRST_YEAR,
  firstThursday,
  mondayOf,
  monthDay,
  PeriodNav,
  PickerFrame,
  Stats,
  styles as parts,
  WEEK,
  WEEK_MS,
  weekIdOf,
  weeksIn,
  type WeekId,
} from '@/components/records/parts';
import { Palette } from '@/constants/theme';
import { hasToken } from '@/lib/api';
import { fetchMe, takeProfileNotice } from '@/lib/me';
import { fetchMyRuns, takeRunNotice, type RunItem } from '@/lib/runs';
import { formatDuration, formatPace } from '@/utils/run-format';
import { STORAGE_KEYS } from '@/utils/runStorage';

/** "12월 1주차" */
function weekName(monday: Date) {
  const { month, week } = weekIdOf(monday);
  return `${month}월 ${week}주차`;
}

/** 몇 년 몇 월 몇째 주 → 그 주가 이번 주에서 몇 주 전인지 (offset) */
function offsetOf({ year, month, week }: WeekId) {
  const monday = firstThursday(year, month);
  monday.setDate(monday.getDate() - 3 + (week - 1) * 7);
  return Math.round((mondayOf(0).getTime() - monday.getTime()) / WEEK_MS);
}

/** 기록 줄 아래 글자: "오전 6:40" */
function timeLabel(d: Date) {
  const h = d.getHours();
  return `${h < 12 ? '오전' : '오후'} ${h % 12 || 12}:${String(d.getMinutes()).padStart(2, '0')}`;
}

export function WeeklyView({ top, navigable = true }: { top?: ReactNode; navigable?: boolean }) {
  const insets = useSafeAreaInsets();
  const gate = useLoginGate();
  const [offset, setOffset] = useState(0); // 0 = 이번 주, 1 = 지난 주, ...
  const [records, setRecords] = useState<RunItem[] | null>(null); // null = 받는 중
  const [goalKm, setGoalKm] = useState<number | null>(null); // 주간 목표 (안 정했으면 null)
  const [notice, setNotice] = useState('');
  const [pickerOpen, setPickerOpen] = useState(false); // 주 고르기 휠 시트가 열려 있는지

  const monday = mondayOf(offset);
  const sunday = new Date(monday);
  sunday.setDate(monday.getDate() + 6);
  // 이번 주 · 지난 주, 그보다 전은 "11월 3주차"
  const name = offset === 0 ? '이번 주' : offset === 1 ? '지난 주' : weekName(monday);

  // 화면이 보일 때마다 (처음 · 주를 넘겼을 때 · 주간 목표를 바꾸고 돌아왔을 때) 그 주 기록과 목표를 받아요
  useFocusEffect(
    useCallback(() => {
      let cancelled = false;
      const from = mondayOf(offset);
      const to = mondayOf(offset - 1);
      fetchMyRuns(from)
        .then((list) => !cancelled && setRecords(list.filter((r) => new Date(r.date) < to))) // 최신 기록부터 (받은 순서 그대로)
        .catch(() => !cancelled && setRecords([])); // 서버에 연결되지 않으면 빈 화면
      // 주간 목표: 로그인했으면 서버, 계정 없이면 폰에 저장된 값(없으면 15km, 홈과 같아요)
      (hasToken()
        ? fetchMe().then((me) => (me.weeklyGoalKm == null ? null : Number(me.weeklyGoalKm)))
        : AsyncStorage.getItem(STORAGE_KEYS.GOAL_KM).then((v) => (v ? Number(v) : 15))
      )
        .then((g) => !cancelled && setGoalKm(g))
        .catch(() => {});
      // 주간 목표 화면에서 저장하고 돌아오면 "주간 목표를 15km로 저장했어요", 기록 상세에서 지우고 돌아오면 "기록을 삭제했어요"
      const message = takeProfileNotice() || takeRunNotice();
      if (message) setNotice(message);
      return () => {
        cancelled = true;
      };
    }, [offset]),
  );

  const goTo = (next: number) => {
    if (next === offset) return;
    setRecords(null);
    setOffset(Math.max(next, 0));
  };

  const list = records ?? [];
  const totalKm = list.reduce((s, r) => s + r.distanceKm, 0);
  const totalSec = list.reduce((s, r) => s + r.durationSec, 0);
  const dayKm = WEEK.map((_, i) => list.filter((r) => dayIndex(new Date(r.date)) === i).reduce((s, r) => s + r.distanceKm, 0));
  const todayIdx = offset === 0 ? dayIndex(new Date()) : -1; // 지난 주들은 오늘 표시가 없어요
  const achieved = goalKm !== null && totalKm >= goalKm;
  const leftKm = goalKm === null ? 0 : goalKm - totalKm;

  return (
    <View style={styles.flex}>
      <ScrollView contentContainerStyle={[styles.content, { paddingBottom: insets.bottom + 32 }]}>
        {top}
        {navigable ? (
          <PeriodNav
            title={weekName(monday)}
            range={`${monthDay(monday)} ~ ${monthDay(sunday)}`}
            unit="주"
            canNext={offset > 0}
            onMove={(diff) => goTo(offset + diff)}
            onPick={() => setPickerOpen(true)}
          />
        ) : (
          // 이번 주만: 화살표 · 주 고르기 없이 몇째 주인지만 보여요
          <View style={parts.navText}>
            <Text style={parts.navTitle}>{weekName(monday)}</Text>
            <Text style={parts.navRange}>
              {monthDay(monday)} ~ {monthDay(sunday)}
            </Text>
          </View>
        )}

        {/* 검은 요약 카드 (홈 "이번 주 러닝" 카드와 같은 모양) */}
        <View style={parts.card}>
          <Text style={parts.cardTitle}>{name} 러닝</Text>
          <View style={styles.progress}>
            <View style={parts.distanceRow}>
              <View style={parts.distanceValue}>
                <Text style={parts.distance}>
                  {/* 0km일 땐 Figma처럼 "0 / 15" */}
                  {totalKm === 0 ? '0' : totalKm.toFixed(1)}
                  {goalKm !== null && ` / ${goalKm}`}
                </Text>
                <Text style={parts.distanceUnit}>km</Text>
              </View>
              {goalKm !== null && (
                <Text style={parts.sideText}>
                  {achieved
                    ? '목표 달성!'
                    : `${Number(leftKm.toFixed(1))}km ${offset === 0 ? '남았어요' : '부족했어요'}`}
                </Text>
              )}
            </View>
            {goalKm !== null && (
              <View style={styles.track}>
                <View style={[styles.trackFill, { width: `${Math.min(totalKm / Math.max(goalKm, 1), 1) * 100}%` }]} />
              </View>
            )}
          </View>
          <View style={styles.days}>
            {WEEK.map((day, i) => (
              <View key={day} style={styles.day}>
                <View style={[styles.dot, dayKm[i] > 0 && styles.dotRan, i === todayIdx && styles.dotToday]} />
                <Text style={[styles.dayLabel, i === todayIdx && styles.dayLabelToday]}>{day}</Text>
              </View>
            ))}
          </View>
        </View>

        <Stats count={list.length} totalKm={totalKm} totalSec={totalSec} />
        <BarChart title="요일별 거리" bars={WEEK.map((day, i) => ({ label: day, km: dayKm[i], highlight: i === todayIdx }))} />

        <View style={parts.box}>
          <Text style={[parts.boxTitle, styles.listTitle]}>{name} 기록</Text>
          {records !== null && list.length === 0 ? (
            <View style={styles.empty}>
              <Text style={styles.emptyTitle}>{offset === 0 ? '이번 주 기록이 아직 없어요' : '이 주에는 러닝 기록이 없어요'}</Text>
              {offset === 0 && (
                <>
                  <Text style={styles.emptyText}>이번 주 첫 러닝을 시작해 보세요</Text>
                  <Pressable style={styles.startButton} onPress={() => router.push('/run')} accessibilityRole="button">
                    <Text style={styles.startLabel}>러닝 시작하기</Text>
                  </Pressable>
                </>
              )}
            </View>
          ) : (
            list.map((r, i) => {
              const d = new Date(r.date);
              return (
                <Pressable
                  key={r.id}
                  style={[styles.row, i > 0 && styles.rowLine]}
                  onPress={() => router.push({ pathname: '/records/[id]', params: { id: r.id } })}
                  accessibilityRole="button"
                  accessibilityLabel={`${monthDay(d)} ${r.title} ${r.distanceKm.toFixed(1)}km`}>
                  <View style={styles.rowText}>
                    <Text style={styles.rowDate}>
                      {monthDay(d)} ({WEEK[dayIndex(d)]})
                    </Text>
                    <Text style={styles.rowSub} numberOfLines={1}>
                      {timeLabel(d)} · {r.title}
                    </Text>
                  </View>
                  <View style={styles.rowRecord}>
                    <Text style={styles.rowKm}>{r.distanceKm.toFixed(1)}km</Text>
                    <Text style={styles.rowMeta}>
                      {formatDuration(r.durationSec)} · {formatPace(r.distanceKm * 1000, r.durationSec, 'km')}
                    </Text>
                  </View>
                  <ChevronRightIcon color={Palette.hint} size={18} />
                </Pressable>
              );
            })
          )}
        </View>

        <Pressable
          style={styles.goalButton}
          onPress={() => gate.check() && router.push({ pathname: '/weekly-goal', params: { km: String(goalKm ?? '') } })}
          accessibilityRole="button">
          <Text style={styles.goalLabel}>주간 목표 수정</Text>
        </Pressable>
      </ScrollView>
      <Toast message={notice} onHide={() => setNotice('')} />
      <BottomSheet visible={pickerOpen} onClose={() => setPickerOpen(false)}>
        {/* key: 열 때마다 새로 만들어서, 고르다 닫은 값이 남지 않게 해요 */}
        <WeekPicker
          key={String(pickerOpen)}
          initial={weekIdOf(monday)}
          onPick={(id) => {
            setPickerOpen(false);
            goTo(offsetOf(id));
          }}
        />
      </BottomSheet>
      {gate.sheet}
    </View>
  );
}

/** 주 고르기 (시트 안 내용): 년 · 월 · 주차 휠. 이번 주보다 뒤(미래)는 목록에 없어요 */
function WeekPicker({ initial, onPick }: { initial: WeekId; onPick: (id: WeekId) => void }) {
  // 휠에 없는 해(2026년보다 전)를 보고 있었으면 고를 수 있는 첫 주에서 시작해요
  const [draft, setDraft] = useState(initial.year < FIRST_YEAR ? { year: FIRST_YEAR, month: 1, week: 1 } : initial);
  const latest = weekIdOf(mondayOf(0)); // 이번 주 = 고를 수 있는 마지막 주
  const years = Array.from({ length: latest.year - FIRST_YEAR + 1 }, (_, i) => FIRST_YEAR + i);
  const lastMonth = draft.year === latest.year ? latest.month : 12;
  const lastWeek = draft.year === latest.year && draft.month === latest.month ? latest.week : weeksIn(draft.year, draft.month);
  const range = (n: number) => Array.from({ length: n }, (_, i) => String(i + 1));

  // 년 · 월을 바꿨을 때 그 달에 없는 주(예: 5주차)나 미래 주를 골라 둔 상태면, 고를 수 있는 마지막 주로 맞춰요
  const change = (next: Partial<WeekId>) => {
    const d = { ...draft, ...next };
    const maxMonth = d.year === latest.year ? latest.month : 12;
    d.month = Math.min(d.month, maxMonth);
    const maxWeek = d.year === latest.year && d.month === latest.month ? latest.week : weeksIn(d.year, d.month);
    d.week = Math.min(d.week, maxWeek);
    setDraft(d);
  };

  const monday = mondayOf(offsetOf(draft));
  const sunday = new Date(monday);
  sunday.setDate(monday.getDate() + 6);

  return (
    <PickerFrame
      title="몇째 주를 볼까요?"
      range={`${monthDay(monday)} ~ ${monthDay(sunday)}`}
      confirmLabel="이 주 보기"
      onConfirm={() => onPick(draft)}>
      <WheelPicker
        columns={[
          { items: years.map(String), selected: String(draft.year), onSelect: (v) => change({ year: Number(v) }), unit: '년' },
          { items: range(lastMonth), selected: String(draft.month), onSelect: (v) => change({ month: Number(v) }), unit: '월' },
          { items: range(lastWeek), selected: String(draft.week), onSelect: (v) => change({ week: Number(v) }), unit: '주차' },
        ]}
      />
    </PickerFrame>
  );
}

// Figma 크기 · 색 그대로 (검은 카드 · 상자 · 막대는 parts.tsx)
const styles = StyleSheet.create({
  flex: {
    flex: 1,
  },
  content: {
    gap: 12,
    paddingTop: 4,
    paddingHorizontal: 20,
  },
  progress: {
    gap: 10,
  },
  track: {
    height: 10,
    overflow: 'hidden',
    borderRadius: 999,
    backgroundColor: DARK_TRACK,
  },
  trackFill: {
    height: '100%',
    borderRadius: 999,
    backgroundColor: Palette.accent,
  },
  days: {
    flexDirection: 'row',
    gap: 4,
  },
  day: {
    flex: 1,
    alignItems: 'center',
    gap: 6,
  },
  dot: {
    width: 34,
    height: 34,
    borderRadius: 17,
    backgroundColor: DARK_TRACK,
  },
  dotRan: {
    backgroundColor: Palette.accent,
  },
  dotToday: {
    backgroundColor: Palette.surface,
  },
  dayLabel: {
    fontSize: 12,
    fontWeight: '500',
    color: DARK_TEXT,
  },
  dayLabelToday: {
    fontWeight: '700',
    color: '#FFFFFF',
  },
  listTitle: {
    paddingTop: 16,
    paddingBottom: 6,
    paddingLeft: 18,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingVertical: 14,
    paddingLeft: 18,
    paddingRight: 14,
  },
  rowLine: {
    borderTopWidth: 1,
    borderTopColor: Palette.border,
  },
  rowText: {
    flex: 1,
    gap: 2,
  },
  rowDate: {
    fontSize: 14,
    fontWeight: '700',
    color: Palette.ink,
  },
  rowSub: {
    fontSize: 12,
    color: Palette.muted,
  },
  rowRecord: {
    alignItems: 'flex-end',
    gap: 2,
  },
  rowKm: {
    fontSize: 15,
    fontWeight: '700',
    color: Palette.ink,
  },
  rowMeta: {
    fontSize: 12,
    fontWeight: '500',
    color: Palette.hint,
  },
  empty: {
    alignItems: 'center',
    gap: 8,
    paddingTop: 12,
    paddingBottom: 24,
  },
  emptyTitle: {
    fontSize: 16,
    fontWeight: '700',
    color: Palette.ink,
  },
  emptyText: {
    fontSize: 14,
    color: Palette.muted,
  },
  startButton: {
    marginTop: 8,
    paddingVertical: 12,
    paddingHorizontal: 22,
    borderRadius: 999,
    backgroundColor: Palette.ink,
  },
  startLabel: {
    fontSize: 15,
    fontWeight: '700',
    color: Palette.background,
  },
  goalButton: {
    alignItems: 'center',
    paddingVertical: 15,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: Palette.border,
    backgroundColor: Palette.surface,
  },
  goalLabel: {
    fontSize: 15,
    fontWeight: '700',
    color: Palette.ink,
  },
});
