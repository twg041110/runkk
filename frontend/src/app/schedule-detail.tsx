import React, { useState } from 'react';
import {
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
// SafeAreaView는 react-native 것이 아니라 이쪽 것을 써요. react-native 것은 안드로이드에서 아무 일도 안 해서 화면 위아래가 잘려요
import { SafeAreaView } from 'react-native-safe-area-context';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { ConfirmDialog } from '../components/common/confirm-dialog';
import { Toast } from '../components/common/toast';
import { errorMessage } from '../lib/api';
import { acceptRunInvite, cancelRunInvite, rejectRunInvite } from '../lib/friends';
import { setAttendance } from '../lib/crews';

type FriendMember = {
  initial: string;
  name: string;
  isMe?: boolean;
};

export default function ScheduleDetailScreen() {
  const router = useRouter();
  const [submitting, setSubmitting] = useState(false);
  const [confirming, setConfirming] = useState(false); // "일정을 취소할까요?" 팝업이 떠 있는지
  const [notice, setNotice] = useState(''); // 실패했을 때 아래에 잠깐 뜨는 안내

  const params = useLocalSearchParams<{
    kind?: string;
    rawId?: string;
    title?: string;
    dDay?: string;
    dayTimeHeading?: string;
    subLocationSummary?: string;
    meetingPlace?: string;
    course?: string;
    courseId?: string;
    targetPace?: string;
    inviter?: string;
    status?: string;
    friendsJson?: string;
  }>();

  const title = params.title ?? '러닝 일정';
  const dDay = params.dDay ?? 'D-DAY';
  const dayTimeHeading = params.dayTimeHeading ?? '';
  const subLocationSummary = params.subLocationSummary ?? '';
  const meetingPlace = params.meetingPlace ?? '장소 미정';
  const course = params.course ?? '정하지 않았어요';
  const courseId = params.courseId ? Number(params.courseId) : null; // 코스를 골라 보낸 약속이면 그 코스 번호
  const targetPace = params.targetPace ?? '자유 페이스';
  const inviter = params.inviter ?? '';

  let friends: FriendMember[] = [{ initial: '나', name: '나', isMe: true }];
  if (params.friendsJson) {
    try {
      friends = JSON.parse(params.friendsJson);
    } catch {}
  }

  // 친구가 보낸 약속인지. 서버는 약속을 "보낸 사람"만 취소할 수 있어서, 받은 약속에는 취소 대신 수락 · 거절을 보여 줘요
  const received = params.kind !== 'crew' && inviter !== '' && inviter !== '나';
  const waiting = received && params.status === 'pending'; // 아직 답하지 않은 받은 약속

  // 받은 약속에 답하기. 실패하면 서버가 알려 준 이유를 보여 주고 화면에 남아요
  const answer = async (accept: boolean) => {
    const idNum = Number(params.rawId);
    if (!idNum || submitting) return;
    try {
      setSubmitting(true);
      await (accept ? acceptRunInvite(idNum) : rejectRunInvite(idNum));
      router.back();
    } catch (e) {
      setNotice(errorMessage(e));
    } finally {
      setSubmitting(false);
    }
  };

  // "일정 취소"를 누르면 먼저 팝업으로 한 번 더 물어봐요
  const handleCancelSchedule = () => setConfirming(true);

  // 팝업에서 "일정 취소"를 눌렀을 때
  const cancelSchedule = async () => {
    setConfirming(false);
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
      router.back();
    } catch (e) {
      // 실패를 숨기지 않아요. 취소가 안 됐는데 된 것처럼 보이면 약속이 그대로 남아요
      setNotice(errorMessage(e));
    } finally {
      setSubmitting(false);
    }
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
          {/* 코스를 골라 보낸 약속이면 코스 이름을 눌러 코스 상세(지도 · 거리 · 이 코스로 달리기)를 볼 수 있어요 */}
          <TouchableOpacity
            style={styles.infoRow}
            disabled={courseId === null}
            activeOpacity={0.7}
            onPress={() => courseId !== null && router.push({ pathname: '/saved-courses/[id]', params: { id: String(courseId) } })}>
            <Text style={styles.infoLabel}>코스</Text>
            <Text style={[styles.infoValue, courseId !== null && styles.infoLink]}>{course}</Text>
          </TouchableOpacity>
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
        {waiting ? (
          // 받은 약속(아직 답 안 함): 거절 / 수락
          <View style={styles.answerRow}>
            <TouchableOpacity style={[styles.answerBtn, styles.rejectBtn]} onPress={() => answer(false)} disabled={submitting} activeOpacity={0.7}>
              <Text style={styles.rejectText}>거절</Text>
            </TouchableOpacity>
            <TouchableOpacity style={[styles.answerBtn, styles.acceptBtn]} onPress={() => answer(true)} disabled={submitting} activeOpacity={0.7}>
              <Text style={styles.acceptText}>수락</Text>
            </TouchableOpacity>
          </View>
        ) : received ? (
          // 받은 약속(이미 수락함): 취소는 보낸 사람만 할 수 있어요
          <Text style={styles.cancelHint}>약속 취소는 약속을 보낸 친구만 할 수 있어요.</Text>
        ) : (
          <TouchableOpacity
            style={styles.cancelBtn}
            onPress={handleCancelSchedule}
            disabled={submitting}
            activeOpacity={0.7}
          >
            <Text style={styles.cancelBtnText}>일정 취소</Text>
          </TouchableOpacity>
        )}
      </View>
      <ConfirmDialog
        visible={confirming}
        title="일정 취소"
        message="이 러닝 일정을 취소할까요?"
        confirmLabel="일정 취소"
        cancelLabel="닫기"
        danger
        onConfirm={cancelSchedule}
        onCancel={() => setConfirming(false)}
      />
      {notice !== '' && <Toast message={notice} onHide={() => setNotice('')} bottom={120} />}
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
  infoLink: {
    textDecorationLine: 'underline',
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
  answerRow: {
    flexDirection: 'row',
    gap: 10,
    marginTop: 10,
  },
  answerBtn: {
    flex: 1,
    alignItems: 'center',
    paddingVertical: 15,
    borderRadius: 16,
  },
  rejectBtn: {
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#DFE1E7',
  },
  acceptBtn: {
    backgroundColor: '#17191C',
  },
  rejectText: {
    fontSize: 15,
    fontWeight: '700',
    color: '#17191C',
  },
  acceptText: {
    fontSize: 15,
    fontWeight: '700',
    color: '#FFFFFF',
  },
  cancelHint: {
    marginTop: 4,
    paddingVertical: 14,
    textAlign: 'center',
    fontSize: 13.5,
    color: '#6E737D',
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