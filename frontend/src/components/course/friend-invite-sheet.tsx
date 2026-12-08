/**
 * 친구와 함께 달리기 초대 시트 (Figma: 저장한 코스 - 친구와 함께 · 시간 정하기 · 초대 보냄)
 * 들어오는 곳: 저장한 코스 상세 아래 [친구와 함께]
 *
 * 1단계 "같이 달릴 친구 초대": 내 친구 목록 + [초대]. 이 코스로 이미 초대해서 답을 기다리는 친구는 "초대함"(못 누름)
 *   친구가 없으면 "아직 친구가 없어요" + 친구 찾으러 가기(친구 탭)
 * 2단계 "OO님과 언제 달릴까요?": 날짜(달력, 지난 날은 못 고름) · 시간(오전/오후 · 시 · 분 휠) · 만나는 곳 · 목표 페이스
 *   오른쪽 아래 "목표 페이스" 칸을 누르면 시간과 자리를 바꿔요: 가운데 휠이 페이스(분 · 초) 휠이 되고,
 *   그 칸에는 "시간 오후 7:00"이 들어가요. 다시 누르면 원래대로. 휠과 칸은 서로 자리로 미끄러지듯 바뀌어요
 *   누를 수 있는 칸이라는 걸 알 수 있게 흰 배경 + 테두리 + ⇅ 아이콘이고, 화면이 열리면 아이콘이 한 번 반 바퀴 돌아요
 *   [OO님에게 초대 보내기] → 서버에 코스 번호와 같이 보내요 (lib/course-invite.ts)
 *   → 1단계로 돌아와서 그 친구는 "초대함", 아래에 "OO님에게 초대를 보냈어요"
 * Figma 친구 줄의 "이 코스 최고 27:40 · 최근 러닝 · 오늘"은 서버가 친구 기록을 주지 않아서 뺐어요.
 * 짧은 화면(아이폰 SE 등)에서는 시트가 화면보다 길어져서, 화면 높이를 넘으면 시트 안을 위아래로 굴려 볼 수 있어요.
 */
import { router } from 'expo-router';
import { useEffect, useState } from 'react';
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, Text, TextInput, useWindowDimensions, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { BottomSheet } from '@/components/common/bottom-sheet';
import Animated, { Easing, FadeInDown, FadeInUp, useAnimatedStyle, useSharedValue, withDelay, withTiming } from 'react-native-reanimated';

import { ChevronLeftIcon, ChevronRightIcon, SwapIcon } from '@/components/common/icons';
import { Toast } from '@/components/common/toast';
import { WheelPicker } from '@/components/common/wheel-picker';
import { avatarColor } from '@/constants/community';
import { Palette } from '@/constants/theme';
import { errorMessage } from '@/lib/api';
import { fetchInviteTargets, sendCourseInvite, type InviteFriend } from '@/lib/course-invite';

type Course = { id: number; name: string; distanceKm: string; startPlace: string };

const DAYS = ['일', '월', '화', '수', '목', '금', '토'];
const HOURS = Array.from({ length: 12 }, (_, i) => String(i + 1)); // 1 ~ 12
const MINUTES = ['00', '10', '20', '30', '40', '50'];
const PACE_MINUTES = Array.from({ length: 10 }, (_, i) => String(i + 3)); // 목표 페이스 3 ~ 12분
const PACE_SECONDS = Array.from({ length: 12 }, (_, i) => String(i * 5).padStart(2, '0')); // 00 ~ 55초 (5초씩)
const SWAP_MS = 260; // 시간 · 페이스 자리 바꾸는 움직임 시간
const SPIN_DELAY_MS = 500; // 시간 정하기 화면이 열리고 이만큼 뒤에 ⇅ 아이콘이 돌아요
const SPIN_MS = 600; // 아이콘이 반 바퀴 도는 시간
const MONTHS_AHEAD = 2; // 이번 달부터 두 달 뒤까지 고를 수 있어요

const startOfDay = (d: Date) => new Date(d.getFullYear(), d.getMonth(), d.getDate());
const sameDay = (a: Date, b: Date) => startOfDay(a).getTime() === startOfDay(b).getTime();
const paceLabel = (sec: number) => `${Math.floor(sec / 60)}'${String(sec % 60).padStart(2, '0')}"`;
const timeLabel = (pm: boolean, hour: number, minute: number) => `${pm ? '오후' : '오전'} ${hour}:${String(minute).padStart(2, '0')}`;

