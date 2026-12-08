import React, { useCallback, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Animated,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
// SafeAreaView는 react-native 것이 아니라 이쪽 것을 써요. react-native 것은 안드로이드에서 아무 일도 안 해서 화면 위아래가 잘려요
import { SafeAreaView } from 'react-native-safe-area-context';
import { useFocusEffect, useRouter } from 'expo-router';
import { fetchFriendsScreen, RunInvite } from '../lib/friends';
import { fetchCrewScreen, Meetup, setAttendance } from '../lib/crews';

type ScheduleItem = {
  id: string;
  rawId: number;
  kind: 'friend' | 'crew';
  year: number;
  month: number;
  day: number;
  runAt: number;
  dateLabel: string;
  timeLabel: string;
  title: string;
  badgeType: 'crew' | 'friend' | 'pending';
  joined?: boolean;
  dDay: string;
  dayTimeHeading: string;
  subLocationSummary: string;
  meetingPlace: string;
  course: string;
  courseId?: number | null; // 코스를 골라 보낸 약속이면 그 코스 번호
  targetPace: string;
  inviter: string;
  friends: { initial: string; name: string; isMe?: boolean }[];
};

const WEEKDAYS = ['일', '월', '화', '수', '목', '금', '토'];

function calcDDay(targetMs: number): string {
  const now = new Date();
  const todayStart = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
  const targetDate = new Date(targetMs);
  const targetStart = new Date(
    targetDate.getFullYear(),
    targetDate.getMonth(),
    targetDate.getDate()
  ).getTime();
  const diffDays = Math.round((targetStart - todayStart) / (1000 * 60 * 60 * 24));
  if (diffDays === 0) return 'D-DAY';
  if (diffDays > 0) return `D-${diffDays}`;
  return `D+${Math.abs(diffDays)}`;
}

function formatPace(sec: number | null): string {
  if (!sec || sec <= 0) return '자유 페이스';
  const m = Math.floor(sec / 60);
  const s = sec % 60;
  return `${m}'${String(s).padStart(2, '0')}"/km`;
}

function formatDateParts(ms: number) {
  const d = new Date(ms);
  const year = d.getFullYear();
  const month = d.getMonth() + 1;
  const day = d.getDate();
  const weekday = WEEKDAYS[d.getDay()];
  const hours = d.getHours();
  const minutes = String(d.getMinutes()).padStart(2, '0');
  const ampm = hours < 12 ? '오전' : '오후';
  const hour12 = hours % 12 === 0 ? 12 : hours % 12;
  const hour24 = String(hours).padStart(2, '0');

  return {
    year,
    month,
    day,
    dateLabel: `${month}.${String(day).padStart(2, '0')} (${weekday})`,
    shortTime: `${ampm} ${hour12}:${minutes}`,
    dayTimeHeading: `${weekday}요일 ${hour24}:${minutes}`,
    monthDayText: `${month}월 ${day}일`,
  };
}

function mapRunInviteToSchedule(inv: RunInvite): ScheduleItem {
  const p = formatDateParts(inv.runAt);
  const partnerName = inv.other?.nickname ?? '친구';
  const place = inv.meetingPlace || '장소 미정';
  const paceText = formatPace(inv.targetPaceSec);

  return {
    id: `friend-${inv.inviteId}`,
    rawId: inv.inviteId,
    kind: 'friend',
    year: p.year,
    month: p.month,
    day: p.day,
    runAt: inv.runAt,
    dateLabel: p.dateLabel,
    timeLabel: p.shortTime,
    title: `${partnerName}님과 같이 달리기`,
    badgeType: inv.status === 'ACCEPTED' ? 'friend' : 'pending',
    dDay: calcDDay(inv.runAt),
    dayTimeHeading: p.dayTimeHeading,
    subLocationSummary: `${p.monthDayText} · ${place} · ${paceText}`,
    meetingPlace: place,
    course: inv.courseName ?? '정하지 않았어요',
    courseId: inv.courseId,
    targetPace: paceText,
    inviter: inv.mine ? '나' : partnerName,
    friends: [
      { initial: '나', name: '나', isMe: true },
      { initial: partnerName.slice(0, 1), name: partnerName },
    ],
  };
}

function mapMeetupToSchedule(m: Meetup, crewName: string): ScheduleItem {
  const p = formatDateParts(m.meetAt);
  const place = m.place || '장소 미정';

  return {
    id: `crew-${m.meetupId}`,
    rawId: m.meetupId,
    kind: 'crew',
    year: p.year,
    month: p.month,
    day: p.day,
    runAt: m.meetAt,
    dateLabel: p.dateLabel,
    timeLabel: `${p.shortTime} · 크루`,
    title: m.title || `${crewName} 정기런`,
    badgeType: 'crew',
    joined: m.attending === true,
    dDay: calcDDay(m.meetAt),
    dayTimeHeading: p.dayTimeHeading,
    subLocationSummary: `${p.monthDayText} · ${place} · 참석 ${m.attendingCount}명`,
    meetingPlace: place,
    course: place,
    targetPace: '크루 페이스',
    inviter: crewName,
    friends: [
      { initial: '나', name: '나', isMe: true },
      { initial: '크', name: `크루원 ${m.attendingCount}명` },
    ],
  };
}

export default function ScheduleScreen() {
  const router = useRouter();
  const today = new Date();
  const [year, setYear] = useState(today.getFullYear());
  const [month, setMonth] = useState(today.getMonth() + 1);
  const [selectedDay, setSelectedDay] = useState<number>(today.getDate());
  const [schedules, setSchedules] = useState<ScheduleItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [toastMessage, setToastMessage] = useState<string | null>(null);
  const toastOpacity = useRef(new Animated.Value(0)).current;
  const toastTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const loadSchedules = useCallback(async () => {
    try {
      setLoading(true);
      const [friendRes, crewRes] = await Promise.allSettled([
        fetchFriendsScreen(),
        fetchCrewScreen(),
      ]);

      const merged: ScheduleItem[] = [];

      if (friendRes.status === 'fulfilled' && friendRes.value?.invites) {
        friendRes.value.invites.forEach((inv) => {
          merged.push(mapRunInviteToSchedule(inv));
        });
      }

      if (crewRes.status === 'fulfilled' && crewRes.value?.state === 'joined') {
      const crewName = (crewRes.value.crew as any).name ?? (crewRes.value.crew as any).crewName ?? '크루';        crewRes.value.meetups.forEach((m) => {
          merged.push(mapMeetupToSchedule(m, crewName));
        });
      }

      merged.sort((a, b) => a.runAt - b.runAt);
      setSchedules(merged);
    } catch {
      setSchedules([]);
    } finally {
      setLoading(false);
    }
  }, []);

  useFocusEffect(
    useCallback(() => {
      loadSchedules();
    }, [loadSchedules])
  );

  const showToast = (msg: string) => {
    if (toastTimer.current) clearTimeout(toastTimer.current);
    setToastMessage(msg);
    Animated.timing(toastOpacity, {
      toValue: 1,
      duration: 180,
      useNativeDriver: true,
    }).start();

    toastTimer.current = setTimeout(() => {
      Animated.timing(toastOpacity, {
        toValue: 0,
        duration: 220,
        useNativeDriver: true,
      }).start(() => setToastMessage(null));
    }, 2400);
  };

  const firstDayOfWeek = new Date(year, month - 1, 1).getDay();
  const daysInMonth = new Date(year, month, 0).getDate();

  const calendarCells: (number | null)[] = [
    ...Array(firstDayOfWeek).fill(null),
    ...Array.from({ length: daysInMonth }, (_, i) => i + 1),
  ];
  while (calendarCells.length % 7 !== 0) {
    calendarCells.push(null);
  }

  const weeks: (number | null)[][] = [];
  for (let i = 0; i < calendarCells.length; i += 7) {
    weeks.push(calendarCells.slice(i, i + 7));
  }

  const handlePrevMonth = () => {
    if (month === 1) {
      setYear((y) => y - 1);
      setMonth(12);
    } else {
      setMonth((m) => m - 1);
    }
  };

  const handleNextMonth = () => {
    if (month === 12) {
      setYear((y) => y + 1);
      setMonth(1);
    } else {
      setMonth((m) => m + 1);
    }
  };

  const toggleJoin = async (item: ScheduleItem) => {
    const nextJoined = !item.joined;
    setSchedules((prev) =>
      prev.map((s) => (s.id === item.id ? { ...s, joined: nextJoined } : s))
    );
    showToast(
      nextJoined ? '정기런에 참석 신청했어요' : '정기런 참석 신청을 취소했어요'
    );
    try {
      await setAttendance(item.rawId, nextJoined);
    } catch {
      loadSchedules();
    }
  };

  const openDetail = (item: ScheduleItem) => {
    // 크루 모임은 크루 탭과 같은 모임 상세(참석자 이름 · 크루장 고치기)를 열어요. 같은 모임이 두 가지 화면으로 보이지 않게요
    if (item.kind === 'crew') {
      router.push(`/crew/meetup/${item.rawId}` as any);
      return;
    }
    router.push({
      pathname: '/schedule-detail' as any,
      params: {
        kind: item.kind,
        rawId: String(item.rawId),
        title: item.title,
        dDay: item.dDay,
        dayTimeHeading: item.dayTimeHeading,
        subLocationSummary: item.subLocationSummary,
        meetingPlace: item.meetingPlace,
        course: item.course,
        courseId: item.courseId != null ? String(item.courseId) : '',
        targetPace: item.targetPace,
        inviter: item.inviter,
        // 아직 답하지 않은 약속인지 (일정 상세가 받은 약속에 수락 · 거절 버튼을 보여 줄 때 써요)
        status: item.badgeType,
        friendsJson: JSON.stringify(item.friends),
      },
    });
  };

  const getDotStyle = (day: number) => {
    const matched = schedules.filter(
      (s) => s.year === year && s.month === month && s.day === day
    );
    if (matched.length === 0) return null;
    const hasConfirmed = matched.some(
      (s) => s.badgeType === 'friend' || s.joined
    );
    return hasConfirmed ? styles.dotBlack : styles.dotGray;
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
        <Text style={styles.headerTitle}>일정</Text>
        <View style={styles.backBtn} />
      </View>

      <ScrollView
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
      >
        <View style={styles.monthBar}>
          <TouchableOpacity onPress={handlePrevMonth} style={styles.monthArrow}>
            <Ionicons name="chevron-back" size={18} color="#6E737D" />
          </TouchableOpacity>
          <Text style={styles.monthText}>
            {year}년 {month}월
          </Text>
          <TouchableOpacity onPress={handleNextMonth} style={styles.monthArrow}>
            <Ionicons name="chevron-forward" size={18} color="#6E737D" />
          </TouchableOpacity>
        </View>

        <View style={styles.calendarCard}>
          <View style={styles.weekHeaderRow}>
            {WEEKDAYS.map((dayName, idx) => (
              <View key={dayName} style={styles.dayCell}>
                <Text
                  style={[
                    styles.weekHeaderText,
                    idx === 0 && styles.sundayText,
                  ]}
                >
                  {dayName}
                </Text>
              </View>
            ))}
          </View>

          {weeks.map((week, wIdx) => (
            <View key={wIdx} style={styles.weekRow}>
              {week.map((day, dIdx) => {
                if (!day) {
                  return <View key={dIdx} style={styles.dayCell} />;
                }
                const isSelected = day === selectedDay;
                const isSunday = dIdx === 0;
                const dotStyle = getDotStyle(day);

                return (
                  <TouchableOpacity
                    key={dIdx}
                    style={styles.dayCell}
                    onPress={() => setSelectedDay(day)}
                    activeOpacity={0.7}
                  >
                    <View
                      style={[
                        styles.dayCircle,
                        isSelected && styles.dayCircleSelected,
                      ]}
                    >
                      <Text
                        style={[
                          styles.dayText,
                          isSunday && styles.sundayText,
                          isSelected && styles.dayTextSelected,
                        ]}
                      >
                        {day}
                      </Text>
                    </View>
                    {dotStyle ? (
                      <View style={[styles.dot, dotStyle]} />
                    ) : (
                      <View style={styles.dotPlaceholder} />
                    )}
                  </TouchableOpacity>
                );
              })}
            </View>
          ))}
        </View>

        <Text style={styles.sectionTitle}>다가오는 일정</Text>

        {loading ? (
          <View style={styles.emptyCard}>
            <ActivityIndicator size="small" color="#17191C" />
          </View>
        ) : schedules.length === 0 ? (
          <View style={styles.emptyCard}>
            <Text style={styles.emptyTitle}>예정된 러닝 일정이 없어요</Text>
            <Text style={styles.emptySub}>
              친구와 같이 달리기 약속을 잡거나 크루 일정이 등록되면 여기에 표시돼요.
            </Text>
          </View>
        ) : (
          <View style={styles.listCard}>
            {schedules.map((item, idx) => (
              <TouchableOpacity
                key={item.id}
                style={[
                  styles.scheduleRow,
                  idx !== schedules.length - 1 && styles.rowBorder,
                ]}
                onPress={() => openDetail(item)}
                activeOpacity={0.75}
              >
                <View style={styles.dateCol}>
                  <Text style={styles.dateLabel}>{item.dateLabel}</Text>
                  <Text style={styles.timeLabel}>{item.timeLabel}</Text>
                </View>

                <Text style={styles.scheduleTitle} numberOfLines={1}>
                  {item.title}
                </Text>

                {item.badgeType === 'crew' && (
                  <TouchableOpacity
                    style={[
                      styles.joinBtn,
                      item.joined && styles.joinBtnActive,
                    ]}
                    onPress={(e) => {
                      e.stopPropagation();
                      toggleJoin(item);
                    }}
                    activeOpacity={0.8}
                  >
                    <Text
                      style={[
                        styles.joinBtnText,
                        item.joined && styles.joinBtnTextActive,
                      ]}
                    >
                      {item.joined ? '참석 완료' : '참석하기'}
                    </Text>
                  </TouchableOpacity>
                )}

                {item.badgeType === 'friend' && (
                  <View style={styles.friendBadge}>
                    <Text style={styles.friendBadgeText}>친구</Text>
                  </View>
                )}

                {item.badgeType === 'pending' && (
                  <View style={styles.pendingBadge}>
                    <Text style={styles.pendingBadgeText}>수락 대기</Text>
                  </View>
                )}
              </TouchableOpacity>
            ))}
          </View>
        )}
      </ScrollView>

      {toastMessage && (
        <Animated.View style={[styles.toastBox, { opacity: toastOpacity }]}>
          <Ionicons name="checkmark" size={20} color="#E6F500" />
          <Text style={styles.toastText}>{toastMessage}</Text>
        </Animated.View>
      )}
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
    paddingBottom: 90,
  },
  monthBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 6,
    marginBottom: 16,
    gap: 22,
  },
  monthArrow: {
    padding: 4,
  },
  monthText: {
    fontSize: 18,
    fontWeight: '700',
    color: '#17191C',
  },
  calendarCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 20,
    paddingVertical: 18,
    paddingHorizontal: 12,
    borderWidth: 1,
    borderColor: '#ECEEF2',
  },
  weekHeaderRow: {
    flexDirection: 'row',
    marginBottom: 10,
  },
  weekRow: {
    flexDirection: 'row',
    marginVertical: 4,
  },
  dayCell: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  weekHeaderText: {
    fontSize: 13,
    fontWeight: '600',
    color: '#8E939E',
  },
  sundayText: {
    color: '#EF4444',
  },
  dayCircle: {
    width: 34,
    height: 34,
    borderRadius: 17,
    alignItems: 'center',
    justifyContent: 'center',
  },
  dayCircleSelected: {
    backgroundColor: '#17191C',
  },
  dayText: {
    fontSize: 15,
    fontWeight: '600',
    color: '#17191C',
  },
  dayTextSelected: {
    color: '#FFFFFF',
    fontWeight: '700',
  },
  dot: {
    width: 5,
    height: 5,
    borderRadius: 2.5,
    marginTop: 3,
  },
  dotBlack: {
    backgroundColor: '#17191C',
  },
  dotGray: {
    backgroundColor: '#C5C9D1',
  },
  dotPlaceholder: {
    height: 8,
  },
  sectionTitle: {
    fontSize: 17,
    fontWeight: '700',
    color: '#17191C',
    marginTop: 26,
    marginBottom: 12,
  },
  emptyCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 18,
    paddingVertical: 32,
    paddingHorizontal: 20,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#ECEEF2',
  },
  emptyTitle: {
    fontSize: 15,
    fontWeight: '700',
    color: '#17191C',
    marginBottom: 6,
  },
  emptySub: {
    fontSize: 13,
    color: '#9CA3AF',
    textAlign: 'center',
    lineHeight: 19,
  },
  listCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 18,
    paddingHorizontal: 18,
    borderWidth: 1,
    borderColor: '#ECEEF2',
  },
  scheduleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 16,
  },
  rowBorder: {
    borderBottomWidth: 1,
    borderBottomColor: '#F0F1F4',
  },
  dateCol: {
    width: 88,
  },
  dateLabel: {
    fontSize: 14,
    fontWeight: '700',
    color: '#17191C',
  },
  timeLabel: {
    fontSize: 11.5,
    color: '#9CA3AF',
    marginTop: 3,
  },
  scheduleTitle: {
    flex: 1,
    fontSize: 14.5,
    fontWeight: '600',
    color: '#17191C',
    marginRight: 8,
  },
  joinBtn: {
    backgroundColor: '#17191C',
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 10,
  },
  joinBtnActive: {
    backgroundColor: '#E5E7EB',
  },
  joinBtnText: {
    color: '#FFFFFF',
    fontSize: 12.5,
    fontWeight: '700',
  },
  joinBtnTextActive: {
    color: '#17191C',
  },
  friendBadge: {
    backgroundColor: '#F3F4F6',
    paddingHorizontal: 14,
    paddingVertical: 6,
    borderRadius: 12,
  },
  friendBadgeText: {
    fontSize: 12,
    fontWeight: '600',
    color: '#8E939E',
  },
  pendingBadge: {
    borderWidth: 1,
    borderColor: '#D1D5DB',
    paddingHorizontal: 12,
    paddingVertical: 5,
    borderRadius: 12,
  },
  pendingBadgeText: {
    fontSize: 12,
    fontWeight: '600',
    color: '#9CA3AF',
  },
  toastBox: {
    position: 'absolute',
    left: 20,
    right: 20,
    bottom: 28,
    backgroundColor: '#1E2023',
    borderRadius: 18,
    paddingVertical: 16,
    paddingHorizontal: 20,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.16,
    shadowRadius: 12,
    elevation: 6,
  },
  toastText: {
    color: '#FFFFFF',
    fontSize: 15,
    fontWeight: '700',
  },
});