/**
 * 내 러닝 기록 (Figma: 내 러닝 기록, 내 러닝 기록 / 빈 화면)
 *
 * 내 정보 화면의 "내 러닝 기록"으로 들어와요 (지금은 임시 버튼).
 * - 맨 위 "2026년 10월 < >": 달을 넘겨요. 이번 달보다 뒤(미래)로는 못 가요
 * - 검은 카드: 그 달의 거리 · 러닝 횟수 · 평균 페이스
 * - 기록 줄: 날짜 · 이름(코스 이름 · 목표 거리 2km · 바로 러닝) · 거리 · 시간 · 페이스. 누르면 기록 상세(records/[id].tsx)
 * - 그 달 기록이 없으면 "아직 러닝 기록이 없어요" + 러닝 시작하기
 * 기록은 lib/runs.ts의 fetchMyRuns로 받아요 (로그인했으면 서버, 계정 없이면 폰). 화면이 보일 때마다 새로 받아요
 * (상세 화면에서 지우고 돌아오면 목록에서도 빠지고 "기록을 삭제했어요" 안내가 떠요)
 */
import { router, useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Svg, { Circle, Path } from 'react-native-svg';

import { ChevronLeftIcon, ChevronRightIcon, RunnerIcon } from '@/components/common/icons';
import { ScreenHeader } from '@/components/common/screen-header';
import { Toast } from '@/components/common/toast';
import { Palette } from '@/constants/theme';
import { fetchMyRuns, takeRunNotice, type RunItem } from '@/lib/runs';
import { formatDuration, formatPace } from '@/utils/run-format';

const CARD_LABEL = '#C9CBD1'; // 검은 카드의 작은 글자 (Figma)
const WEEKDAYS = ['일', '월', '화', '수', '목', '금', '토'];

/** 목록 날짜: "10.19 (월)" */
function dateLabel(date: string) {
  const d = new Date(date);
  return `${d.getMonth() + 1}.${d.getDate()} (${WEEKDAYS[d.getDay()]})`;
}

export default function MyRecordsScreen() {
  const insets = useSafeAreaInsets();
  const now = new Date();
  // 보고 있는 달 (처음엔 이번 달). month는 0 = 1월
  const [shown, setShown] = useState({ year: now.getFullYear(), month: now.getMonth() });
  const [records, setRecords] = useState<RunItem[] | null>(null); // null = 받는 중
  const [notice, setNotice] = useState('');
  const isThisMonth = shown.year === now.getFullYear() && shown.month === now.getMonth();

  // 화면이 보일 때마다 (처음 · 상세에서 돌아왔을 때 · 달을 바꿨을 때) 그 달 기록을 받아요
  useFocusEffect(
    useCallback(() => {
      let cancelled = false;
      const from = new Date(shown.year, shown.month, 1);
      const to = new Date(shown.year, shown.month + 1, 1);
      fetchMyRuns(from)
        .then((list) => !cancelled && setRecords(list.filter((r) => new Date(r.date) < to)))
        .catch(() => !cancelled && setRecords([])); // 서버에 연결되지 않으면 빈 화면
      const message = takeRunNotice();
      if (message) setNotice(message);
      return () => {
        cancelled = true;
      };
    }, [shown]),
  );

  const moveMonth = (diff: number) => {
    setRecords(null);
    setShown(({ year, month }) => {
      const d = new Date(year, month + diff, 1);
      return { year: d.getFullYear(), month: d.getMonth() };
    });
  };

  const list = records ?? [];
  const totalKm = list.reduce((s, r) => s + r.distanceKm, 0);
  const totalSec = list.reduce((s, r) => s + r.durationSec, 0);

  return (
    <View style={styles.screen}>
      <ScreenHeader title="내 러닝 기록" />
      <ScrollView contentContainerStyle={[styles.content, { paddingBottom: insets.bottom + 32 }]}>
        <View style={styles.monthRow}>
          <Pressable onPress={() => moveMonth(-1)} hitSlop={10} accessibilityRole="button" accessibilityLabel="지난달">
            <ChevronLeftIcon color={Palette.ink} size={18} />
          </Pressable>
          <Text style={styles.month}>
            {shown.year}년 {shown.month + 1}월
          </Text>
          <Pressable
            onPress={() => moveMonth(1)}
            disabled={isThisMonth}
            hitSlop={10}
            accessibilityRole="button"
            accessibilityLabel="다음 달"
            accessibilityState={{ disabled: isThisMonth }}>
            <ChevronRightIcon color={isThisMonth ? Palette.border : Palette.ink} size={18} />
          </Pressable>
        </View>

        {records !== null && list.length === 0 ? (
          <View style={styles.empty}>
            <View style={styles.emptyIcon}>
              <RunnerIcon color={Palette.hint} size={26} />
            </View>
            <Text style={styles.emptyTitle}>아직 러닝 기록이 없어요</Text>
            <Text style={styles.emptyText}>{'첫 러닝을 시작하면\n여기에 기록이 쌓여요'}</Text>
            <Pressable style={styles.startButton} onPress={() => router.push('/run')} accessibilityRole="button">
              <Text style={styles.startLabel}>러닝 시작하기</Text>
            </Pressable>
          </View>
        ) : (
          <>
            <View style={styles.summary}>
              <Summary label={isThisMonth ? '이번 달 거리' : `${shown.month + 1}월 거리`} value={totalKm.toFixed(1)} unit="km" />
              <Summary label="러닝" value={String(list.length)} unit="회" />
              <Summary label="평균 페이스" value={formatPace(totalKm * 1000, totalSec, 'km')} />
            </View>
            {list.length > 0 && (
              <View style={styles.listCard}>
                {list.map((r, i) => (
                  <Pressable
                    key={r.id}
                    style={[styles.row, i > 0 && styles.rowLine]}
                    onPress={() => router.push({ pathname: '/records/[id]', params: { id: r.id } })}
                    accessibilityRole="button"
                    accessibilityLabel={`${dateLabel(r.date)} ${r.title} ${r.distanceKm.toFixed(1)}km`}>
                    <RouteThumb />
                    <View style={styles.rowText}>
                      <Text style={styles.rowDate}>{dateLabel(r.date)}</Text>
                      <Text style={styles.rowTitle} numberOfLines={1}>
                        {r.title}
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
                ))}
              </View>
            )}
          </>
        )}
      </ScrollView>
      <Toast message={notice} onHide={() => setNotice('')} />
    </View>
  );
}

function Summary({ label, value, unit }: { label: string; value: string; unit?: string }) {
  return (
    <View style={styles.summaryItem}>
      <Text style={styles.summaryLabel}>{label}</Text>
      <View style={styles.summaryValueRow}>
        <Text style={styles.summaryValue}>{value}</Text>
        {unit && <Text style={styles.summaryUnit}>{unit}</Text>}
      </View>
    </View>
  );
}

/** 경로 썸네일 (Figma처럼 모든 기록에 같은 그림: 구불구불한 길 + 노란 끝점) */
function RouteThumb() {
  return (
    <View style={styles.thumb}>
      <Svg width={48} height={48} viewBox="0 0 48 48">
        <Path d="M11 37c2-6 5-10 9-11s6-4 8-9 6-6 10-5" fill="none" stroke={Palette.ink} strokeWidth={2.4} strokeLinecap="round" />
        <Circle cx={38} cy={12} r={3.5} fill={Palette.accent} stroke={Palette.ink} strokeWidth={1.5} />
      </Svg>
    </View>
  );
}

// Figma 크기 · 색 그대로
const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: Palette.background,
  },
  content: {
    gap: 12,
    paddingTop: 8,
    paddingHorizontal: 20,
  },
  monthRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 12,
  },
  month: {
    fontSize: 16,
    fontWeight: '700',
    color: Palette.ink,
  },
  summary: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    padding: 18,
    borderRadius: 16,
    backgroundColor: Palette.ink,
  },
  summaryItem: {
    gap: 3,
  },
  summaryLabel: {
    fontSize: 12,
    fontWeight: '500',
    color: CARD_LABEL,
  },
  summaryValueRow: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    gap: 2,
  },
  summaryValue: {
    fontSize: 20,
    fontWeight: '900',
    color: '#FFFFFF',
  },
  summaryUnit: {
    paddingBottom: 2,
    fontSize: 12,
    fontWeight: '700',
    color: CARD_LABEL,
  },
  listCard: {
    overflow: 'hidden',
    borderRadius: 16,
    borderWidth: 1,
    borderColor: Palette.border,
    backgroundColor: Palette.surface,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingVertical: 12,
    paddingLeft: 14,
    paddingRight: 12,
  },
  rowLine: {
    borderTopWidth: 1,
    borderTopColor: Palette.border,
  },
  thumb: {
    width: 48,
    height: 48,
    overflow: 'hidden',
    borderRadius: 12,
    backgroundColor: Palette.border,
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
  rowTitle: {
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
    paddingTop: 200,
  },
  emptyIcon: {
    width: 64,
    height: 64,
    marginBottom: 12,
    borderRadius: 32,
    borderWidth: 1,
    borderColor: Palette.border,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: Palette.surface,
  },
  emptyTitle: {
    fontSize: 18,
    fontWeight: '700',
    color: Palette.ink,
  },
  emptyText: {
    textAlign: 'center',
    fontSize: 14,
    lineHeight: 20,
    color: Palette.muted,
  },
  startButton: {
    marginTop: 16,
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
});