export function FriendInviteSheet({ visible, onClose, course }: { visible: boolean; onClose: () => void; course: Course }) {
  const [friends, setFriends] = useState<InviteFriend[] | null>(null); // null = 받는 중
  const [invited, setInvited] = useState<number[]>([]);
  const [error, setError] = useState('');
  const [target, setTarget] = useState<InviteFriend | null>(null); // 2단계에서 시간을 정하는 친구
  const [notice, setNotice] = useState('');
  const { height } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  // 시트 안 내용이 이보다 길면 굴려서 봐요 (위 · 아래 안전 영역과 손잡이 · 여백 자리를 빼요)
  const maxHeight = height - insets.top - insets.bottom - 80;

  // 시트를 열 때마다 새로 받아요 (친구 탭에서 친구가 늘었을 수 있어서)
  useEffect(() => {
    if (!visible) return;
    let cancelled = false;
    setTarget(null);
    setError('');
    fetchInviteTargets(course.id)
      .then((r) => {
        if (cancelled) return;
        setFriends(r.friends);
        setInvited(r.invited);
      })
      .catch((e) => !cancelled && setError(errorMessage(e)));
    return () => {
      cancelled = true;
    };
  }, [visible, course.id]);

  const sent = (friend: InviteFriend) => {
    setInvited((ids) => [...ids, friend.memberId]);
    setTarget(null);
    setNotice(`${friend.nickname}님에게 초대를 보냈어요`);
  };

  return (
    <BottomSheet visible={visible} onClose={onClose}>
      <View>
        <ScrollView style={{ maxHeight }} bounces={false} showsVerticalScrollIndicator={false} keyboardShouldPersistTaps="handled">
          {target ? (
            <TimeStep friend={target} course={course} onBack={() => setTarget(null)} onSent={() => sent(target)} onError={setNotice} />
          ) : (
            <>
              <Text style={styles.title}>같이 달릴 친구 초대</Text>
              <Text style={styles.sub}>
                {course.name} {course.distanceKm}km · 초대받은 친구에게 알림이 가요
              </Text>
              {error ? (
                <Text style={styles.empty}>친구 목록을 불러오지 못했어요. {error}</Text>
              ) : friends === null ? (
                <ActivityIndicator style={styles.loading} color={Palette.muted} />
              ) : friends.length === 0 ? (
                <View style={styles.emptyBox}>
                  <Text style={styles.empty}>아직 친구가 없어요. 친구를 추가하면 같이 달리자고 초대할 수 있어요.</Text>
                  <Pressable
                    style={styles.findButton}
                    onPress={() => {
                      onClose();
                      router.dismissTo('/friends');
                    }}
                    accessibilityRole="button">
                    <Text style={styles.findLabel}>친구 찾으러 가기</Text>
                  </Pressable>
                </View>
              ) : (
                <View style={styles.list}>
                  {friends.map((f) => {
                    const done = invited.includes(f.memberId);
                    return (
                      <View key={f.memberId} style={styles.row}>
                        <View style={[styles.avatar, { backgroundColor: avatarColor(f.nickname) }]}>
                          <Text style={styles.avatarText}>{f.nickname.slice(0, 1)}</Text>
                        </View>
                        <Text style={styles.name} numberOfLines={1}>
                          {f.nickname}
                        </Text>
                        <Pressable
                          style={[styles.inviteButton, done && styles.inviteDone]}
                          disabled={done}
                          onPress={() => setTarget(f)}
                          accessibilityRole="button"
                          accessibilityLabel={`${f.nickname} ${done ? '초대함' : '초대'}`}
                          accessibilityState={{ disabled: done }}>
                          <Text style={[styles.inviteLabel, done && styles.inviteDoneLabel]}>{done ? '초대함' : '초대'}</Text>
                        </Pressable>
                      </View>
                    );
                  })}
                </View>
              )}
            </>
          )}
        </ScrollView>
        <Toast message={notice} onHide={() => setNotice('')} bottom={0} />
      </View>
    </BottomSheet>
  );
}

