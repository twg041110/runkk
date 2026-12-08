/**
 * 월간 기록 (Figma: 기록 통계 / 월간). 기록 통계 화면(record-stats.tsx)의 월간 탭이에요. top: 맨 위에 둘 것(주간 · 월간 버튼)
 *
 * - "< 2026년 10월 >": 달을 넘겨요. 이번 달보다 뒤(미래)로는 못 가요. 가운데를 누르면 휠(년 · 월)로 바로 골라요
 * - 검은 카드: 그 달 거리 + "지난달보다 +4.3km"(줄었으면 -, 같으면 "지난달과 같아요"). 달 목표는 없어서 진행 막대는 없어요
 * - 러닝 횟수 · 총 시간 · 평균 페이스
 * - 주차별 거리: 그 달 기록만 1주 ~ 4주(5주)로 나눠요. 달 첫날 · 마지막 날이 다른 달 주에 걸쳐 있으면 1주 · 마지막 주에 넣어서,
 *   막대를 다 더하면 그 달 거리와 같아요. 이번 주는 노란 막대
 * - 최근 6개월 거리: 보고 있는 달까지 6개월. 보고 있는 달은 노란 막대
 * 기록은 lib/runs.ts의 fetchMyRuns로 받아서 앱에서 계산해요 (로그인했으면 서버, 계정 없이면 폰). 그 달 기록 목록은 "내 러닝 기록" 화면에 있어요.
 */
import { useFocusEffect } from 'expo-router';
import { useCallback, useState, type ReactNode } from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { BottomSheet } from '@/components/common/bottom-sheet';
import { WheelPicker } from '@/components/common/wheel-picker';
import {
  BarChart,
  dayIndex,
  FIRST_YEAR,
  firstThursday,
  PeriodNav,
  PickerFrame,
  Stats,
  styles as parts,
  WEEK_MS,
  weeksIn,
} from '@/components/records/parts';
import { fetchMyRuns, type RunItem } from '@/lib/runs';

type MonthId = { year: number; month: number }; // month: 1 ~ 12

/** 이번 달에서 offset달 전 1일 0시 (offset 0 = 이번 달, -1 = 다음 달) */
function monthStart(offset: number) {
  const now = new Date();
  return new Date(now.getFullYear(), now.getMonth() - offset, 1);
}

const idOf = (d: Date): MonthId => ({ year: d.getFullYear(), month: d.getMonth() + 1 });

/** 몇 년 몇 월 → 이번 달에서 몇 달 전인지 (offset) */
function offsetOf({ year, month }: MonthId) {
  const now = new Date();
  return (now.getFullYear() - year) * 12 + (now.getMonth() + 1 - month);
}

/** "10.1 ~ 10.31" */
function rangeOf(start: Date) {
  const last = new Date(start.getFullYear(), start.getMonth() + 1, 0);
  return `${start.getMonth() + 1}.1 ~ ${start.getMonth() + 1}.${last.getDate()}`;
}

/** 그 달 몇째 주에 들어가는 날인지 (1부터). 다른 달 주에 걸친 날은 1주 · 마지막 주로 */
function weekOfMonth(date: Date, { year, month }: MonthId) {
  const week1 = firstThursday(year, month);
  week1.setDate(week1.getDate() - 3); // 1주 월요일
  const monday = new Date(date.getFullYear(), date.getMonth(), date.getDate() - dayIndex(date));
  const k = Math.round((monday.getTime() - week1.getTime()) / WEEK_MS) + 1;
  return Math.min(Math.max(k, 1), weeksIn(year, month));
}

const sumKm = (list: RunItem[]) => list.reduce((s, r) => s + r.distanceKm, 0);
const between = (list: RunItem[], from: Date, to: Date) =>
  list.filter((r) => {
    const d = new Date(r.date);
    return d >= from && d < to;
  });

