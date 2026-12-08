/**
 * 러닝 기록 상세 (Figma: 러닝 기록 상세, 러닝 기록 상세 - 기록 삭제 확인)
 *
 * 내 러닝 기록 목록에서 기록을 누르면 들어와요. 주소: /records/기록번호
 * - 날짜 · 시각, 목표 칩("목표 거리 2km")과 성공 · 실패 칩(서버 기록만)
 * - 지도 (결과 화면과 같은 RunMap), 큰 거리
 * - 시간 · 평균 페이스 · 칼로리 · 최고 페이스 (케이던스 · 고도는 앱이 재지 않아서 뺐어요)
 * - 구간 기록: 1km마다 걸린 시간 (utils/run-splits.ts). 점마다 시각이 없는 폰 기록은 안 보여요
 * - 오른쪽 위 공유: 결과 화면과 같은 공유 시트 (components/run/share-sheet.tsx)
 * - 기록 삭제 → "이 기록을 삭제할까요?" → 삭제하기 → 목록으로 돌아가서 "기록을 삭제했어요"
 */
import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { ConfirmDialog } from '@/components/common/confirm-dialog';
import { ShareIcon } from '@/components/common/icons';
import { ScreenHeader } from '@/components/common/screen-header';
import { Toast } from '@/components/common/toast';
import { RunMap } from '@/components/run/run-map';
import { ShareSheet } from '@/components/run/share-sheet';
import { Palette } from '@/constants/theme';
import { errorMessage } from '@/lib/api';
import { deleteRun, fetchRunDetail, setRunNotice, type RunDetail } from '@/lib/runs';
import { formatDuration, formatPace } from '@/utils/run-format';
import { bestPaceSec, computeSplits } from '@/utils/run-splits';

const WEEKDAYS = ['일', '월', '화', '수', '목', '금', '토'];

/** "10월 23일 (금) 오전 7:05" */
function formatWhen(date: string) {
  const d = new Date(date);
  const h = d.getHours();
  const h12 = h % 12 === 0 ? 12 : h % 12;
  return `${d.getMonth() + 1}월 ${d.getDate()}일 (${WEEKDAYS[d.getDay()]}) ${h < 12 ? '오전' : '오후'} ${h12}:${String(d.getMinutes()).padStart(2, '0')}`;
}

/** 초 → 5'52" (먼저 반올림해요. 119.7초가 1'60"가 아니라 2'00"가 되게) */
function formatSec(sec: number) {
  const s = Math.round(sec);
  return `${Math.floor(s / 60)}'${String(s % 60).padStart(2, '0')}"`;
}