/** 2단계: 날짜 · 시간 · 만나는 곳 · 목표 페이스 정하고 보내기 */
function TimeStep({
  friend,
  course,
  onBack,
  onSent,
  onError,
}: {
  friend: InviteFriend;
  course: Course;
  onBack: () => void;
  onSent: () => void;
  onError: (message: string) => void;
}) {
  const today = startOfDay(new Date());
  // 처음 고른 날: 오늘 저녁 7시가 이미 지났으면 내일
  const [day, setDay] = useState(() => (new Date().getHours() >= 19 ? new Date(today.getTime() + 86400000) : today));
  const [month, setMonth] = useState(() => new Date(day.getFullYear(), day.getMonth(), 1)); // 보고 있는 달
  const [pm, setPm] = useState(true);
  const [hour, setHour] = useState(7); // 1 ~ 12
  const [minute, setMinute] = useState(0);
  const [place, setPlace] = useState(course.startPlace);
  const [pace, setPace] = useState(370); // 6'10" (초)
  const [editing, setEditing] = useState<'time' | 'pace'>('time'); // 가운데 휠로 고르는 것
  const [sending, setSending] = useState(false);

  const firstMonth = new Date(today.getFullYear(), today.getMonth(), 1);
  const lastMonth = new Date(today.getFullYear(), today.getMonth() + MONTHS_AHEAD, 1);

  const send = async () => {
    const runAt = new Date(day);
    runAt.setHours((hour % 12) + (pm ? 12 : 0), minute, 0, 0);
    if (runAt.getTime() <= Date.now()) {
      onError('지난 시간으로는 초대할 수 없어요');
      return;
    }
    setSending(true);
    try {
      await sendCourseInvite({ inviteeId: friend.memberId, courseId: course.id, runAt, meetingPlace: place, targetPaceSec: pace });
      onSent();
    } catch (e) {
      onError(errorMessage(e));
    } finally {
      setSending(false);
    }
  };

  return (
    <View>
      <View style={styles.stepHeader}>
        <Pressable onPress={onBack} hitSlop={10} accessibilityRole="button" accessibilityLabel="친구 목록으로">
          <ChevronLeftIcon color={Palette.ink} />
        </Pressable>
        <View style={styles.stepTitles}>
          <Text style={styles.title}>{friend.nickname}님과 언제 달릴까요?</Text>
          <Text style={styles.sub}>
            {course.name} {course.distanceKm}km
          </Text>
        </View>
      </View>

      <Text style={styles.label}>날짜</Text>
      <Calendar month={month} setMonth={setMonth} first={firstMonth} last={lastMonth} today={today} day={day} setDay={setDay} />

      {/* 가운데: 지금 고르는 것의 휠. 바뀔 때 아래에서 올라오며 나타나요 (칸에 있던 것이 휠 자리로 올라온 느낌) */}
      <Animated.View key={editing} entering={FadeInDown.duration(SWAP_MS)}>
        <Text style={styles.label}>{editing === 'time' ? '시간' : '목표 페이스'}</Text>
        {editing === 'time' ? (
          <WheelPicker
            columns={[
              { items: ['오전', '오후'], selected: pm ? '오후' : '오전', onSelect: (v) => setPm(v === '오후') },
              { items: HOURS, selected: String(hour), onSelect: (v) => setHour(Number(v)) },
              { items: MINUTES, selected: String(minute).padStart(2, '0'), onSelect: (v) => setMinute(Number(v)) },
            ]}
          />
        ) : (
          <WheelPicker
            columns={[
              { items: PACE_MINUTES, selected: String(Math.floor(pace / 60)), unit: '분', onSelect: (v) => setPace((p) => Number(v) * 60 + (p % 60)) },
              { items: PACE_SECONDS, selected: String(pace % 60).padStart(2, '0'), unit: '초', onSelect: (v) => setPace((p) => Math.floor(p / 60) * 60 + Number(v)) },
            ]}
          />
        )}
      </Animated.View>

      <View style={styles.fields}>
        <View style={styles.field}>
          <Text style={styles.fieldLabel}>만나는 곳</Text>
          <TextInput
            style={styles.fieldInput}
            value={place}
            onChangeText={setPlace}
            placeholder="예: 출발하는 곳"
            placeholderTextColor={Palette.hint}
            maxLength={100}
            accessibilityLabel="만나는 곳"
          />
        </View>
        {/* 오른쪽 칸: 휠로 고르지 않는 쪽. 누르면 휠과 자리를 바꿔요. 바뀔 때 위에서 내려오며 나타나요 */}
        <Pressable
          style={({ pressed }) => [styles.field, styles.swapCard, pressed && styles.pressed]}
          onPress={() => setEditing((e) => (e === 'time' ? 'pace' : 'time'))}
          accessibilityRole="button"
          accessibilityLabel={editing === 'time' ? `목표 페이스 ${paceLabel(pace)} /km, 눌러서 바꾸기` : `시간 ${timeLabel(pm, hour, minute)}, 눌러서 바꾸기`}>
          <Animated.View key={editing} entering={FadeInUp.duration(SWAP_MS)} style={styles.swapTexts}>
            <Text style={styles.fieldLabel}>{editing === 'time' ? '목표 페이스' : '시간'}</Text>
            <Text style={styles.fieldValue}>{editing === 'time' ? `${paceLabel(pace)} /km` : timeLabel(pm, hour, minute)}</Text>
          </Animated.View>
          <SpinOnceIcon />
        </Pressable>
      </View>

      <Pressable style={[styles.sendButton, sending && styles.sending]} onPress={send} disabled={sending} accessibilityRole="button">
        <Text style={styles.sendLabel}>{friend.nickname}님에게 초대 보내기</Text>
      </Pressable>
    </View>
  );
}

