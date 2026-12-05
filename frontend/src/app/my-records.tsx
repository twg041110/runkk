import React, { useState, useCallback } from 'react';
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
import { formatDuration, formatPace } from '../utils/runStorage';

const Palette = {
  background: '#F4F5F7',
  ink: '#212124',
  muted: '#767676',
  subText: '#8E9299',
  surface: '#FFFFFF',
  border: '#E5E5E5',
  accent: '#D9FA4B',
};

const WEEKDAYS = ['일', '월', '화', '수', '목', '금', '토'];

/** 목록 날짜: "10.19 (월)" */
function dateLabel(date: string) {
  const d = new Date(date);
  return `${d.getMonth() + 1}.${d.getDate()} (${WEEKDAYS[d.getDay()]})`;
}

/** 위쪽 요약: 누적 거리 · 총 횟수 · 평균 페이스 */
function calculateRunStats(records: RunItem[]) {
  const totalKm = records.reduce((s, r) => s + r.distanceKm, 0);
  const totalSec = records.reduce((s, r) => s + r.durationSec, 0);
  return {
    totalDistanceText: totalKm.toFixed(2),
    count: records.length,
    avgPaceText: formatPace(totalKm > 0 ? totalSec / totalKm : 0),
  };
}

export default function MyRecordsScreen() {
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const [records, setRecords] = useState<RunItem[]>([]);

  useFocusEffect(
    useCallback(() => {
      // 로그인했으면 서버 기록, 계정 없이면 폰 기록. 서버에 연결되지 않으면 빈 기록
      fetchMyRuns().then(setRecords).catch(() => setRecords([]));
    }, [])
  );

  const stats = calculateRunStats(records);

  return (
    <View style={[styles.screen, { paddingTop: insets.top }]}>
      <View style={styles.header}>
        <TouchableOpacity style={styles.backBtn} onPress={() => router.back()}>
          <Feather name="chevron-left" size={26} color={Palette.ink} />
        </TouchableOpacity>
        <Text style={styles.headerTitle}>내 러닝 기록</Text>
        <View style={styles.backBtn} />
      </View>

      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.content}>
        {/* 상단 요약 카드 */}
        <View style={styles.summaryCard}>
          <View style={styles.summaryCol}>
            <Text style={styles.summaryLabel}>누적 거리</Text>
            <Text style={styles.summaryVal}>{stats.totalDistanceText} km</Text>
          </View>
          <View style={styles.vDivider} />
          <View style={styles.summaryCol}>
            <Text style={styles.summaryLabel}>총 횟수</Text>
            <Text style={styles.summaryVal}>{stats.count}회</Text>
          </View>
          <View style={styles.vDivider} />
          <View style={styles.summaryCol}>
            <Text style={styles.summaryLabel}>평균 페이스</Text>
            <Text style={styles.summaryVal}>{stats.avgPaceText}</Text>
          </View>
        </View>

        {records.length === 0 ? (
          <View style={styles.emptyBox}>
            <Text style={styles.emptyTitle}>아직 러닝 기록이 없어요</Text>
            <Text style={styles.emptySub}>
              첫 달리기를 시작해서 나만의 러닝 기록을 남겨보세요!
            </Text>
            <TouchableOpacity
              style={styles.startBtn}
              activeOpacity={0.85}
              onPress={() => router.push('/countdown' as any)}
            >
              <Text style={styles.startBtnText}>지금 달리기 시작</Text>
            </TouchableOpacity>
          </View>
        ) : (
          <View style={styles.listCard}>
            {records.map((item, idx) => (
              <View
                key={item.id}
                style={[
                  styles.recordRow,
                  idx < records.length - 1 && styles.rowBorder,
                ]}
              >
                <View style={styles.rowLeft}>
                  <Text style={styles.recordDate}>{dateLabel(item.date)}</Text>
                  <Text style={styles.recordTitle}>{item.title}</Text>
                </View>

                <View style={styles.rowRight}>
                  <Text style={styles.recordDist}>{item.distanceKm.toFixed(2)} km</Text>
                  <Text style={styles.recordMeta}>
                    {formatDuration(item.durationSec)} · {formatPace(item.paceSecPerKm)}
                  </Text>
                </View>
              </View>
            ))}
          </View>
        )}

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
  summaryCard: { backgroundColor: Palette.ink, borderRadius: 22, paddingVertical: 20, paddingHorizontal: 16, flexDirection: 'row', alignItems: 'center', marginBottom: 18 },
  summaryCol: { flex: 1, alignItems: 'center', gap: 6 },
  summaryLabel: { fontSize: 12, color: '#9CA3AF' },
  summaryVal: { fontSize: 18, fontWeight: '900', color: Palette.surface },
  vDivider: { width: 1, height: 28, backgroundColor: '#374151' },
  emptyBox: { backgroundColor: Palette.surface, borderRadius: 24, paddingVertical: 48, paddingHorizontal: 24, alignItems: 'center', borderWidth: 1, borderColor: Palette.border },
  emptyTitle: { fontSize: 18, fontWeight: '900', color: Palette.ink, marginBottom: 8 },
  emptySub: { fontSize: 14, color: Palette.muted, textAlign: 'center', marginBottom: 22, lineHeight: 20 },
  startBtn: { backgroundColor: Palette.ink, paddingHorizontal: 22, paddingVertical: 14, borderRadius: 999 },
  startBtnText: { fontSize: 14, fontWeight: '800', color: Palette.accent },
  listCard: { backgroundColor: Palette.surface, borderRadius: 22, paddingHorizontal: 20, borderWidth: 1, borderColor: Palette.border },
  recordRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingVertical: 18 },
  rowBorder: { borderBottomWidth: 1, borderBottomColor: '#F1F2F4' },
  rowLeft: { gap: 4 },
  recordDate: { fontSize: 12, color: Palette.subText, fontWeight: '600' },
  recordTitle: { fontSize: 16, fontWeight: '800', color: Palette.ink },
  rowRight: { alignItems: 'flex-end', gap: 4 },
  recordDist: { fontSize: 17, fontWeight: '900', color: Palette.ink },
  recordMeta: { fontSize: 12, color: Palette.muted },
});