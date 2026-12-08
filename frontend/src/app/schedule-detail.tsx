import React, { useState } from 'react';
import {
  Alert,
  SafeAreaView,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { cancelRunInvite } from '../lib/friends';
import { setAttendance } from '../lib/crews';

type FriendMember = {
  initial: string;
  name: string;
  isMe?: boolean;
};

export default function ScheduleDetailScreen() {
  const router = useRouter();
  const [submitting, setSubmitting] = useState(false);

  const params = useLocalSearchParams<{
    kind?: string;
    rawId?: string;
    title?: string;
    dDay?: string;
    dayTimeHeading?: string;
    subLocationSummary?: string;
    meetingPlace?: string;
    course?: string;
    targetPace?: string;
    inviter?: string;
    friendsJson?: string;
  }>();

  const title = params.title ?? '러닝 일정';
  const dDay = params.dDay ?? 'D-DAY';
  const dayTimeHeading = params.dayTimeHeading ?? '';
  const subLocationSummary = params.subLocationSummary ?? '';
  const meetingPlace = params.meetingPlace ?? '장소 미정';
  const course = params.course ?? '장소 미정';
  const targetPace = params.targetPace ?? '자유 페이스';
  const inviter = params.inviter ?? '';

  let friends: FriendMember[] = [{ initial: '나', name: '나', isMe: true }];
  if (params.friendsJson) {
    try {
      friends = JSON.parse(params.friendsJson);
    } catch {}
  }

  const handleCancelSchedule = () => {
    Alert.alert('일정 취소', '이 러닝 일정을 취소할까요?', [
      { text: '닫기', style: 'cancel' },
      {
        text: '일정 취소',
        style: 'destructive',
        onPress: async () => {
          const idNum = Number(params.rawId);
          if (!idNum || submitting) {
            router.back();
            return;
          }
          try {
            setSubmitting(true);
            if (params.kind === 'crew') {
              await setAttendance(idNum, false);
            } else {
              await cancelRunInvite(idNum);
            }
          } catch {
          } finally {
            setSubmitting(false);
            router.back();
          }
        },
      },
    ]);
  };

  return (
    <SafeAreaView style={styles.container}>
      <View style={styles.header}>
        <TouchableOpacity
          onPress={() => router.back()}
          style={styles.backBtn}
          hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
        >
          <Ionicons name="chevron-back" size={24} color="#17191C" />
        </TouchableOpacity>
        <Text style={styles.headerTitle}>일정 상세</Text>
        <View style={styles.backBtn} />
      </View>

      <ScrollView
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
      >
        <View style={styles.heroCard}>
          <View style={styles.heroTopRow}>
            <Text style={styles.heroSubtitle}>{title}</Text>
            <View style={styles.dDayBadge}>
              <Text style={styles.dDayText}>{dDay}</Text>
            </View>
          </View>
          <Text style={styles.heroTime}>{dayTimeHeading}</Text>
          <Text style={styles.heroLocation}>{subLocationSummary}</Text>
        </View>

        <View style={styles.infoCard}>
          <Text style={styles.cardSectionTitle}>일정 정보</Text>

          <View style={styles.infoRow}>
            <Text style={styles.infoLabel}>만나는 곳</Text>
            <Text style={styles.infoValue}>{meetingPlace}</Text>
          </View>
          <View style={styles.infoRow}>
            <Text style={styles.infoLabel}>코스</Text>
            <Text style={styles.infoValue}>{course}</Text>
          </View>
          <View style={styles.infoRow}>
            <Text style={styles.infoLabel}>목표 페이스</Text>
            <Text style={styles.infoValue}>{targetPace}</Text>
          </View>
          <View style={[styles.infoRow, { marginBottom: 0 }]}>
            <Text style={styles.infoLabel}>초대한 사람</Text>
            <Text style={styles.infoValue}>{inviter}</Text>
          </View>
        </View>

        <View style={styles.infoCard}>
          <Text style={styles.cardSectionTitle}>
            함께하는 친구 {friends.length}명
          </Text>
          <View style={styles.friendsRow}>
            {friends.map((friend, idx) => (
              <View key={idx} style={styles.friendItem}>
                <View
                  style={[
                    styles.avatarCircle,
                    friend.isMe ? styles.avatarLime : styles.avatarBlue,
                  ]}
                >
                  <Text style={styles.avatarText}>{friend.initial}</Text>
                </View>
                <Text style={styles.friendName}>{friend.name}</Text>
              </View>
            ))}
          </View>
        </View>

        <Text style={styles.noticeText}>
          약속 시간 10분 전부터 같이 달리기를 시작할 수 있어요.
        </Text>
      </ScrollView>

      <View style={styles.footer}>
        <View style={styles.disabledStartBtn}>
          <Text style={styles.disabledStartText}>같이 달리기 시작</Text>
        </View>
        <TouchableOpacity
          style={styles.cancelBtn}
          onPress={handleCancelSchedule}
          disabled={submitting}
          activeOpacity={0.7}
        >
          <Text style={styles.cancelBtnText}>일정 취소</Text>
        </TouchableOpacity>
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#F4F5F7',
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingVertical: 12,
  },
  backBtn: {
    width: 32,
    height: 32,
    justifyContent: 'center',
  },
  headerTitle: {
    fontSize: 18,
    fontWeight: '700',
    color: '#17191C',
  },
  scrollContent: {
    paddingHorizontal: 20,
    paddingTop: 8,
    paddingBottom: 24,
  },
  heroCard: {
    backgroundColor: '#1E2023',
    borderRadius: 22,
    padding: 22,
  },
  heroTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 8,
  },
  heroSubtitle: {
    fontSize: 14,
    color: '#D1D5DB',
    fontWeight: '500',
  },
  dDayBadge: {
    backgroundColor: '#E6F500',
    paddingHorizontal: 11,
    paddingVertical: 4,
    borderRadius: 12,
  },
  dDayText: {
    fontSize: 12,
    fontWeight: '800',
    color: '#17191C',
  },
  heroTime: {
    fontSize: 28,
    fontWeight: '800',
    color: '#FFFFFF',
    letterSpacing: -0.5,
    marginBottom: 8,
  },
  heroLocation: {
    fontSize: 13.5,
    color: '#D1D5DB',
  },
  infoCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 20,
    padding: 20,
    marginTop: 14,
    borderWidth: 1,
    borderColor: '#ECEEF2',
  },
  cardSectionTitle: {
    fontSize: 15.5,
    fontWeight: '700',
    color: '#17191C',
    marginBottom: 16,
  },
  infoRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 14,
  },
  infoLabel: {
    fontSize: 14,
    color: '#6E737D',
  },
  infoValue: {
    fontSize: 14.5,
    fontWeight: '700',
    color: '#17191C',
  },
  friendsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 20,
  },
  friendItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  avatarCircle: {
    width: 38,
    height: 38,
    borderRadius: 19,
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarLime: {
    backgroundColor: '#E6F500',
  },
  avatarBlue: {
    backgroundColor: '#C7D7F5',
  },
  avatarText: {
    fontSize: 14,
    fontWeight: '800',
    color: '#17191C',
  },
  friendName: {
    fontSize: 14.5,
    fontWeight: '600',
    color: '#17191C',
  },
  noticeText: {
    fontSize: 12.5,
    color: '#9CA3AF',
    marginTop: 12,
    paddingHorizontal: 2,
  },
  footer: {
    paddingHorizontal: 20,
    paddingBottom: 18,
    paddingTop: 8,
  },
  disabledStartBtn: {
    backgroundColor: '#E5E7EB',
    borderRadius: 16,
    paddingVertical: 16,
    alignItems: 'center',
  },
  disabledStartText: {
    fontSize: 16,
    fontWeight: '700',
    color: '#9CA3AF',
  },
  cancelBtn: {
    alignItems: 'center',
    paddingVertical: 14,
    marginTop: 4,
  },
  cancelBtnText: {
    fontSize: 14.5,
    fontWeight: '600',
    color: '#6E737D',
  },
});