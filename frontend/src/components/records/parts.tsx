/**
 * 주간 러닝 · 기록 통계(주간 · 월간)가 같이 쓰는 부품
 *
 * - PeriodNav: "< 12월 1주차 ▾ >" + 날짜 범위. 가운데를 누르면 휠 시트(주 · 달 고르기)를 열어요
 * - Stats: 러닝 횟수 · 총 시간 · 평균 페이스 카드 3개
 * - BarChart: 막대그래프 (요일별 · 주차별 · 최근 6개월 거리). 가장 큰 값이 가장 높고, 0이면 얇은 회색 막대
 * - PickerFrame: 휠 시트 안 모양 (제목 · 고른 기간 · 휠 · 확인 버튼)
 * - 날짜 계산: mondayOf · weekIdOf · firstThursday · weeksIn (몇째 주는 그 주 목요일이 있는 달로 세요)
 */
import type { ReactNode } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { ChevronDownIcon, ChevronLeftIcon, ChevronRightIcon } from '@/components/common/icons';
import { Palette } from '@/constants/theme';
import { formatDuration, formatPace } from '@/utils/run-format';

export const WEEK = ['월', '화', '수', '목', '금', '토', '일'];
export const DARK_TRACK = '#2E3137'; // 검은 카드 안 빈 막대 · 쉰 날 (Figma, 홈 카드와 같아요)
export const DARK_TEXT = '#C9CBD1';
export const FIRST_YEAR = 2026; // 휠에서 고를 수 있는 가장 이른 해 (런크크를 쓰기 시작한 해)
export const WEEK_MS = 7 * 24 * 60 * 60 * 1000;
const BAR_MAX = 110; // 가장 큰 막대 높이 (Figma)

export const monthDay = (d: Date) => `${d.getMonth() + 1}.${d.getDate()}`;
export const dayIndex = (d: Date) => (d.getDay() + 6) % 7; // 월요일 0 ~ 일요일 6

/** 오늘에서 offset주 전 월요일 0시 (offset 0 = 이번 주) */
export function mondayOf(offset: number) {
  const now = new Date();
  const monday = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  monday.setDate(monday.getDate() - ((now.getDay() + 6) % 7) - offset * 7);
  return monday;
}

export type WeekId = { year: number; month: number; week: number }; // month: 1 ~ 12

/** 그 주가 몇 년 몇 월 몇째 주인지: 그 주 목요일이 있는 달, 그 달 몇째 목요일인지 */
export function weekIdOf(monday: Date): WeekId {
  const thursday = new Date(monday);
  thursday.setDate(monday.getDate() + 3);
  return { year: thursday.getFullYear(), month: thursday.getMonth() + 1, week: Math.ceil(thursday.getDate() / 7) };
}

/** 그 달 첫 목요일 */
export function firstThursday(year: number, month: number) {
  const d = new Date(year, month - 1, 1);
  d.setDate(1 + ((4 - d.getDay() + 7) % 7));
  return d;
}

/** 그 달에 몇 주가 있는지 (목요일 수: 4 또는 5) */
export function weeksIn(year: number, month: number) {
  const first = firstThursday(year, month);
  return new Date(year, month - 1, first.getDate() + 28).getMonth() === month - 1 ? 5 : 4;
}

/** "< 12월 1주차 ▾ >" + "11.30 ~ 12.6" */
export function PeriodNav({
  title,
  range,
  unit,
  canNext,
  onMove,
  onPick,
}: {
  title: string;
  range: string;
  unit: '주' | '달'; // 버튼 읽어 주기 이름 ("지난주" · "다음 주" / "지난달" · "다음 달")
  canNext: boolean; // 이번 주 · 이번 달이면 다음으로 못 가요
  onMove: (diff: 1 | -1) => void; // 1 = 이전으로, -1 = 다음으로
  onPick: () => void; // 가운데를 누르면 휠 시트
}) {
  return (
    <View style={styles.navRow}>
      <Pressable onPress={() => onMove(1)} hitSlop={10} accessibilityRole="button" accessibilityLabel={unit === '주' ? '지난주' : '지난달'}>
        <ChevronLeftIcon color={Palette.ink} size={18} />
      </Pressable>
      <Pressable style={styles.navText} onPress={onPick} accessibilityRole="button" accessibilityLabel={`${unit} 고르기`}>
        <View style={styles.navTitleRow}>
          <Text style={styles.navTitle}>{title}</Text>
          <ChevronDownIcon color={Palette.ink} size={14} />
        </View>
        <Text style={styles.navRange}>{range}</Text>
      </Pressable>
      <Pressable
        onPress={() => onMove(-1)}
        disabled={!canNext}
        hitSlop={10}
        accessibilityRole="button"
        accessibilityLabel={unit === '주' ? '다음 주' : '다음 달'}
        accessibilityState={{ disabled: !canNext }}>
        <ChevronRightIcon color={canNext ? Palette.ink : Palette.border} size={18} />
      </Pressable>
    </View>
  );
}

/** 러닝 횟수 · 총 시간 · 평균 페이스 (기록이 없으면 0회 · 0:00 · -) */
export function Stats({ count, totalKm, totalSec }: { count: number; totalKm: number; totalSec: number }) {
  return (
    <View style={styles.stats}>
      <Stat label="러닝" value={String(count)} unit="회" />
      <Stat label="총 시간" value={totalSec === 0 ? '0:00' : formatDuration(totalSec)} />
      <Stat label="평균 페이스" value={count === 0 ? '-' : formatPace(totalKm * 1000, totalSec, 'km')} />
    </View>
  );
}

