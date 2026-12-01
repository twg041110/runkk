import React from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  Alert,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Feather } from '@expo/vector-icons';
import { useRouter, useLocalSearchParams } from 'expo-router';
import type { ScheduleItem } from './schedule';

const Palette = {
  background: '#F4F5F7',
  ink: '#212124',
  muted: '#767676',
  subText: '#8E9299',
  surface: '#FFFFFF',
  border: '#E5E5E5',
  accent: '#D9FA4B',
};

const FALLBACK_CONFIRMED: ScheduleItem = {
  id: 'sched-seoyeon-1027',
  dayNum: 27,
  dateLabel: '10.27 (화)',
  timeLabel: '오후 7:00',
  title: '서연님과 같이 달리기',
  type: 'friend-confirmed',
  badgeText: '친구',
  dDay: 'D-4',
  dayOfWeekTime: '화요일 19:00',
  fullDateLocation: '10월 27일 · 여의도한강공원 · 4.8km 러닝',
  meetingSpot: '여의나루역 2번 출구',
  courseName: '여의도 한바퀴 4.8km',
  targetPace: "6'30\"/km",
  inviter: '서연',
  friendInitial: '서',
  friendName: '서연',
  friendBg: '#DCE8F8',
};

export default function ScheduleDetailScreen() {
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const params = useLocalSearchParams<{ scheduleJson?: string }>();

  let item = FALLBACK_CONFIRMED;
  if (params.scheduleJson) {
    try {
      item = JSON.parse(params.scheduleJson);
    } catch {
      item = FALLBACK_CONFIRMED;
    }
  }

  const isPending = item.type === 'friend-pending';

  const handleCancelAction = () => {
    Alert.alert(
      isPending ? '초대 취소' : '일정 취소',
      isPending
        ? `${item.friendName}님에게 보낸 같이 달리기 초대를 취소할까요?`
        : `${item.title} 일정을 취소할까요?`,
      [
        { text: '닫기', style: 'cancel' },
        {
          text: isPending ? '초대 취소' : '일정 취소',
          style: 'destructive',
          onPress: () => router.back(),
        },
      ]
    );
  };

  return (
    <View style={[styles.screen, { paddingTop: insets.top }]}>
      {/* 상단 헤더 */}
      <View style={styles.header}>
        <TouchableOpacity style={styles.backBtn} onPress={() => router.back()}>
          <Feather name="chevron-left" size={26} color={Palette.ink} />
        </TouchableOpacity>
        <Text style={styles.headerTitle}>일정 상세</Text>
        <View style={styles.backBtn} />
      </View>

      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.content}>
        {/* 상단 검은색 일정 요약 히어로 카드 */}
        <View style={styles.heroCard}>
          <View style={styles.heroTopRow}>
            <Text style={styles.heroTitle}>{item.title}</Text>

            {isPending ? (
              <View style={styles.pendingDarkBadge}>
                <Text style={styles.pendingDarkBadgeText}>수락 대기</Text>
              </View>
            ) : (
              <View style={styles.dDayLimeBadge}>
                <Text style={styles.dDayLimeBadgeText}>{item.dDay || 'D-4'}</Text>
              </View>
            )}
          </View>

          <Text style={styles.heroTime}>{item.dayOfWeekTime}</Text>
          <Text style={styles.heroSub}>{item.fullDateLocation}</Text>
        </View>

        {/* 일정 정보 카드 */}
        <View style={styles.infoCard}>
          <Text style={styles.cardSectionTitle}>일정 정보</Text>

          <View style={styles.infoRow}>
            <Text style={styles.infoLabel}>만나는 곳</Text>
            <Text style={styles.infoVal}>{item.meetingSpot}</Text>
          </View>

          <View style={styles.infoRow}>
            <Text style={styles.infoLabel}>코스</Text>
            <Text style={styles.infoVal}>{item.courseName}</Text>
          </View>

          <View style={styles.infoRow}>
            <Text style={styles.infoLabel}>목표 페이스</Text>
            <Text style={styles.infoVal}>{item.targetPace}</Text>
          </View>

          <View style={[styles.infoRow, { marginBottom: 0 }]}>
            <Text style={styles.infoLabel}>초대한 사람</Text>
            <Text style={styles.infoVal}>{item.inviter}</Text>
          </View>
        </View>

        {/* 함께하는 친구 카드 */}
        <View style={styles.infoCard}>
          <Text style={styles.cardSectionTitle}>
            {isPending ? '함께하는 친구' : '함께하는 친구 2명'}
          </Text>

          <View style={styles.friendsInlineRow}>
            <View style={styles.friendChipItem}>
              <View style={[styles.avatarCircle, { backgroundColor: Palette.accent }]}>
                <Text style={styles.avatarInitial}>나</Text>
              </View>
              <Text style={styles.friendChipName}>나</Text>
            </View>

            <View style={styles.friendChipItem}>
              <View
                style={[
                  styles.avatarCircle,
                  { backgroundColor: item.friendBg || '#DCE8F8' },
                ]}
              >
                <Text style={styles.avatarInitial}>{item.friendInitial || '서'}</Text>
              </View>
              <Text style={styles.friendChipName}>
                {isPending
                  ? `${item.friendName || '민수'} · 수락 대기`
                  : item.friendName || '서연'}
              </Text>
            </View>
          </View>
        </View>

        <Text style={styles.helperText}>
          {isPending
            ? `${item.friendName || '민수'}님이 수락하면 일정이 확정돼요.`
            : '약속 시간 10분 전부터 같이 달리기를 시작할 수 있어요.'}
        </Text>
      </ScrollView>

      {/* 하단 버튼 영역 */}
      <View style={[styles.footer, { paddingBottom: Math.max(insets.bottom, 24) }]}>
        <View style={styles.disabledStartBtn}>
          <Text style={styles.disabledStartBtnText}>같이 달리기 시작</Text>
        </View>

        <TouchableOpacity
          style={styles.cancelLinkBtn}
          activeOpacity={0.7}
          onPress={handleCancelAction}
        >
          <Text style={styles.cancelLinkText}>
            {isPending ? '초대 취소' : '일정 취소'}
          </Text>
        </TouchableOpacity>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: Palette.background,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    height: 52,
  },
  backBtn: {
    width: 44,
    height: 40,
    justifyContent: 'center',
  },
  headerTitle: {
    fontSize: 18,
    fontWeight: '900',
    color: Palette.ink,
  },
  content: {
    paddingHorizontal: 20,
    paddingTop: 10,
  },
  heroCard: {
    backgroundColor: Palette.ink,
    borderRadius: 24,
    padding: 24,
    marginBottom: 14,
  },
  heroTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 10,
  },
  heroTitle: {
    fontSize: 15,
    fontWeight: '600',
    color: '#D1D5DB',
  },
  dDayLimeBadge: {
    backgroundColor: Palette.accent,
    paddingHorizontal: 12,
    paddingVertical: 4,
    borderRadius: 999,
  },
  dDayLimeBadgeText: {
    fontSize: 12,
    fontWeight: '900',
    color: Palette.ink,
  },
  pendingDarkBadge: {
    backgroundColor: '#373940',
    paddingHorizontal: 12,
    paddingVertical: 5,
    borderRadius: 999,
  },
  pendingDarkBadgeText: {
    fontSize: 12,
    fontWeight: '700',
    color: '#D1D5DB',
  },
  heroTime: {
    fontSize: 32,
    fontWeight: '900',
    color: Palette.surface,
    marginBottom: 8,
  },
  heroSub: {
    fontSize: 14,
    color: '#9CA3AF',
  },
  infoCard: {
    backgroundColor: Palette.surface,
    borderRadius: 22,
    padding: 22,
    borderWidth: 1,
    borderColor: Palette.border,
    marginBottom: 14,
  },
  cardSectionTitle: {
    fontSize: 16,
    fontWeight: '900',
    color: Palette.ink,
    marginBottom: 18,
  },
  infoRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 16,
  },
  infoLabel: {
    fontSize: 14,
    color: Palette.muted,
  },
  infoVal: {
    fontSize: 15,
    fontWeight: '800',
    color: Palette.ink,
  },
  friendsInlineRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 20,
  },
  friendChipItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  avatarCircle: {
    width: 40,
    height: 40,
    borderRadius: 20,
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarInitial: {
    fontSize: 15,
    fontWeight: '900',
    color: Palette.ink,
  },
  friendChipName: {
    fontSize: 15,
    fontWeight: '700',
    color: Palette.ink,
  },
  helperText: {
    fontSize: 13,
    color: Palette.subText,
    marginLeft: 4,
    marginTop: 2,
  },
  footer: {
    paddingHorizontal: 20,
    paddingTop: 12,
  },
  disabledStartBtn: {
    height: 56,
    borderRadius: 16,
    backgroundColor: '#E5E7EB',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 14,
  },
  disabledStartBtnText: {
    fontSize: 16,
    fontWeight: '800',
    color: '#9CA3AF',
  },
  cancelLinkBtn: {
    alignItems: 'center',
    paddingVertical: 8,
  },
  cancelLinkText: {
    fontSize: 15,
    fontWeight: '700',
    color: Palette.muted,
  },
});