import React, { useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Feather } from '@expo/vector-icons';
import { useRouter, useLocalSearchParams } from 'expo-router';

const Palette = {
  background: '#F4F5F7',
  ink: '#212124',
  muted: '#767676',
  subText: '#8E9299',
  surface: '#FFFFFF',
  border: '#E5E5E5',
  accent: '#D9FA4B',
};

export default function CrewRunStatusScreen() {
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const params = useLocalSearchParams<{
    initialMode?: 'completed' | 'cancelled';
    crewName?: string;
    dateTime?: string;
    place?: string;
  }>();

  const crewName = params.crewName || '한강 새벽런 정기런';
  const dateTime = params.dateTime || '토요일 07:00';
  const place = params.place || '여의도 물빛광장';

  const [isCancelled, setIsCancelled] = useState(
    params.initialMode === 'cancelled'
  );

  const handleDecline = () => {
    setIsCancelled(true);
  };

  return (
    <View style={[styles.screen, { paddingTop: insets.top }]}>
      <View style={styles.centerBody}>
        {isCancelled ? (
          <View style={styles.cancelCircle}>
            <Feather name="x" size={38} color={Palette.ink} />
          </View>
        ) : (
          <View style={styles.successCircle}>
            <Feather name="check" size={38} color={Palette.ink} />
          </View>
        )}

        <Text style={styles.mainTitle}>
          {isCancelled ? '크루런 참석 신청을 취소했어요' : '크루런 참여가 완료됐어요'}
        </Text>
        <Text style={styles.subDesc}>
          {isCancelled
            ? '다음 크루런에서 만나요.\n언제든 다시 참여할 수 있어요.'
            : '출발 1시간 전에 알려드릴게요.\n크루원들이 함께 달릴 준비를 하고 있어요.'}
        </Text>

        <View style={styles.infoCard}>
          <View style={[styles.row, styles.rowBorder]}>
            <Text style={styles.label}>크루런</Text>
            <Text style={[styles.val, isCancelled && styles.valCancelled]}>
              {crewName}
            </Text>
          </View>

          <View style={[styles.row, styles.rowBorder]}>
            <Text style={styles.label}>일시</Text>
            <Text style={[styles.val, isCancelled && styles.valCancelled]}>
              {dateTime}
            </Text>
          </View>

          <View style={styles.row}>
            <Text style={styles.label}>장소</Text>
            <Text style={[styles.val, isCancelled && styles.valCancelled]}>
              {place}
            </Text>
          </View>
        </View>
      </View>

      <View style={[styles.footer, { paddingBottom: Math.max(insets.bottom, 20) }]}>
        {isCancelled ? (
          <TouchableOpacity
            style={styles.fullConfirmBtn}
            activeOpacity={0.85}
            onPress={() => router.back()}
          >
            <Text style={styles.confirmLimeText}>확인</Text>
          </TouchableOpacity>
        ) : (
          <View style={styles.splitBtnRow}>
            <TouchableOpacity
              style={styles.declineBtn}
              activeOpacity={0.85}
              onPress={handleDecline}
            >
              <Text style={styles.declineBtnText}>불참하기</Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={styles.confirmBtn}
              activeOpacity={0.85}
              onPress={() => router.back()}
            >
              <Text style={styles.confirmLimeText}>확인</Text>
            </TouchableOpacity>
          </View>
        )}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: Palette.background },
  centerBody: { flex: 1, justifyContent: 'center', alignItems: 'center', paddingHorizontal: 22 },
  successCircle: { width: 88, height: 88, borderRadius: 44, backgroundColor: Palette.accent, alignItems: 'center', justifyContent: 'center', marginBottom: 24 },
  cancelCircle: { width: 88, height: 88, borderRadius: 44, backgroundColor: '#E5E7EB', alignItems: 'center', justifyContent: 'center', marginBottom: 24 },
  mainTitle: { fontSize: 23, fontWeight: '900', color: Palette.ink, marginBottom: 12, textAlign: 'center' },
  subDesc: { fontSize: 15, color: Palette.muted, textAlign: 'center', lineHeight: 22, marginBottom: 28 },
  infoCard: { width: '100%', backgroundColor: Palette.surface, borderRadius: 22, paddingHorizontal: 22, borderWidth: 1, borderColor: Palette.border },
  row: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingVertical: 18 },
  rowBorder: { borderBottomWidth: 1, borderBottomColor: '#F1F2F4' },
  label: { fontSize: 14, color: Palette.muted },
  val: { fontSize: 15, fontWeight: '800', color: Palette.ink },
  valCancelled: { color: Palette.subText, textDecorationLine: 'line-through' },
  footer: { paddingHorizontal: 20, paddingTop: 14, backgroundColor: Palette.surface, borderTopWidth: 1, borderTopColor: Palette.border },
  splitBtnRow: { flexDirection: 'row', gap: 10 },
  declineBtn: { flex: 0.85, height: 56, borderRadius: 16, backgroundColor: Palette.surface, borderWidth: 1, borderColor: Palette.border, alignItems: 'center', justifyContent: 'center' },
  declineBtnText: { fontSize: 16, fontWeight: '800', color: '#EF4444' },
  confirmBtn: { flex: 1.3, height: 56, borderRadius: 16, backgroundColor: Palette.ink, alignItems: 'center', justifyContent: 'center' },
  fullConfirmBtn: { height: 56, borderRadius: 16, backgroundColor: Palette.ink, alignItems: 'center', justifyContent: 'center' },
  confirmLimeText: { fontSize: 16, fontWeight: '900', color: Palette.accent },
});