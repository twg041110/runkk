/**
 * 크루 모임 상세 — 크루 탭 "다가오는 모임"의 모임 줄을 누르면 열려요 (주소: /crew/meetup/모임번호)
 *
 * - 검은 칸: 며칠 남았는지(D-3), 모임 이름, 날짜 · 시간
 * - 모이는 곳, 참석한다고 한 사람 수, 내 참석 여부
 * - 아래 버튼으로 참석 / 불참을 정해요 (크루 탭의 버튼과 같은 서버 요청)
 *
 * 크루장에게는 맨 아래에 "모임 지우기"가 보여요. 지우면 크루 탭으로 돌아가 안내가 떠요.
 * 누가 참석하는지 이름 목록은 서버가 주지 않아서 사람 수만 보여 줘요.
 */
import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { ConfirmDialog } from '@/components/common/confirm-dialog';
import { ScreenHeader } from '@/components/common/screen-header';
import { Toast } from '@/components/common/toast';
import { DetailState, InfoRow } from '@/components/crew/detail-parts';
import { Palette } from '@/constants/theme';
import { useServerData } from '@/hooks/use-server-data';
import { errorMessage } from '@/lib/api';
import { dDayLabel, setCrewNotice } from '@/lib/crew-detail';
import { fetchCrewScreen, removeMeetup, setAttendance } from '@/lib/crews';
import { formatClock, formatDate } from '@/utils/when';

export default function MeetupDetailScreen() {
  const insets = useSafeAreaInsets();
  const { id } = useLocalSearchParams<{ id: string }>();
  const { data, loading, error, reload } = useServerData(fetchCrewScreen);
  const [toast, setToast] = useState('');
  const [busy, setBusy] = useState(false); // 참석 여부를 보내는 중 (두 번 눌리지 않게)
  const [confirm, setConfirm] = useState(false); // "모임을 지울까요?" 팝업

  const meetup = data?.state === 'joined' ? data.meetups.find((m) => String(m.meetupId) === id) : undefined;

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

        {data.crew.iAmLeader ? (
          <Pressable style={styles.delete} onPress={() => setConfirm(true)} accessibilityRole="button">
            <Text style={styles.deleteText}>모임 지우기</Text>
          </Pressable>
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
      <Toast message={toast} onHide={() => setToast('')} bottom={88 + insets.bottom} />
    </View>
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
