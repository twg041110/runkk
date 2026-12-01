import React from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Feather } from '@expo/vector-icons';
import { useRouter } from 'expo-router';

const Palette = {
  background: '#F4F5F7',
  ink: '#212124',
  muted: '#767676',
  subText: '#8E9299',
  surface: '#FFFFFF',
  border: '#E5E5E5',
  accent: '#D9FA4B',
};

const RUNNER_AVATARS = [
  { initial: '지', bg: '#D9FA4B' },
  { initial: '수', bg: '#DCE8F8' },
  { initial: '민', bg: '#FDE8D7' },
  { initial: '하', bg: '#DCF3DE' },
  { initial: '도', bg: '#EAE2F8' },
  { initial: '+4', bg: '#EDEEF2' },
];

export default function CrewRunDetailScreen() {
  const insets = useSafeAreaInsets();
  const router = useRouter();

  const handleJoinTogether = () => {
    router.push({
      pathname: '/crew-run-status' as any,
      params: {
        initialMode: 'completed',
        crewName: '한강 새벽런 정기런',
        dateTime: '토요일 07:00',
        place: '여의도 물빛광장',
      },
    });
  };

  return (
    <View style={[styles.screen, { paddingTop: insets.top }]}>
      <View style={styles.header}>
        <TouchableOpacity style={styles.backBtn} onPress={() => router.back()}>
          <Feather name="chevron-left" size={26} color={Palette.ink} />
        </TouchableOpacity>
        <Text style={styles.headerTitle}>크루런 참여</Text>
        <View style={styles.backBtn} />
      </View>

      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.content}>
        <View style={styles.heroCard}>
          <View style={styles.heroTopRow}>
            <Text style={styles.heroTitle}>한강 새벽런 정기런</Text>
            <View style={styles.dDayBadge}>
              <Text style={styles.dDayText}>D-2</Text>
            </View>
          </View>

          <Text style={styles.heroTime}>토요일 07:00</Text>
          <Text style={styles.heroSub}>여의도한강공원 · 5km 러닝</Text>
        </View>

        <View style={styles.infoCard}>
          <Text style={styles.cardSectionTitle}>크루런 정보</Text>

          <View style={[styles.infoRow, styles.rowBorder]}>
            <Text style={styles.infoLabel}>집결 장소</Text>
            <Text style={styles.infoVal}>여의도 물빛광장</Text>
          </View>

          <View style={[styles.infoRow, styles.rowBorder]}>
            <Text style={styles.infoLabel}>코스</Text>
            <Text style={styles.infoVal}>마포대교 왕복 5km</Text>
          </View>

          <View style={[styles.infoRow, styles.rowBorder]}>
            <Text style={styles.infoLabel}>목표 페이스</Text>
            <Text style={styles.infoVal}>6'00"/km</Text>
          </View>

          <View style={styles.infoRow}>
            <Text style={styles.infoLabel}>준비물</Text>
            <Text style={styles.infoVal}>러닝화 · 물</Text>
          </View>
        </View>

        <View style={styles.infoCard}>
          <Text style={styles.cardSectionTitle}>함께 달릴 러너 9명</Text>

          <View style={styles.avatarStackRow}>
            {RUNNER_AVATARS.map((item, idx) => (
              <View
                key={idx}
                style={[
                  styles.stackAvatar,
                  {
                    backgroundColor: item.bg,
                    marginLeft: idx === 0 ? 0 : -10,
                    zIndex: RUNNER_AVATARS.length - idx,
                  },
                ]}
              >
                <Text style={styles.stackAvatarText}>{item.initial}</Text>
              </View>
            ))}
          </View>
        </View>

        <Text style={styles.helperText}>
          출발 1시간 전까지 불참으로 바꿀 수 있어요.
        </Text>
      </ScrollView>

      <View style={[styles.footer, { paddingBottom: Math.max(insets.bottom, 20) }]}>
        <TouchableOpacity
          style={styles.joinBtn}
          activeOpacity={0.85}
          onPress={handleJoinTogether}
        >
          <Text style={styles.joinBtnText}>같이 달리기</Text>
        </TouchableOpacity>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: Palette.background },
  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 16, height: 52 },
  backBtn: { width: 44, height: 40, justifyContent: 'center' },
  headerTitle: { fontSize: 18, fontWeight: '900', color: Palette.ink },
  content: { paddingHorizontal: 20, paddingTop: 10 },
  heroCard: { backgroundColor: Palette.ink, borderRadius: 24, padding: 24, marginBottom: 14 },
  heroTopRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 10 },
  heroTitle: { fontSize: 15, fontWeight: '600', color: '#D1D5DB' },
  dDayBadge: { backgroundColor: Palette.accent, paddingHorizontal: 12, paddingVertical: 4, borderRadius: 999 },
  dDayText: { fontSize: 12, fontWeight: '900', color: Palette.ink },
  heroTime: { fontSize: 32, fontWeight: '900', color: Palette.surface, marginBottom: 8 },
  heroSub: { fontSize: 14, color: '#9CA3AF' },
  infoCard: { backgroundColor: Palette.surface, borderRadius: 22, paddingHorizontal: 22, paddingTop: 22, paddingBottom: 8, borderWidth: 1, borderColor: Palette.border, marginBottom: 14 },
  cardSectionTitle: { fontSize: 16, fontWeight: '900', color: Palette.ink, marginBottom: 12 },
  infoRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingVertical: 15 },
  rowBorder: { borderBottomWidth: 1, borderBottomColor: '#F1F2F4' },
  infoLabel: { fontSize: 14, color: Palette.muted },
  infoVal: { fontSize: 15, fontWeight: '800', color: Palette.ink },
  avatarStackRow: { flexDirection: 'row', alignItems: 'center', paddingTop: 4, paddingBottom: 14 },
  stackAvatar: { width: 44, height: 44, borderRadius: 22, borderWidth: 2, borderColor: Palette.surface, alignItems: 'center', justifyContent: 'center' },
  stackAvatarText: { fontSize: 15, fontWeight: '900', color: Palette.ink },
  helperText: { fontSize: 13, color: Palette.subText, marginLeft: 4, marginTop: 2 },
  footer: { paddingHorizontal: 20, paddingTop: 14, backgroundColor: Palette.surface, borderTopWidth: 1, borderTopColor: Palette.border },
  joinBtn: { height: 58, borderRadius: 29, backgroundColor: Palette.ink, alignItems: 'center', justifyContent: 'center' },
  joinBtnText: { fontSize: 16, fontWeight: '900', color: Palette.accent },
});