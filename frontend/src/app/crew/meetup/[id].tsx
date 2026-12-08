/**
 * 크루 모임 상세 — 크루 탭 "다가오는 모임"의 모임 줄을 누르면 열려요 (주소: /crew/meetup/모임번호)
 *
 * - 검은 칸: 며칠 남았는지(D-3), 모임 이름, 날짜 · 시간
 * - 모이는 곳, 참석한다고 한 사람 수, 내 참석 여부
 * - 아래 버튼으로 참석 / 불참을 정해요 (크루 탭의 버튼과 같은 서버 요청)
 *
 * - 참석 · 불참을 표시한 사람들 이름 (줄을 누르면 그 사람 프로필)
 *
 * 크루장에게는 맨 아래에 "모임 고치기" · "모임 지우기"가 보여요. 지우면 크루 탭으로 돌아가 안내가 떠요.
 */
import { router, useLocalSearchParams, type Href } from 'expo-router';
import { useEffect, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { ConfirmDialog } from '@/components/common/confirm-dialog';
import { ScreenHeader } from '@/components/common/screen-header';
import { Toast } from '@/components/common/toast';
import { DetailState, InfoRow } from '@/components/crew/detail-parts';
import { MeetupEditSheet } from '@/components/crew/edit-sheets';
import { Palette } from '@/constants/theme';
import { useServerData } from '@/hooks/use-server-data';
import { errorMessage } from '@/lib/api';
import { dDayLabel, fetchAttendees, setCrewNotice, type Attendee } from '@/lib/crew-detail';
import { editMeetup, fetchCrewScreen, removeMeetup, setAttendance } from '@/lib/crews';
import { formatClock, formatDate } from '@/utils/when';

export default function MeetupDetailScreen() {
  const insets = useSafeAreaInsets();
  const { id } = useLocalSearchParams<{ id: string }>();
  const { data, loading, error, reload } = useServerData(fetchCrewScreen);
  const [toast, setToast] = useState('');
  const [busy, setBusy] = useState(false); // 참석 여부를 보내는 중 (두 번 눌리지 않게)
  const [confirm, setConfirm] = useState(false); // "모임을 지울까요?" 팝업
  const [editing, setEditing] = useState(false); // 모임 고치기 시트

  const meetup = data?.state === 'joined' ? data.meetups.find((m) => String(m.meetupId) === id) : undefined;

  // 참석 / 불참을 표시한 사람들. 내가 참석을 바꾸면(attendTick) 다시 받아요. null이면 아직 못 받은 것
  const [attendees, setAttendees] = useState<Attendee[] | null>(null);
  const [attendTick, setAttendTick] = useState(0);
  useEffect(() => {
    let alive = true; // 화면을 떠난 뒤에 도착한 결과는 버려요
    fetchAttendees(Number(id))
      .then((list) => alive && setAttendees(list))
      .catch(() => alive && setAttendees([]));
    return () => {
      alive = false;
    };
  }, [id, attendTick]);

  if (!meetup || data?.state !== 'joined') {
    return (
      <View style={styles.screen}>
        <ScreenHeader title="모임 상세" />
        <DetailState loading={loading} error={error} missing={'모임을 찾을 수 없어요.\n이미 지난 모임일 수 있어요.'} />
      </View>
    );
  }

  const attend = async (next: boolean) => {
    if (busy || meetup.attending === next) return;
    setBusy(true);
    try {
      await setAttendance(meetup.meetupId, next);
      await reload();
      setAttendTick((n) => n + 1);
      setToast(next ? '참석으로 표시했어요' : '불참으로 표시했어요');
    } catch (e) {
      setToast(errorMessage(e));
    } finally {
      setBusy(false);
    }
  };

  // 모임 지우기 (크루장만): 성공하면 크루 탭으로 돌아가서 안내를 띄워요
  const remove = async () => {
    setConfirm(false);
    try {
      await removeMeetup(meetup.meetupId);
      setCrewNotice('모임을 지웠어요');
      router.back();
    } catch (e) {
      setToast(errorMessage(e));
    }
  };

  // 모임 고치기 (크루장만): 성공하면 true (시트를 닫아요)
  const save = async (values: { title: string; meetAt: number; place: string }) => {
    try {
      await editMeetup(meetup.meetupId, values);
      await reload();
      setToast('모임을 고쳤어요');
      return true;
    } catch (e) {
      setToast(errorMessage(e));
      return false;
    }
  };

  const going = attendees?.filter((a) => a.status === 'ATTENDING') ?? [];
  const notGoing = attendees?.filter((a) => a.status === 'ABSENT') ?? [];

  const mine = meetup.attending === null ? '아직 정하지 않았어요' : meetup.attending ? '참석해요' : '불참이에요';

  return (
    <View style={styles.screen}>
      <ScreenHeader title="모임 상세" />
      <ScrollView contentContainerStyle={styles.content}>
        <View style={styles.banner}>
          <Text style={styles.dDay}>{dDayLabel(meetup.meetAt)}</Text>
          <Text style={styles.title}>{meetup.title}</Text>
          <Text style={styles.when}>
            {formatDate(meetup.meetAt)} {formatClock(meetup.meetAt)}
          </Text>
        </View>

        <View style={styles.card}>
          <InfoRow label="크루" value={data.crew.crew.name} />
          <InfoRow label="모이는 곳" value={meetup.place || '장소 미정'} />
          <InfoRow label="참석" value={`${meetup.attendingCount}명`} />
          <InfoRow label="나는" value={mine} />
        </View>

        {/* 누가 오는지. 아직 아무도 표시하지 않았으면 칸을 숨겨요 */}
        {going.length > 0 ? <People title={`참석 ${going.length}명`} list={going} /> : null}
        {notGoing.length > 0 ? <People title={`불참 ${notGoing.length}명`} list={notGoing} /> : null}

        {data.crew.iAmLeader ? (
          <View style={styles.leaderRow}>
            <Pressable style={styles.delete} onPress={() => setEditing(true)} accessibilityRole="button">
              <Text style={styles.editText}>모임 고치기</Text>
            </Pressable>
            <Pressable style={styles.delete} onPress={() => setConfirm(true)} accessibilityRole="button">
              <Text style={styles.deleteText}>모임 지우기</Text>
            </Pressable>
          </View>
        ) : null}
      </ScrollView>

      {/* 아래에 붙어 있는 참석 / 불참 버튼. 고른 쪽이 검게 칠해져요 */}
      <View style={[styles.footer, { paddingBottom: 12 + insets.bottom }]}>
        <Choice label="불참" active={meetup.attending === false} onPress={() => attend(false)} />
        <Choice label="참석" active={meetup.attending === true} onPress={() => attend(true)} />
      </View>

      <ConfirmDialog
        visible={confirm}
        title="모임을 지울까요?"
        message="참석 표시도 함께 지워지고 되돌릴 수 없어요."
        confirmLabel="지우기"
        danger
        onConfirm={remove}
        onCancel={() => setConfirm(false)}
      />
      <MeetupEditSheet visible={editing} meetup={meetup} onClose={() => setEditing(false)} onSave={save} />
      <Toast message={toast} onHide={() => setToast('')} bottom={88 + insets.bottom} />
    </View>
  );
}

/** "참석 3명" 제목 + 이름 줄들. 줄을 누르면 그 사람 프로필 */
function People({ title, list }: { title: string; list: Attendee[] }) {
  return (
    <>
      <Text style={styles.section}>{title}</Text>
      <View style={styles.card}>
        {list.map((a) => (
          <Pressable
            key={a.member.memberId}
            style={styles.person}
            onPress={() => router.push(`/member/${a.member.memberId}` as Href)}
            accessibilityRole="button"
            accessibilityLabel={`${a.member.nickname} 프로필 보기`}>
            <View style={styles.avatar}>
              <Text style={styles.avatarText}>{a.member.nickname.slice(0, 1)}</Text>
            </View>
            <Text style={styles.personName}>{a.member.nickname}</Text>
          </Pressable>
        ))}
      </View>
    </>
  );
}

function Choice({ label, active, onPress }: { label: string; active: boolean; onPress: () => void }) {
  return (
    <Pressable
      style={[styles.choice, active && styles.choiceActive]}
      onPress={onPress}
      accessibilityRole="radio"
      accessibilityState={{ selected: active }}>
      <Text style={[styles.choiceText, active && styles.choiceTextActive]}>{label}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: Palette.background,
  },
  content: {
    gap: 12,
    paddingHorizontal: 20,
    paddingTop: 8,
    paddingBottom: 24,
  },
  banner: {
    gap: 8,
    padding: 20,
    borderRadius: 16,
    backgroundColor: Palette.ink,
  },
  dDay: {
    fontSize: 14,
    fontWeight: '800',
    color: Palette.accent,
  },
  title: {
    fontSize: 22,
    fontWeight: '800',
    color: Palette.surface,
  },
  when: {
    fontSize: 15,
    color: '#C9CBD1',
  },
  card: {
    paddingVertical: 4,
    paddingHorizontal: 18,
    borderRadius: 16,
    backgroundColor: Palette.surface,
  },
  section: {
    marginTop: 8,
    fontSize: 16,
    fontWeight: '800',
    color: Palette.ink,
  },
  person: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingVertical: 10,
  },
  avatar: {
    width: 36,
    height: 36,
    borderRadius: 18,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#FCE3C3',
  },
  avatarText: {
    fontSize: 14,
    fontWeight: '700',
    color: Palette.ink,
  },
  personName: {
    flex: 1,
    fontSize: 15,
    fontWeight: '600',
    color: Palette.ink,
  },
  leaderRow: {
    flexDirection: 'row',
    justifyContent: 'center',
    gap: 28,
  },
  editText: {
    fontSize: 15,
    fontWeight: '700',
    color: Palette.ink,
  },
  delete: {
    alignItems: 'center',
    paddingVertical: 16,
  },
  deleteText: {
    fontSize: 15,
    fontWeight: '700',
    color: Palette.alert,
  },
  footer: {
    flexDirection: 'row',
    gap: 10,
    paddingTop: 12,
    paddingHorizontal: 20,
    borderTopWidth: 1,
    borderTopColor: Palette.border,
    backgroundColor: Palette.background,
  },
  choice: {
    flex: 1,
    alignItems: 'center',
    paddingVertical: 16,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: Palette.border,
    backgroundColor: Palette.surface,
  },
  choiceActive: {
    borderColor: Palette.ink,
    backgroundColor: Palette.ink,
  },
  choiceText: {
    fontSize: 16,
    fontWeight: '700',
    color: Palette.ink,
  },
  choiceTextActive: {
    color: Palette.surface,
  },
});
