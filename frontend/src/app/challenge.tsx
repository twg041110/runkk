/**
 * 챌린지: 주간 최고기록 챌린지 (Figma: 챌린지 상세, 챌린지 상세 / 최고기록 갱신 · 첫 주)
 * 들어오는 곳: 홈 챌린지 바
 *
 * 이번 주에 달린 거리로 지금까지의 주간 최고기록을 넘는 챌린지예요. 계산은 lib/best-week.ts에 있어요.
 * - 검은 카드: 이번 주 거리 / 지난 최고기록, 남은 거리 (갱신하면 "최고기록 갱신!", 지난 기록이 없으면 첫 주 안내)
 * - 나의 주간 최고기록: 몇 월 몇 주차에 세웠는지
 * - 최근 8주 기록: 최고인 주는 검은 막대 + "최고", 이번 주는 노란 막대
 * - 최고기록 갱신 기록: 최고기록을 세운 주들 (최근 것부터, 현재 최고기록 · 첫 기록 표시)
 * 로그인했으면 서버 기록, 계정 없이면 폰 기록으로 계산해요 (fetchMyRuns). 서버에 연결되지 않으면 빈 기록으로 보여요.
 */
import { useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { ScreenHeader } from '@/components/common/screen-header';
import { DARK_TEXT, DARK_TRACK, dayIndex, styles as parts, weekIdOf } from '@/components/records/parts';
import { Palette } from '@/constants/theme';
import { bestWeekOf, type BestWeek } from '@/lib/best-week';
import { fetchMyRuns } from '@/lib/runs';

const BAR_MAX = 110; // 가장 큰 막대 높이 (Figma)
const RULES = [
  '매주 월요일 0시에 새로 시작해요',
  '한 번에 1km 이상 달린 기록만 더해요',
  '지금까지의 주간 최고기록을 넘으면 최고기록이 갱신돼요',
  '갱신하면 홈의 챌린지 바에 배지가 표시돼요',
];

/** "9월 2주차" (그 주 목요일이 있는 달 기준, 기록 통계와 같아요) */
function weekName(monday: Date) {
  const { month, week } = weekIdOf(monday);
  return `${month}월 ${week}주차`;
}

export default function ChallengeScreen() {
  const insets = useSafeAreaInsets();
  const [best, setBest] = useState<BestWeek | null>(null); // null = 받는 중

  // 화면이 보일 때마다 기록을 새로 받아요
  useFocusEffect(
    useCallback(() => {
      let cancelled = false;
      fetchMyRuns()
        .then((runs) => !cancelled && setBest(bestWeekOf(runs)))
        .catch(() => !cancelled && setBest(bestWeekOf([]))); // 서버에 연결되지 않으면 빈 기록
      return () => {
        cancelled = true;
      };
    }, []),
  );

  return (
    <View style={styles.screen}>
      <ScreenHeader title="챌린지" />
      {best && (
        <ScrollView contentContainerStyle={[styles.content, { paddingBottom: insets.bottom + 32 }]}>
          <Hero best={best} />
          <BestCard best={best} />
          <RecentChart best={best} />
          <History best={best} />
          <View style={[parts.box, styles.rulesBox]}>
            <Text style={parts.boxTitle}>이렇게 진행돼요</Text>
            {RULES.map((rule, i) => (
              <View key={rule} style={styles.rule}>
                <View style={styles.ruleNum}>
                  <Text style={styles.ruleNumText}>{i + 1}</Text>
                </View>
                <Text style={styles.ruleText}>{rule}</Text>
              </View>
            ))}
          </View>
        </ScrollView>
      )}
    </View>
  );
}

/** 검은 카드: 이번 주 거리와 지난 최고기록 */
function Hero({ best }: { best: BestWeek }) {
  const { thisWeekKm, prevBestKm, renewed } = best;
  const daysLeft = 6 - dayIndex(new Date()); // 이번 주 남은 날 (일요일이면 0)
  const chip = renewed ? '최고기록 갱신!' : daysLeft === 0 ? '오늘까지' : `${daysLeft}일 남음`;
  // 막대: 지난 최고기록 대비. 지난 기록이 없으면 이번 주가 곧 최고기록이라 달렸으면 꽉 채워요
  const rate = prevBestKm === null ? (thisWeekKm > 0 ? 1 : 0) : Math.min(thisWeekKm / prevBestKm, 1);
  const leftKm = prevBestKm === null ? 0 : prevBestKm - thisWeekKm;
  const message =
    prevBestKm === null
      ? '이번 주에 달린 거리가 첫 최고기록이 돼요'
      : renewed
        ? `이전 최고기록 ${prevBestKm.toFixed(1)}km보다 ${(thisWeekKm - prevBestKm).toFixed(1)}km 더 달렸어요`
        : leftKm < 0.05 // 같은 거리면 넘어야 갱신이에요
          ? '조금만 더 달리면 최고기록을 갱신해요'
          : `${leftKm.toFixed(1)}km 더 달리면 최고기록을 갱신해요`;

  return (
    <View style={styles.hero}>
      <View style={styles.heroTop}>
        <Text style={styles.heroTitle}>주간 최고기록 챌린지</Text>
        <View style={styles.chip}>
          <Text style={styles.chipText}>{chip}</Text>
        </View>
      </View>
      <View style={styles.heroDistance}>
        <Text style={styles.heroKm}>{thisWeekKm === 0 ? '0' : thisWeekKm.toFixed(1)}</Text>
        <Text style={styles.heroUnit}>{prevBestKm !== null && !renewed ? `/ ${prevBestKm.toFixed(1)} km` : 'km'}</Text>
      </View>
      <View style={styles.gauge}>
        <View style={[styles.gaugeFill, { width: `${rate * 100}%` }]} />
      </View>
      <Text style={styles.heroMessage}>{message}</Text>
    </View>
  );
}

/** 나의 주간 최고기록 */
function BestCard({ best }: { best: BestWeek }) {
  return (
    <View style={[parts.box, styles.bestCard]}>
      <View style={styles.bestText}>
        <Text style={parts.boxTitle}>나의 주간 최고기록</Text>
        <Text style={styles.subText}>{best.best ? `${weekName(best.best.monday)}에 세웠어요` : '아직 기록이 없어요'}</Text>
      </View>
      <View style={styles.bestValue}>
        <Text style={styles.bestKm}>{best.best ? best.best.km.toFixed(1) : '-'}</Text>
        {best.best && <Text style={styles.bestUnit}>km</Text>}
      </View>
    </View>
  );
}

/** 최근 8주 막대 */
function RecentChart({ best }: { best: BestWeek }) {
  const max = Math.max(...best.recent.map((w) => w.km));
  const bestTime = best.best?.monday.getTime();
  return (
    <View style={[parts.box, parts.barsBox]}>
      <Text style={parts.boxTitle}>최근 8주 기록</Text>
      {max === 0 ? (
        <Text style={styles.emptyText}>기록이 쌓이면 주별 그래프가 보여요</Text>
      ) : (
        <View style={parts.bars}>
          {best.recent.map((w, i) => {
            const isThisWeek = i === best.recent.length - 1;
            const isBest = w.monday.getTime() === bestTime;
            const { month, week } = weekIdOf(w.monday);
            return (
              <View key={w.monday.getTime()} style={parts.barCol}>
                <Text style={[parts.barValue, isBest && styles.bestMark]}>{isBest ? '최고' : w.km > 0 ? w.km.toFixed(1) : ''}</Text>
                <View
                  style={
                    w.km > 0
                      ? [styles.bar, { height: Math.max(Math.round((BAR_MAX * w.km) / max), 8) }, isBest && styles.barBest, isThisWeek && styles.barThisWeek]
                      : parts.barEmpty
                  }
                />
                <Text style={[styles.barLabel, isThisWeek && styles.barLabelThisWeek]}>{isThisWeek ? '이번 주' : `${month}/${week}주`}</Text>
              </View>
            );
          })}
        </View>
      )}
    </View>
  );
}

/** 최고기록 갱신 기록 (최근 것부터) */
function History({ best }: { best: BestWeek }) {
  return (
    <View style={parts.box}>
      <Text style={[parts.boxTitle, styles.historyTitle]}>최고기록 갱신 기록</Text>
      {best.history.length === 0 ? (
        <Text style={[styles.emptyText, styles.historyEmpty]}>첫 최고기록을 기다리고 있어요</Text>
      ) : (
        best.history.map((w, i) => (
          <View key={w.monday.getTime()} style={[styles.historyRow, i > 0 && styles.historyLine]}>
            <Text style={styles.historyName}>{weekName(w.monday)}</Text>
            {i === 0 && (
              <View style={[styles.tag, styles.tagNow]}>
                <Text style={styles.tagText}>현재 최고기록</Text>
              </View>
            )}
            {w.first && (
              <View style={styles.tag}>
                <Text style={styles.tagText}>첫 기록</Text>
              </View>
            )}
            <Text style={styles.historyKm}>{w.km.toFixed(1)}km</Text>
          </View>
        ))
      )}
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
  hero: {
    gap: 14,
    paddingVertical: 20,
    paddingHorizontal: 18,
    borderRadius: 16,
    backgroundColor: Palette.ink,
  },
  heroTop: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  heroTitle: {
    fontSize: 14,
    fontWeight: '700',
    color: '#FFFFFF',
  },
  chip: {
    paddingVertical: 3,
    paddingHorizontal: 10,
    borderRadius: 999,
    backgroundColor: Palette.accent,
  },
  chipText: {
    fontSize: 12,
    fontWeight: '900',
    color: Palette.ink,
  },
  heroDistance: {
    flexDirection: 'row',
    alignItems: 'baseline',
    gap: 6,
  },
  heroKm: {
    fontSize: 44,
    fontWeight: '900',
    color: '#FFFFFF',
  },
  heroUnit: {
    fontSize: 18,
    fontWeight: '700',
    color: DARK_TEXT,
  },
  gauge: {
    height: 10,
    overflow: 'hidden',
    borderRadius: 5,
    backgroundColor: DARK_TRACK,
  },
  gaugeFill: {
    height: '100%',
    borderRadius: 5,
    backgroundColor: Palette.accent,
  },
  heroMessage: {
    fontSize: 13,
    fontWeight: '500',
    color: DARK_TEXT,
  },
  bestCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingVertical: 16,
    paddingHorizontal: 18,
  },
  bestText: {
    flex: 1,
    gap: 2,
  },
  subText: {
    fontSize: 13,
    color: Palette.muted,
  },
  bestValue: {
    flexDirection: 'row',
    alignItems: 'baseline',
    gap: 2,
  },
  bestKm: {
    fontSize: 24,
    fontWeight: '900',
    color: Palette.ink,
  },
  bestUnit: {
    fontSize: 13,
    fontWeight: '700',
    color: Palette.muted,
  },
  emptyText: {
    fontSize: 13,
    color: Palette.hint,
  },
  bestMark: {
    fontWeight: '900',
    color: Palette.ink,
  },
  bar: {
    width: 22,
    borderRadius: 6,
    backgroundColor: DARK_TEXT, // 보통 주는 회색 막대
  },
  barBest: {
    backgroundColor: Palette.ink,
  },
  barThisWeek: {
    borderWidth: 1,
    borderColor: Palette.ink,
    backgroundColor: Palette.accent,
  },
  barLabel: {
    fontSize: 10,
    fontWeight: '500',
    color: Palette.hint,
  },
  barLabelThisWeek: {
    fontWeight: '700',
    color: Palette.ink,
  },
  historyTitle: {
    paddingTop: 16,
    paddingBottom: 6,
    paddingHorizontal: 18,
  },
  historyEmpty: {
    paddingHorizontal: 18,
    paddingBottom: 18,
  },
  historyRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingVertical: 14,
    paddingHorizontal: 18,
  },
  historyLine: {
    borderTopWidth: 1,
    borderTopColor: Palette.border,
  },
  historyName: {
    flex: 1,
    fontSize: 14,
    fontWeight: '500',
    color: Palette.ink,
  },
  tag: {
    paddingVertical: 2,
    paddingHorizontal: 8,
    borderRadius: 999,
    backgroundColor: Palette.background,
  },
  tagNow: {
    backgroundColor: Palette.accent,
  },
  tagText: {
    fontSize: 11,
    fontWeight: '700',
    color: Palette.ink,
  },
  historyKm: {
    fontSize: 15,
    fontWeight: '700',
    color: Palette.ink,
  },
  rulesBox: {
    gap: 10,
    padding: 18,
  },
  rule: {
    flexDirection: 'row',
    gap: 10,
  },
  ruleNum: {
    width: 20,
    height: 20,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 10,
    backgroundColor: Palette.ink,
  },
  ruleNumText: {
    fontSize: 11,
    fontWeight: '700',
    color: Palette.accent,
  },
  ruleText: {
    flex: 1,
    fontSize: 13,
    color: Palette.muted,
  },
});
