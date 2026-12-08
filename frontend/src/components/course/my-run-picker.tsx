/**
 * 내가 뛴 코스 고르기 (코스 추천 > 코스 등록 시트 맨 위)
 *
 * 내 러닝 기록 중 지도에 그릴 길이 있는 최근 기록을 가로로 늘어놓아요.
 * - 맨 왼쪽이 가장 최근 기록이고, 화면 밖 기록은 옆으로 밀어서 봐요
 * - 카드 위쪽: 러닝 결과 화면과 같은 지도(components/run/run-map.tsx). 달린 길이 노란 선으로 칠해져 있어요
 * - 카드 아래쪽: 달린 곳을 동까지만 적어요 (예: 서울특별시 송파구 잠실동)
 * - 카드를 누르면 고르고, 한 번 더 누르면 고른 것을 풀어요
 *
 * 지도를 여러 개 띄우면 폰이 느려져서 최근 기록 MAX_RUNS개까지만 보여 줘요.
 */
import * as Location from 'expo-location';
import { useEffect, useState } from 'react';
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';

import { NoTabSwipe } from '@/components/common/tab-swipe';
import { RunMap } from '@/components/run/run-map';
import { Palette } from '@/constants/theme';
import { errorMessage } from '@/lib/api';
import { fetchMyRuns, fetchRunDetail } from '@/lib/runs';

const MAX_RUNS = 8;
const CARD_WIDTH = 220;

/** 고를 수 있는 러닝 기록 하나 */
export type MyRun = {
  id: string;
  date: string;
  distanceKm: number;
  route: { lat: number; lng: number }[];
  place: string; // "서울특별시 송파구 잠실동". 못 찾으면 빈 글자
};

/** 좌표 → 동까지의 주소. 폰이 주는 값(시 · 구 · 동)에서 겹치는 것은 빼고 이어 붙여요 */
async function placeOf(point: { lat: number; lng: number }) {
  try {
    const [g] = await Location.reverseGeocodeAsync({ latitude: point.lat, longitude: point.lng });
    if (!g) return '';
    const parts = [g.region, g.city, g.subregion, g.district].filter((p): p is string => Boolean(p));
    return parts.filter((p, i) => parts.indexOf(p) === i).join(' ');
  } catch {
    return ''; // 웹은 주소 찾기가 안 되고, 폰도 인터넷이 없으면 못 찾아요
  }
}

/** 최근 러닝 기록 중 길이 남아 있는 것만 (최신 기록이 먼저) */
async function loadMyRuns(): Promise<MyRun[]> {
  const recent = (await fetchMyRuns()).slice(0, MAX_RUNS);
  const details = await Promise.all(recent.map((r) => fetchRunDetail(r.id).catch(() => null)));
  const withRoute = details.filter((d): d is NonNullable<typeof d> => d !== null && d.route.length >= 2);

  // 안드로이드는 위치 권한이 있어야 주소를 찾을 수 있어요. 없으면 주소 없이 지도만 보여 줘요
  const permission = await Location.getForegroundPermissionsAsync().catch(() => null);
  const runs: MyRun[] = [];
  for (const d of withRoute) {
    // 주소 찾기를 한꺼번에 많이 하면 폰이 막아서, 하나씩 차례로 해요
    const place = permission?.granted ? await placeOf(d.route[0]) : '';
    runs.push({ id: d.id, date: d.date, distanceKm: d.distanceKm, route: d.route.map((p) => ({ lat: p.lat, lng: p.lng })), place });
  }
  return runs;
}

function dateLabel(date: string) {
  const d = new Date(date);
  return `${d.getMonth() + 1}월 ${d.getDate()}일`;
}

export function MyRunPicker({ selectedId, onSelect }: { selectedId: string | null; onSelect: (run: MyRun | null) => void }) {
  const [runs, setRuns] = useState<MyRun[] | null>(null); // null이면 받는 중
  const [error, setError] = useState('');

  useEffect(() => {
    let alive = true; // 시트를 닫은 뒤에 도착한 결과는 버려요
    loadMyRuns()
      .then((value) => alive && setRuns(value))
      .catch((e) => alive && setError(errorMessage(e)));
    return () => {
      alive = false;
    };
  }, []);

  return (
    <View style={styles.box}>
      <Text style={styles.label}>내가 뛴 코스에서 고르기</Text>
      {error ? (
        <Text style={styles.muted}>러닝 기록을 불러오지 못했어요. {error}</Text>
      ) : runs === null ? (
        <ActivityIndicator style={styles.loading} color={Palette.muted} />
      ) : runs.length === 0 ? (
        <Text style={styles.muted}>아직 지도에 남은 러닝 기록이 없어요. 한 번 달리고 오면 여기에서 고를 수 있어요.</Text>
      ) : (
        // 가로로 넘기는 목록이라 여기서는 탭이 넘어가지 않게 해요 (components/common/tab-swipe.tsx)
        <NoTabSwipe>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.list}>
          {runs.map((run) => {
            const selected = run.id === selectedId;
            return (
              <Pressable
                key={run.id}
                style={styles.card}
                onPress={() => onSelect(selected ? null : run)}
                accessibilityRole="radio"
                accessibilityState={{ selected }}
                accessibilityLabel={`${dateLabel(run.date)} ${run.distanceKm.toFixed(1)}킬로미터 ${run.place}`}>
                {/* 지도는 보기만 해요. 지도가 손가락을 가져가면 옆으로 밀기 · 누르기가 안 돼서 막아 둬요 */}
                <View style={[styles.mapFrame, selected && styles.mapFrameOn]} pointerEvents="none">
                  <RunMap points={run.route.map((p) => ({ ...p, at: 0 }))} live={false} />
                </View>
                <Text style={styles.place} numberOfLines={1}>
                  {run.place || '위치를 찾지 못했어요'}
                </Text>
                <Text style={styles.meta}>
                  {dateLabel(run.date)} · {run.distanceKm.toFixed(1)}km{selected ? ' · 고름' : ''}
                </Text>
              </Pressable>
            );
          })}
        </ScrollView>
        </NoTabSwipe>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  box: {
    gap: 8,
  },
  label: {
    fontSize: 14,
    fontWeight: '700',
    color: Palette.ink,
  },
  muted: {
    fontSize: 14,
    lineHeight: 20,
    color: Palette.muted,
  },
  loading: {
    height: 120,
  },
  list: {
    gap: 12,
    paddingRight: 4,
  },
  card: {
    width: CARD_WIDTH,
    gap: 4,
  },
  mapFrame: {
    borderRadius: 22,
    borderWidth: 3,
    borderColor: 'transparent',
    overflow: 'hidden',
  },
  mapFrameOn: {
    borderColor: Palette.ink,
  },
  place: {
    marginTop: 4,
    fontSize: 14,
    fontWeight: '700',
    color: Palette.ink,
  },
  meta: {
    fontSize: 12,
    color: Palette.muted,
  },
});