function Stat({ label, value, unit }: { label: string; value: string; unit?: string }) {
  return (
    <View style={styles.stat}>
      <Text style={styles.statLabel}>{label}</Text>
      <View style={styles.statValueRow}>
        <Text style={styles.statValue}>{value}</Text>
        {unit && <Text style={styles.statUnit}>{unit}</Text>}
      </View>
    </View>
  );
}

/** 막대그래프. highlight: 오늘 · 이번 주 · 보고 있는 달 (노란 막대 + 굵은 이름) */
export function BarChart({ title, bars }: { title: string; bars: { label: string; km: number; highlight?: boolean }[] }) {
  const max = Math.max(...bars.map((b) => b.km));
  return (
    <View style={[styles.box, styles.barsBox]}>
      <Text style={styles.boxTitle}>{title}</Text>
      <View style={styles.bars}>
        {bars.map(({ label, km, highlight }) => (
          <View key={label} style={styles.barCol}>
            <Text style={styles.barValue}>{km > 0 ? km.toFixed(1) : ''}</Text>
            <View
              style={[
                km > 0 ? [styles.bar, { height: Math.max(Math.round((BAR_MAX * km) / max), 8) }] : styles.barEmpty,
                km > 0 && highlight && styles.barHighlight,
              ]}
            />
            <Text style={[styles.barLabel, highlight && styles.barLabelHighlight]}>{label}</Text>
          </View>
        ))}
      </View>
    </View>
  );
}

/** 휠 시트 안 모양 (설정 방해 금지 시간 시트와 같은 모양) */
export function PickerFrame({
  title,
  range,
  confirmLabel,
  onConfirm,
  children,
}: {
  title: string;
  range: string;
  confirmLabel: string;
  onConfirm: () => void;
  children: ReactNode;
}) {
  return (
    <View style={styles.picker}>
      <Text style={styles.pickerTitle}>{title}</Text>
      <Text style={styles.pickerRange}>{range}</Text>
      {children}
      <Pressable style={styles.pickerButton} onPress={onConfirm} accessibilityRole="button">
        <Text style={styles.pickerButtonLabel}>{confirmLabel}</Text>
      </Pressable>
    </View>
  );
}

// Figma 크기 · 색 그대로. 검은 카드 · 상자 모양은 화면에서도 같이 써요
export const styles = StyleSheet.create({
  navRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 12,
  },
  navText: {
    alignItems: 'center',
  },
  navTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 2,
  },
  navTitle: {
    fontSize: 15,
    fontWeight: '700',
    color: Palette.ink,
  },
  navRange: {
    fontSize: 12,
    fontWeight: '500',
    color: Palette.hint,
  },
  card: {
    gap: 16,
    paddingTop: 18,
    paddingBottom: 16,
    paddingHorizontal: 18,
    borderRadius: 16,
    backgroundColor: Palette.ink,
  },
  cardTitle: {
    fontSize: 14,
    fontWeight: '700',
    color: '#FFFFFF',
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
    fontWeight: '700',
    color: '#FFFFFF',
  },
  distanceUnit: {
    fontSize: 15,
    fontWeight: '700',
    color: '#FFFFFF',
  },
  sideText: {
    fontSize: 13,
    fontWeight: '500',
    color: DARK_TEXT,
  },
  stats: {
    flexDirection: 'row',
    gap: 8,
  },
  stat: {
    flex: 1,
    gap: 4,
    padding: 14,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: Palette.border,
    backgroundColor: Palette.surface,
  },
  statLabel: {
    fontSize: 12,
    fontWeight: '500',
    color: Palette.hint,
  },
  statValueRow: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    gap: 2,
  },
  statValue: {
    fontSize: 20,
    fontWeight: '900',
    color: Palette.ink,
  },
  statUnit: {
    paddingBottom: 3,
    fontSize: 12,
    fontWeight: '700',
    color: Palette.muted,
  },
  box: {
    overflow: 'hidden',
    borderRadius: 16,
    borderWidth: 1,
    borderColor: Palette.border,
    backgroundColor: Palette.surface,
  },
  barsBox: {
    gap: 14,
    padding: 18,
  },
  boxTitle: {
    fontSize: 15,
    fontWeight: '700',
    color: Palette.ink,
  },
  bars: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    justifyContent: 'space-between',
  },
  barCol: {
    width: 36,
    alignItems: 'center',
    gap: 6,
  },
  barValue: {
    fontSize: 11,
    fontWeight: '500',
    color: Palette.muted,
  },
  bar: {
    width: 24,
    borderRadius: 6,
    backgroundColor: Palette.ink,
  },
  barHighlight: {
    borderWidth: 1,
    borderColor: Palette.ink,
    backgroundColor: Palette.accent,
  },
  barEmpty: {
    width: 24,
    height: 4,
    borderRadius: 2,
    backgroundColor: Palette.border,
  },
  barLabel: {
    fontSize: 12,
    fontWeight: '500',
    color: Palette.hint,
  },
  barLabelHighlight: {
    fontWeight: '700',
    color: Palette.ink,
  },
  picker: {
    gap: 12,
  },
  pickerTitle: {
    fontSize: 18,
    fontWeight: '700',
    color: Palette.ink,
  },
  pickerRange: {
    marginTop: -6,
    fontSize: 14,
    fontWeight: '500',
    color: Palette.muted,
  },
  pickerButton: {
    height: 56,
    marginTop: 8,
    borderRadius: 18,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: Palette.ink,
  },
  pickerButtonLabel: {
    fontSize: 16,
    fontWeight: '700',
    color: Palette.background,
  },
});
