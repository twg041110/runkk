import React, { useState } from 'react';
import { View, Text, StyleSheet, ScrollView, TouchableOpacity, Modal, Pressable } from 'react-native';
import { Feather } from '@expo/vector-icons';
import { useRouter, useLocalSearchParams } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Svg, { Path, Circle } from 'react-native-svg';

const Palette = {
  background: '#F4F5F7',
  ink: '#212124',
  muted: '#767676',
  surface: '#FFFFFF',
  border: '#E5E5E5',
  accent: '#D9FA4B',
  red: '#FF3B30',
};

const DEFAULT_SEGMENTS = [
  { km: '1km', pace: "5'52\"", percent: 90 },
  { km: '2km', pace: "6'05\"", percent: 85 },
  { km: '0.4km', pace: "2'21\"", percent: 35 },
];

export default function RecordDetailScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const params = useLocalSearchParams<{
    id?: string;
    fullDateTitle?: string;
    subtitle?: string;
    isGoalSuccess?: string;
    distance?: string;
    duration?: string;
    pace?: string;
    calories?: string;
    bestPace?: string;
    cadence?: string;
    elevation?: string;
    segmentsJson?: string;
    from?: string;
  }>();

  const [isModalVisible, setIsModalVisible] = useState(false);

  const recordId = params.id || 'rec-1023';
  const fullDateTitle = params.fullDateTitle || '10월 23일 (금) 오전 7:05';
  const subtitle = params.subtitle || '목표 거리 2km';
  const isGoalSuccess = params.isGoalSuccess ? params.isGoalSuccess === 'true' : true;
  const distance = params.distance || '2.4';
  const duration = params.duration || '14:20';
  const pace = params.pace || "5'58\"";
  const calories = params.calories || '144';
  const bestPace = params.bestPace || "5'21\"";
  const cadence = params.cadence || '172';
  const elevation = params.elevation || '+12';

  let segments = DEFAULT_SEGMENTS;
  if (params.segmentsJson) {
    try {
      segments = JSON.parse(params.segmentsJson);
    } catch {
      segments = DEFAULT_SEGMENTS;
    }
  }

  const handleConfirmDelete = () => {
    setIsModalVisible(false);
    if (params.from === 'my-records') {
      router.replace({
        pathname: '/my-records' as any,
        params: { deletedId: recordId },
      });
    } else {
      router.back();
    }
  };

  return (
    <View style={[styles.screen, { paddingTop: insets.top }]}>
      <View style={styles.header}>
        <TouchableOpacity style={styles.iconBtn} onPress={() => router.back()}>
          <Feather name="chevron-left" size={28} color={Palette.ink} />
        </TouchableOpacity>
        <Text style={styles.headerTitle}>러닝 기록</Text>
        <TouchableOpacity style={styles.iconBtn}>
          <Feather name="share" size={22} color={Palette.ink} />
        </TouchableOpacity>
      </View>

      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.content}>
        <Text style={styles.dateTitle}>{fullDateTitle}</Text>
        <View style={styles.badgeRow}>
          <View style={styles.grayBadge}>
            <Text style={styles.grayBadgeText}>{subtitle}</Text>
          </View>
          {isGoalSuccess && (
            <View style={styles.blackBadge}>
              <Text style={styles.blackBadgeText}>성공</Text>
            </View>
          )}
        </View>

        {/* 경로 미니맵 */}
        <View style={styles.mapBox}>
          <Svg width="100%" height="100%" viewBox="0 0 300 160" preserveAspectRatio="none">
            <Path d="M0 60 Q 150 140 300 80 L300 160 L0 160 Z" fill="#D0E3F3" />
            <Path
              d="M40 130 Q 150 100 260 40"
              fill="none"
              stroke={Palette.ink}
              strokeWidth={6}
              strokeLinecap="round"
            />
            <Circle
              cx={40}
              cy={130}
              r={6}
              fill={Palette.surface}
              stroke={Palette.ink}
              strokeWidth={3}
            />
            <Circle
              cx={260}
              cy={40}
              r={6}
              fill={Palette.accent}
              stroke={Palette.ink}
              strokeWidth={3}
            />
          </Svg>
        </View>

        <Text style={styles.bigDistance}>
          {distance} <Text style={styles.bigDistanceUnit}>km</Text>
        </Text>

        <View style={styles.statsCard}>
          <View style={styles.statRow}>
            <View style={styles.statBox}>
              <Text style={styles.statLabel}>시간</Text>
              <Text style={styles.statVal}>{duration}</Text>
            </View>
            <View style={styles.statBox}>
              <Text style={styles.statLabel}>평균 페이스</Text>
              <Text style={styles.statVal}>{pace}</Text>
            </View>
            <View style={styles.statBox}>
              <Text style={styles.statLabel}>칼로리</Text>
              <Text style={styles.statVal}>
                {calories} <Text style={styles.statSub}>kcal</Text>
              </Text>
            </View>
          </View>
          <View style={styles.statRow}>
            <View style={styles.statBox}>
              <Text style={styles.statLabel}>최고 페이스</Text>
              <Text style={styles.statVal}>{bestPace}</Text>
            </View>
            <View style={styles.statBox}>
              <Text style={styles.statLabel}>케이던스</Text>
              <Text style={styles.statVal}>
                {cadence} <Text style={styles.statSub}>spm</Text>
              </Text>
            </View>
            <View style={styles.statBox}>
              <Text style={styles.statLabel}>고도</Text>
              <Text style={styles.statVal}>
                {elevation} <Text style={styles.statSub}>m</Text>
              </Text>
            </View>
          </View>
        </View>

        <View style={styles.segmentCard}>
          <Text style={styles.segmentTitle}>구간 기록</Text>
          {segments.map((seg, i) => (
            <View key={i} style={styles.segmentItem}>
              <Text style={styles.segLabel}>{seg.km}</Text>
              <View style={styles.segBarBg}>
                <View style={[styles.segBarFill, { width: `${seg.percent}%` }]} />
              </View>
              <Text style={styles.segPace}>{seg.pace}</Text>
            </View>
          ))}
        </View>

        {/* 기록 삭제 버튼 */}
        <TouchableOpacity style={styles.deleteTextBtn} onPress={() => setIsModalVisible(true)}>
          <Text style={styles.deleteText}>기록 삭제</Text>
        </TouchableOpacity>

        <View style={{ height: 40 }} />
      </ScrollView>

      {/* 삭제 확인 모달 */}
      <Modal
        visible={isModalVisible}
        transparent
        animationType="fade"
        onRequestClose={() => setIsModalVisible(false)}
      >
        <Pressable style={styles.modalOverlay} onPress={() => setIsModalVisible(false)}>
          <Pressable style={styles.modalBox} onPress={(e) => e.stopPropagation()}>
            <Text style={styles.modalTitle}>이 기록을 삭제할까요?</Text>
            <Text style={styles.modalDesc}>
              삭제한 기록은 되돌릴 수 없어요. 기록 통계와 주간 목표에서도 빠져요.
            </Text>
            <View style={styles.modalButtons}>
              <TouchableOpacity
                style={styles.modalCancelBtn}
                activeOpacity={0.8}
                onPress={() => setIsModalVisible(false)}
              >
                <Text style={styles.cancelBtnText}>취소</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={styles.modalDeleteBtn}
                activeOpacity={0.8}
                onPress={handleConfirmDelete}
              >
                <Text style={styles.deleteBtnText}>삭제하기</Text>
              </TouchableOpacity>
            </View>
          </Pressable>
        </Pressable>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: Palette.background },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    height: 56,
  },
  iconBtn: { width: 40, height: 40, justifyContent: 'center', alignItems: 'center' },
  headerTitle: { fontSize: 18, fontWeight: 'bold', color: Palette.ink },
  content: { paddingHorizontal: 24, paddingTop: 10 },
  dateTitle: { fontSize: 18, fontWeight: 'bold', color: Palette.ink, marginBottom: 12 },
  badgeRow: { flexDirection: 'row', gap: 8, marginBottom: 20 },
  grayBadge: {
    backgroundColor: Palette.surface,
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: Palette.border,
  },
  grayBadgeText: { fontSize: 12, fontWeight: '600', color: Palette.muted },
  blackBadge: {
    backgroundColor: Palette.ink,
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 999,
  },
  blackBadgeText: { fontSize: 12, fontWeight: 'bold', color: Palette.accent },
  mapBox: {
    height: 160,
    backgroundColor: '#E2E8F0',
    borderRadius: 16,
    overflow: 'hidden',
    marginBottom: 24,
  },
  bigDistance: { fontSize: 60, fontWeight: '900', color: Palette.ink, marginBottom: 20 },
  bigDistanceUnit: { fontSize: 24, fontWeight: 'bold', color: Palette.muted },
  statsCard: {
    backgroundColor: Palette.surface,
    borderRadius: 16,
    padding: 20,
    borderWidth: 1,
    borderColor: Palette.border,
    gap: 24,
    marginBottom: 16,
  },
  statRow: { flexDirection: 'row', justifyContent: 'space-between' },
  statBox: { flex: 1 },
  statLabel: { fontSize: 12, color: Palette.muted, marginBottom: 6 },
  statVal: { fontSize: 20, fontWeight: 'bold', color: Palette.ink },
  statSub: { fontSize: 13, fontWeight: '600' },
  segmentCard: {
    backgroundColor: Palette.surface,
    borderRadius: 16,
    padding: 20,
    borderWidth: 1,
    borderColor: Palette.border,
    marginBottom: 30,
  },
  segmentTitle: { fontSize: 15, fontWeight: 'bold', color: Palette.ink, marginBottom: 20 },
  segmentItem: { flexDirection: 'row', alignItems: 'center', marginBottom: 16 },
  segLabel: { width: 44, fontSize: 13, fontWeight: 'bold', color: Palette.ink },
  segBarBg: {
    flex: 1,
    height: 8,
    backgroundColor: Palette.border,
    borderRadius: 4,
    marginHorizontal: 12,
  },
  segBarFill: { height: '100%', backgroundColor: Palette.ink, borderRadius: 4 },
  segPace: { width: 44, fontSize: 13, color: Palette.muted, textAlign: 'right' },
  deleteTextBtn: { alignSelf: 'center', padding: 10 },
  deleteText: { fontSize: 14, color: Palette.muted, textDecorationLine: 'underline' },
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.5)',
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: 24,
  },
  modalBox: {
    width: '100%',
    backgroundColor: Palette.surface,
    borderRadius: 28,
    padding: 26,
  },
  modalTitle: { fontSize: 20, fontWeight: '900', color: Palette.ink, marginBottom: 12 },
  modalDesc: { fontSize: 15, color: Palette.muted, lineHeight: 22, marginBottom: 26 },
  modalButtons: { flexDirection: 'row', gap: 12 },
  modalCancelBtn: {
    flex: 1,
    backgroundColor: '#EDEEF2',
    paddingVertical: 16,
    borderRadius: 999,
    alignItems: 'center',
  },
  cancelBtnText: { fontSize: 16, fontWeight: '700', color: Palette.ink },
  modalDeleteBtn: {
    flex: 1,
    backgroundColor: Palette.red,
    paddingVertical: 16,
    borderRadius: 999,
    alignItems: 'center',
  },
  deleteBtnText: { fontSize: 16, fontWeight: '700', color: Palette.surface },
});