/** ⇅ 아이콘. 처음 그려지고 잠깐 뒤에 한 번만 반 바퀴 돌아서 "눌러서 바꿀 수 있어요"를 알려요 (반 바퀴 돌면 같은 모양이에요) */
function SpinOnceIcon() {
  const turn = useSharedValue(0); // 돈 각도 (도)
  useEffect(() => {
    turn.set(withDelay(SPIN_DELAY_MS, withTiming(180, { duration: SPIN_MS, easing: Easing.inOut(Easing.cubic) })));
  }, [turn]);
  const spin = useAnimatedStyle(() => ({ transform: [{ rotate: `${turn.get()}deg` }] }));
  return (
    <Animated.View style={spin}>
      <SwapIcon color={Palette.muted} size={18} />
    </Animated.View>
  );
}

/** 한 달 달력 (일요일부터). 지난 날은 흐리게 못 누르고, 오늘은 테두리, 고른 날은 검정 동그라미 */
function Calendar({
  month,
  setMonth,
  first,
  last,
  today,
  day,
  setDay,
}: {
  month: Date;
  setMonth: (d: Date) => void;
  first: Date;
  last: Date;
  today: Date;
  day: Date;
  setDay: (d: Date) => void;
}) {
  const y = month.getFullYear();
  const m = month.getMonth();
  const blanks = new Date(y, m, 1).getDay(); // 1일 앞의 빈칸 수 (일요일 = 0)
  const count = new Date(y, m + 1, 0).getDate();
  const cells: (Date | null)[] = [...Array(blanks).fill(null), ...Array.from({ length: count }, (_, i) => new Date(y, m, i + 1))];
  // 일주일(7칸)씩 한 줄로 묶어요. 칸 너비를 퍼센트로 나누면 아이폰에서 픽셀 반올림 때문에
  // 7칸 합이 줄보다 조금 넓어져 토요일이 다음 줄로 밀려요. 줄 안에서 flex: 1로 나누면 항상 7칸이 들어가요
  while (cells.length % 7 !== 0) cells.push(null);
  const weeks = Array.from({ length: cells.length / 7 }, (_, i) => cells.slice(i * 7, i * 7 + 7));
  const canPrev = month > first;
  const canNext = month < last;
  return (
    <View>
      <View style={styles.monthNav}>
        <Pressable onPress={() => canPrev && setMonth(new Date(y, m - 1, 1))} hitSlop={10} accessibilityRole="button" accessibilityLabel="이전 달" accessibilityState={{ disabled: !canPrev }}>
          <ChevronLeftIcon color={canPrev ? Palette.ink : Palette.border} size={18} />
        </Pressable>
        <Text style={styles.monthLabel}>
          {y}년 {m + 1}월
        </Text>
        <Pressable onPress={() => canNext && setMonth(new Date(y, m + 1, 1))} hitSlop={10} accessibilityRole="button" accessibilityLabel="다음 달" accessibilityState={{ disabled: !canNext }}>
          <ChevronRightIcon color={canNext ? Palette.ink : Palette.border} size={18} />
        </Pressable>
      </View>
      <View style={styles.week}>
        {DAYS.map((d, i) => (
          <Text key={d} style={[styles.cell, styles.weekday, i === 0 && styles.sunday]}>
            {d}
          </Text>
        ))}
      </View>
      {weeks.map((week, w) => (
        <View key={w} style={styles.week}>
          {week.map((d, i) =>
            d === null ? (
              <View key={`b${i}`} style={styles.cell} />
            ) : (
              <Pressable
                key={d.getDate()}
                style={styles.cell}
                disabled={d < today}
                onPress={() => setDay(d)}
                accessibilityRole="button"
                accessibilityLabel={`${m + 1}월 ${d.getDate()}일`}
                accessibilityState={{ selected: sameDay(d, day), disabled: d < today }}>
                <View style={[styles.dayCircle, sameDay(d, today) && styles.todayCircle, sameDay(d, day) && styles.pickedCircle]}>
                  <Text
                    style={[
                      styles.dayText,
                      d.getDay() === 0 && styles.sunday,
                      d < today && styles.pastDay,
                      sameDay(d, day) && styles.pickedText,
                    ]}>
                    {d.getDate()}
                  </Text>
                </View>
              </Pressable>
            ),
          )}
        </View>
      ))}
    </View>
  );
}