export default function RunRecordScreen() {
  const insets = useSafeAreaInsets();
  const { id } = useLocalSearchParams<{ id: string }>();
  const [run, setRun] = useState<RunDetail | null>(null);
  const [error, setError] = useState('');
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [notice, setNotice] = useState('');
  // 공유: 결과 화면처럼 지도를 사진으로 찍어서 공유 카드에 넣어요
  const takeMapPhoto = useRef<(() => Promise<string>) | null>(null);
  const [mapPhoto, setMapPhoto] = useState<string | null>(null);
  const [shareOpen, setShareOpen] = useState(false);

  useEffect(() => {
    fetchRunDetail(id)
      .then(setRun)
      .catch((e) => setError(errorMessage(e)));
  }, [id]);

  const remove = async () => {
    setConfirmOpen(false);
    setDeleting(true);
    try {
      await deleteRun(id);
      setRunNotice('기록을 삭제했어요'); // 목록 화면이 돌아오면서 띄워요
      router.back();
    } catch (e) {
      setDeleting(false);
      setNotice(`기록을 삭제하지 못했어요. ${errorMessage(e)}`);
    }
  };

  const openShare = async () => {
    let photo: string | null = null;
    try {
      if (takeMapPhoto.current) photo = await takeMapPhoto.current();
    } catch {
      photo = null;
    }
    setMapPhoto(photo);
    setShareOpen(true);
  };

  if (!run) {
    return (
      <View style={styles.screen}>
        <ScreenHeader title="러닝 기록" />
        <View style={styles.center}>
          {error ? <Text style={styles.error}>{error}</Text> : <ActivityIndicator color={Palette.ink} />}
        </View>
      </View>
    );
  }

  const splits = computeSplits(run.route);
  const best = bestPaceSec(splits);
  const fastest = Math.min(...splits.map((s) => s.sec / s.km)); // 가장 빠른 1km당 시간 (막대 길이 기준)
  const meters = run.distanceKm * 1000;
  const showResult = run.goalAchieved !== null && (run.runType === 'GOAL' || run.runType === 'COURSE');
  const points = run.route.map((p, i) => ({ lat: p.lat, lng: p.lng, at: p.at ?? i }));

  return (
    <View style={styles.screen}>
      <ScreenHeader
        title="러닝 기록"
        right={
          <Pressable onPress={openShare} hitSlop={8} accessibilityRole="button" accessibilityLabel="공유하기">
            <ShareIcon color={Palette.ink} size={22} />
          </Pressable>
        }
      />
      <ScrollView contentContainerStyle={[styles.content, { paddingBottom: insets.bottom + 32 }]}>
        <View style={styles.when}>
          <Text style={styles.whenText}>{formatWhen(run.date)}</Text>
          {(run.goalLabel || showResult) && (
            <View style={styles.chips}>
              {run.goalLabel && (
                <View style={styles.chip}>
                  <Text style={styles.chipText}>{run.goalLabel}</Text>
                </View>
              )}
              {/* 목표 · 코스 러닝만 성공 · 실패가 있어요 (바로 러닝은 안 보여요) */}
              {showResult && (
                <View style={[styles.chip, styles.chipDark]}>
                  <Text style={[styles.chipText, styles.chipDarkText]}>{run.goalAchieved ? '성공' : '실패'}</Text>
                </View>
              )}
            </View>
          )}
        </View>

        <RunMap points={points} live={false} snapshot={takeMapPhoto} />

        <View style={styles.distanceRow}>
          <Text style={styles.distance}>{run.distanceKm.toFixed(1)}</Text>
          <Text style={styles.distanceUnit}>km</Text>
        </View>

        <View style={styles.statsCard}>
          <View style={styles.statsRow}>
            <Stat label="시간" value={formatDuration(run.durationSec)} />
            <Stat label="평균 페이스" value={formatPace(meters, run.durationSec, 'km')} />
            <Stat label="칼로리" value={String(run.calories)} unit="kcal" />
          </View>
          <View style={styles.statsRow}>
            <Stat label="최고 페이스" value={best !== null ? formatSec(best) : `-'--"`} />
            <View style={styles.stat} />
            <View style={styles.stat} />
          </View>
        </View>

        {splits.length > 0 && (
          <View style={styles.splitsCard}>
            <Text style={styles.splitsTitle}>구간 기록</Text>
            {splits.map((s, i) => (
              <View key={i} style={styles.splitRow}>
                <Text style={styles.splitKm}>{s.km === 1 ? `${i + 1}km` : `${s.km}km`}</Text>
                <View style={styles.splitTrack}>
                  {/* 빠를수록, 1km에 가까울수록 길어요 (가장 빠른 1km 구간이 95%) */}
                  <View style={[styles.splitFill, { width: `${Math.max(4, s.km * (fastest / (s.sec / s.km)) * 95)}%` }]} />
                </View>
                <Text style={styles.splitTime}>{formatSec(s.sec)}</Text>
              </View>
            ))}
          </View>
        )}

        <Pressable style={styles.deleteButton} onPress={() => setConfirmOpen(true)} disabled={deleting} accessibilityRole="button">
          {deleting ? <ActivityIndicator color={Palette.hint} /> : <Text style={styles.deleteLabel}>기록 삭제</Text>}
        </Pressable>
      </ScrollView>

      <ConfirmDialog
        visible={confirmOpen}
        title="이 기록을 삭제할까요?"
        message="삭제한 기록은 되돌릴 수 없어요. 기록 통계와 주간 목표에서도 빠져요."
        confirmLabel="삭제하기"
        danger
        onConfirm={remove}
        onCancel={() => setConfirmOpen(false)}
      />
      <ShareSheet
        visible={shareOpen}
        info={{
          title: run.title,
          date: new Date(run.date),
          distance: `${run.distanceKm.toFixed(2)}km`,
          time: formatDuration(run.durationSec),
          pace: formatPace(meters, run.durationSec, 'km'),
          route: run.route,
          textMessage: `런크크로 ${run.distanceKm.toFixed(2)}km를 ${formatDuration(run.durationSec)} 동안 달렸어요!`,
        }}
        mapPhoto={mapPhoto}
        onClose={() => setShareOpen(false)}
        onNotice={setNotice}
      />
      <Toast message={notice} onHide={() => setNotice('')} />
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

// Figma 크기 · 색 그대로
const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: Palette.background,
  },
  center: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 40,
  },
  error: {
    textAlign: 'center',
    fontSize: 14,
    color: Palette.muted,
  },
  content: {
    gap: 12,
    paddingTop: 8,
    paddingHorizontal: 20,
  },
  when: {
    gap: 6,
  },
  whenText: {
    fontSize: 16,
    fontWeight: '700',
    color: Palette.ink,
  },
  chips: {
    flexDirection: 'row',
    gap: 6,
  },
  chip: {
    paddingVertical: 3,
    paddingHorizontal: 9,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: Palette.border,
    backgroundColor: Palette.surface,
  },
  chipDark: {
    borderColor: Palette.ink,
    backgroundColor: Palette.ink,
  },
  chipText: {
    fontSize: 11,
    fontWeight: '700',
    color: Palette.muted,
  },
  chipDarkText: {
    color: Palette.accent,
  },
  distanceRow: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    gap: 6,
    paddingTop: 4,
  },
  distance: {
    fontSize: 48,
    fontWeight: '900',
    color: Palette.ink,
  },
  distanceUnit: {
    paddingBottom: 8,
    fontSize: 18,
    fontWeight: '700',
    color: Palette.muted,
  },
  statsCard: {
    gap: 16,
    padding: 18,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: Palette.border,
    backgroundColor: Palette.surface,
  },
  statsRow: {
    flexDirection: 'row',
  },
  stat: {
    flex: 1,
    gap: 3,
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
    paddingBottom: 2,
    fontSize: 12,
    fontWeight: '700',
    color: Palette.muted,
  },
  splitsCard: {
    paddingBottom: 6,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: Palette.border,
    backgroundColor: Palette.surface,
  },
  splitsTitle: {
    paddingTop: 16,
    paddingBottom: 6,
    paddingLeft: 18,
    fontSize: 15,
    fontWeight: '700',
    color: Palette.ink,
  },
  splitRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingVertical: 12,
    paddingHorizontal: 18,
  },
  splitKm: {
    width: 44,
    fontSize: 13,
    fontWeight: '700',
    color: Palette.ink,
  },
  splitTrack: {
    flex: 1,
    height: 8,
    overflow: 'hidden',
    borderRadius: 4,
    backgroundColor: Palette.border,
  },
  splitFill: {
    height: 8,
    borderRadius: 4,
    backgroundColor: Palette.ink,
  },
  splitTime: {
    fontSize: 13,
    fontWeight: '500',
    color: Palette.muted,
  },
  deleteButton: {
    alignItems: 'center',
    paddingTop: 8,
    minHeight: 32,
  },
  deleteLabel: {
    fontSize: 15,
    fontWeight: '600',
    color: Palette.alert, // 되돌릴 수 없는 일이라 빨간색 (삭제 확인 팝업의 "삭제하기" 버튼과 같은 색)
  },
});