export function MonthlyView({ top }: { top?: ReactNode }) {
  const insets = useSafeAreaInsets();
  const [offset, setOffset] = useState(0); // 0 = 이번 달, 1 = 지난달, ...
  const [records, setRecords] = useState<RunItem[]>([]); // 보고 있는 달까지 최근 6개월 기록
  const [pickerOpen, setPickerOpen] = useState(false); // 달 고르기 휠 시트가 열려 있는지

  const start = monthStart(offset);
  const id = idOf(start);
  const name = offset === 0 ? '이번 달' : offset === 1 ? '지난달' : `${id.month}월`;

  // 화면이 보일 때마다 (처음 · 달을 넘겼을 때) 최근 6개월 기록을 받아요 (지난달 비교 · 6개월 막대에 써요)
  useFocusEffect(
    useCallback(() => {
      let cancelled = false;
      const to = monthStart(offset - 1);
      fetchMyRuns(monthStart(offset + 5))
        .then((list) => !cancelled && setRecords(list.filter((r) => new Date(r.date) < to)))
        .catch(() => !cancelled && setRecords([])); // 서버에 연결되지 않으면 0으로 보여요
      return () => {
        cancelled = true;
      };
    }, [offset]),
  );

  const goTo = (next: number) => {
    if (next === offset) return;
    setRecords([]);
    setOffset(Math.max(next, 0));
  };

  const month = between(records, start, monthStart(offset - 1));
  const totalKm = sumKm(month);
  const totalSec = month.reduce((s, r) => s + r.durationSec, 0);
  // 지난달과 비교 (화면에 보이는 0.1km 단위로)
  const diff = Number((Number(totalKm.toFixed(1)) - Number(sumKm(between(records, monthStart(offset + 1), start)).toFixed(1))).toFixed(1));
  const compare = diff === 0 ? '지난달과 같아요' : `지난달보다 ${diff > 0 ? '+' : ''}${diff.toFixed(1)}km`;

  const weekCount = weeksIn(id.year, id.month);
  const weekKm = Array.from({ length: weekCount }, (_, i) =>
    sumKm(month.filter((r) => weekOfMonth(new Date(r.date), id) === i + 1)),
  );
  const thisWeek = offset === 0 ? weekOfMonth(new Date(), id) : -1; // 이번 달만 이번 주 표시
  const sixMonths = [5, 4, 3, 2, 1, 0].map((i) => {
    const s = monthStart(offset + i);
    return { label: `${s.getMonth() + 1}월`, km: sumKm(between(records, s, monthStart(offset + i - 1))), highlight: i === 0 };
  });

  return (
    <View style={styles.flex}>
      <ScrollView contentContainerStyle={[styles.content, { paddingBottom: insets.bottom + 32 }]}>
        {top}
        <PeriodNav
          title={`${id.year}년 ${id.month}월`}
          range={rangeOf(start)}
          unit="달"
          canNext={offset > 0}
          onMove={(d) => goTo(offset + d)}
          onPick={() => setPickerOpen(true)}
        />

        <View style={parts.card}>
          <Text style={parts.cardTitle}>{name} 러닝</Text>
          <View style={parts.distanceRow}>
            <View style={parts.distanceValue}>
              <Text style={parts.distance}>{totalKm === 0 ? '0' : totalKm.toFixed(1)}</Text>
              <Text style={parts.distanceUnit}>km</Text>
            </View>
            <Text style={parts.sideText}>{compare}</Text>
          </View>
        </View>

        <Stats count={month.length} totalKm={totalKm} totalSec={totalSec} />
        <BarChart
          title="주차별 거리"
          bars={weekKm.map((km, i) => ({ label: `${i + 1}주`, km, highlight: i + 1 === thisWeek }))}
        />
        <BarChart title="최근 6개월 거리" bars={sixMonths} />
      </ScrollView>
      <BottomSheet visible={pickerOpen} onClose={() => setPickerOpen(false)}>
        {/* key: 열 때마다 새로 만들어서, 고르다 닫은 값이 남지 않게 해요 */}
        <MonthPicker
          key={String(pickerOpen)}
          initial={id}
          onPick={(picked) => {
            setPickerOpen(false);
            goTo(offsetOf(picked));
          }}
        />
      </BottomSheet>
    </View>
  );
}

/** 달 고르기 (시트 안 내용): 년 · 월 휠. 이번 달보다 뒤(미래)는 목록에 없어요 */
function MonthPicker({ initial, onPick }: { initial: MonthId; onPick: (id: MonthId) => void }) {
  // 휠에 없는 해(2026년보다 전)를 보고 있었으면 2026년 1월에서 시작해요
  const [draft, setDraft] = useState(initial.year < FIRST_YEAR ? { year: FIRST_YEAR, month: 1 } : initial);
  const latest = idOf(monthStart(0)); // 이번 달 = 고를 수 있는 마지막 달
  const years = Array.from({ length: latest.year - FIRST_YEAR + 1 }, (_, i) => String(FIRST_YEAR + i));
  const lastMonth = draft.year === latest.year ? latest.month : 12;

  // 해를 바꿨을 때 미래 달을 골라 둔 상태면 이번 달로 맞춰요
  const change = (next: Partial<MonthId>) => {
    const d = { ...draft, ...next };
    d.month = Math.min(d.month, d.year === latest.year ? latest.month : 12);
    setDraft(d);
  };

  return (
    <PickerFrame
      title="몇 월을 볼까요?"
      range={rangeOf(new Date(draft.year, draft.month - 1, 1))}
      confirmLabel="이 달 보기"
      onConfirm={() => onPick(draft)}>
      <WheelPicker
        columns={[
          { items: years, selected: String(draft.year), onSelect: (v) => change({ year: Number(v) }), unit: '년' },
          {
            items: Array.from({ length: lastMonth }, (_, i) => String(i + 1)),
            selected: String(draft.month),
            onSelect: (v) => change({ month: Number(v) }),
            unit: '월',
          },
        ]}
      />
    </PickerFrame>
  );
}

const styles = StyleSheet.create({
  flex: {
    flex: 1,
  },
  content: {
    gap: 12,
    paddingTop: 4,
    paddingHorizontal: 20,
  },
});