// Figma 크기 · 색 그대로
const styles = StyleSheet.create({
  title: {
    fontSize: 20,
    fontWeight: '800',
    color: Palette.ink,
  },
  sub: {
    marginTop: 4,
    fontSize: 13,
    color: Palette.muted,
  },
  loading: {
    marginVertical: 40,
  },
  emptyBox: {
    gap: 14,
    paddingVertical: 24,
  },
  empty: {
    marginTop: 16,
    fontSize: 14,
    lineHeight: 20,
    color: Palette.muted,
  },
  findButton: {
    alignSelf: 'flex-start',
    paddingVertical: 10,
    paddingHorizontal: 18,
    borderRadius: 999,
    backgroundColor: Palette.ink,
  },
  findLabel: {
    fontSize: 14,
    fontWeight: '700',
    color: '#FFFFFF',
  },
  list: {
    gap: 4,
    marginTop: 16,
    paddingBottom: 64, // 아래 안내(초대를 보냈어요) 자리
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
    paddingVertical: 10,
  },
  avatar: {
    width: 40,
    height: 40,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 20,
  },
  avatarText: {
    fontSize: 16,
    fontWeight: '800',
    color: Palette.ink,
  },
  name: {
    flex: 1,
    fontSize: 16,
    fontWeight: '700',
    color: Palette.ink,
  },
  inviteButton: {
    paddingVertical: 8,
    paddingHorizontal: 18,
    borderRadius: 999,
    backgroundColor: Palette.ink,
  },
  inviteDone: {
    backgroundColor: Palette.background,
  },
  inviteLabel: {
    fontSize: 14,
    fontWeight: '700',
    color: '#FFFFFF',
  },
  inviteDoneLabel: {
    color: Palette.hint,
  },
  stepHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  stepTitles: {
    flex: 1,
  },
  label: {
    marginTop: 14,
    marginBottom: 6,
    fontSize: 14,
    fontWeight: '700',
    color: Palette.ink,
  },
  monthNav: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 20,
    marginBottom: 6,
  },
  monthLabel: {
    fontSize: 16,
    fontWeight: '800',
    color: Palette.ink,
  },
  week: {
    flexDirection: 'row',
  },
  cell: {
    flex: 1,
    height: 36,
    alignItems: 'center',
    justifyContent: 'center',
    textAlign: 'center',
    lineHeight: 36,
  },
  weekday: {
    fontSize: 13,
    color: Palette.muted,
  },
  sunday: {
    color: Palette.alert,
  },
  dayCircle: {
    width: 32,
    height: 32,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 16,
  },
  todayCircle: {
    borderWidth: 1.5,
    borderColor: Palette.ink,
  },
  pickedCircle: {
    backgroundColor: Palette.ink,
  },
  dayText: {
    fontSize: 15,
    fontWeight: '600',
    color: Palette.ink,
  },
  pastDay: {
    color: Palette.border,
  },
  pickedText: {
    color: '#FFFFFF',
  },
  fields: {
    flexDirection: 'row',
    gap: 10,
    marginTop: 14,
  },
  field: {
    flex: 1,
    gap: 2,
    paddingVertical: 10,
    paddingHorizontal: 14,
    borderRadius: 14,
    backgroundColor: Palette.background,
  },
  swapCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    borderWidth: 1,
    borderColor: Palette.border,
    backgroundColor: '#FFFFFF',
  },
  swapTexts: {
    flex: 1,
    gap: 2,
  },
  pressed: {
    opacity: 0.7,
  },
  fieldLabel: {
    fontSize: 12,
    color: Palette.muted,
  },
  fieldInput: {
    padding: 0,
    fontSize: 15,
    fontWeight: '700',
    color: Palette.ink,
  },
  fieldValue: {
    fontSize: 15,
    fontWeight: '700',
    color: Palette.ink,
  },
  sendButton: {
    alignItems: 'center',
    marginTop: 16,
    paddingVertical: 16,
    borderRadius: 16,
    backgroundColor: Palette.ink,
  },
  sending: {
    opacity: 0.6,
  },
  sendLabel: {
    fontSize: 16,
    fontWeight: '800',
    color: '#FFFFFF',
  },
});
