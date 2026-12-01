import React, { useState, useRef } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  Animated,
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
  sunday: '#EF4444',
};

export interface ScheduleItem {
  id: string;
  dayNum: number;
  dateLabel: string;
  timeLabel: string;
  title: string;
  type: 'crew' | 'friend-confirmed' | 'friend-pending';
  badgeText?: string;
  dDay?: string;
  dayOfWeekTime: string;
  fullDateLocation: string;
  meetingSpot: string;
  courseName: string;
  targetPace: string;
  inviter: string;
  friendInitial?: string;
  friendName?: string;
  friendBg?: string;
}

const INITIAL_SCHEDULES: ScheduleItem[] = [
  {
    id: 'sched-crew-1024',
    dayNum: 24,
    dateLabel: '10.24 (토)',
    timeLabel: '오전 7:00 · 크루',
    title: '한강 새벽런 정기런',
    type: 'crew',
    dayOfWeekTime: '토요일 07:00',
    fullDateLocation: '여의도한강공원 · 5km 러닝',
    meetingSpot: '여의도 물빛광장',
    courseName: '마포대교 왕복 5km',
    targetPace: "6'00\"/km",
    inviter: '한강 새벽런 크루',
  },
  {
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
  },
  {
    id: 'sched-minsu-1028',
    dayNum: 28,
    dateLabel: '10.28 (수)',
    timeLabel: '오후 7:00',
    title: '민수님과 같이 달리기',
    type: 'friend-pending',
    badgeText: '수락 대기',
    dayOfWeekTime: '수요일 19:00',
    fullDateLocation: '10월 28일 · 여의도한강공원 · 4.8km 러닝',
    meetingSpot: '여의나루역 2번 출구',
    courseName: '여의도 한바퀴 4.8km',
    targetPace: "6'10\"/km",
    inviter: '나',
    friendInitial: '민',
    friendName: '민수',
    friendBg: '#FDE8D7',
  },
  {
    id: 'sched-doyoon-1030',
    dayNum: 30,
    dateLabel: '10.30 (금)',
    timeLabel: '오후 7:00',
    title: '도윤님과 같이 달리기',
    type: 'friend-pending',
    badgeText: '수락 대기',
    dayOfWeekTime: '금요일 19:00',
    fullDateLocation: '10월 30일 · 여의도한강공원 · 4.8km 러닝',
    meetingSpot: '여의나루역 2번 출구',
    courseName: '여의도 한바퀴 4.8km',
    targetPace: "6'15\"/km",
    inviter: '나',
    friendInitial: '도',
    friendName: '도윤',
    friendBg: '#DCF3DE',
  },
];

const OCTOBER_2026_WEEKS: (number | null)[][] = [
  [null, null, null, null, 1, 2, 3],
  [4, 5, 6, 7, 8, 9, 10],
  [11, 12, 13, 14, 15, 16, 17],
  [18, 19, 20, 21, 22, 23, 24],
  [25, 26, 27, 28, 29, 30, 31],
];

const WEEKDAYS = ['일', '월', '화', '수', '목', '금', '토'];

export default function ScheduleScreen() {
  const insets = useSafeAreaInsets();
  const router = useRouter();

  const [month, setMonth] = useState(10);
  const [selectedDay, setSelectedDay] = useState(23);
  const [schedules] = useState<ScheduleItem[]>(INITIAL_SCHEDULES);

  const [toastMsg, setToastMsg] = useState<string | null>(null);
  const toastOpacity = useRef(new Animated.Value(0)).current;
  const toastTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const showToast = (msg: string) => {
    if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
    setToastMsg(msg);
    toastOpacity.setValue(0);
    Animated.timing(toastOpacity, {
      toValue: 1,
      duration: 200,
      useNativeDriver: true,
    }).start();

    toastTimerRef.current = setTimeout(() => {
      Animated.timing(toastOpacity, {
        toValue: 0,
        duration: 250,
        useNativeDriver: true,
      }).start(() => setToastMsg(null));
    }, 2400);
  };

  const handleQuickAttendPress = (e: any) => {
    e.stopPropagation();
    showToast('정기런에 참석 신청했어요');
  };

  const handleOpenScheduleDetail = (item: ScheduleItem) => {
    if (item.type === 'crew') {
      router.push('/crew-run-detail' as any);
      return;
    }

    router.push({
      pathname: '/schedule-detail' as any,
      params: {
        scheduleJson: JSON.stringify(item),
      },
    });
  };

  const eventDays = schedules.map((s) => s.dayNum);

  return (
    <View style={[styles.screen, { paddingTop: insets.top }]}>
      <View style={styles.header}>
        <TouchableOpacity style={styles.backBtn} onPress={() => router.back()}>
          <Feather name="chevron-left" size={26} color={Palette.ink} />
        </TouchableOpacity>
        <Text style={styles.headerTitle}>일정</Text>
        <View style={styles.backBtn} />
      </View>

      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.content}>
        <View style={styles.monthNavRow}>
          <TouchableOpacity
            style={styles.monthArrowBtn}
            onPress={() => setMonth((m) => (m > 1 ? m - 1 : 12))}
          >
            <Feather name="chevron-left" size={20} color={Palette.muted} />
          </TouchableOpacity>
          <Text style={styles.monthTitle}>2026년 {month}월</Text>
          <TouchableOpacity
            style={styles.monthArrowBtn}
            onPress={() => setMonth((m) => (m < 12 ? m + 1 : 1))}
          >
            <Feather name="chevron-right" size={20} color={Palette.muted} />
          </TouchableOpacity>
        </View>

        <View style={styles.calendarCard}>
          <View style={styles.weekRow}>
            {WEEKDAYS.map((day, idx) => (
              <View key={day} style={styles.dayCell}>
                <Text
                  style={[
                    styles.weekdayText,
                    idx === 0 && { color: Palette.sunday },
                  ]}
                >
                  {day}
                </Text>
              </View>
            ))}
          </View>

          {OCTOBER_2026_WEEKS.map((week, wIdx) => (
            <View key={wIdx} style={styles.dateRow}>
              {week.map((dayNum, dIdx) => {
                if (!dayNum) {
                  return <View key={dIdx} style={styles.dayCell} />;
                }

                const isSelected = dayNum === selectedDay;
                const hasEvent = eventDays.includes(dayNum);
                const isDarkDot = dayNum === 27;

                return (
                  <TouchableOpacity
                    key={dIdx}
                    style={styles.dayCell}
                    activeOpacity={0.7}
                    onPress={() => setSelectedDay(dayNum)}
                  >
                    <View
                      style={[
                        styles.dayCircle,
                        isSelected && styles.dayCircleSelected,
                      ]}
                    >
                      <Text
                        style={[
                          styles.dayNumText,
                          dIdx === 0 && !isSelected && { color: Palette.sunday },
                          isSelected && styles.dayNumTextSelected,
                        ]}
                      >
                        {dayNum}
                      </Text>
                    </View>

                    {hasEvent ? (
                      <View
                        style={[
                          styles.eventDot,
                          isDarkDot && { backgroundColor: Palette.ink },
                        ]}
                      />
                    ) : (
                      <View style={styles.eventDotPlaceholder} />
                    )}
                  </TouchableOpacity>
                );
              })}
            </View>
          ))}
        </View>

        <Text style={styles.sectionTitle}>다가오는 일정</Text>

        <View style={styles.upcomingCard}>
          {schedules.map((item, idx) => (
            <TouchableOpacity
              key={item.id}
              style={[
                styles.upcomingRow,
                idx < schedules.length - 1 && styles.upcomingRowBorder,
              ]}
              activeOpacity={0.75}
              onPress={() => handleOpenScheduleDetail(item)}
            >
              <View style={styles.dateTimeCol}>
                <Text style={styles.itemDate}>{item.dateLabel}</Text>
                <Text style={styles.itemTime}>{item.timeLabel}</Text>
              </View>

              <Text style={styles.itemTitle} numberOfLines={1}>
                {item.title}
              </Text>

              {item.type === 'crew' ? (
                <TouchableOpacity
                  style={styles.attendBtn}
                  activeOpacity={0.85}
                  onPress={handleQuickAttendPress}
                >
                  <Text style={styles.attendBtnText}>참석하기</Text>
                </TouchableOpacity>
              ) : item.type === 'friend-confirmed' ? (
                <View style={styles.friendPill}>
                  <Text style={styles.friendPillText}>{item.badgeText}</Text>
                </View>
              ) : (
                <View style={styles.pendingPill}>
                  <Text style={styles.pendingPillText}>{item.badgeText}</Text>
                </View>
              )}
            </TouchableOpacity>
          ))}
        </View>

        <View style={{ height: 90 }} />
      </ScrollView>

      {toastMsg && (
        <Animated.View
          style={[
            styles.toastContainer,
            { bottom: Math.max(insets.bottom, 20), opacity: toastOpacity },
          ]}
        >
          <Feather name="check" size={18} color={Palette.accent} />
          <Text style={styles.toastText}>{toastMsg}</Text>
        </Animated.View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: Palette.background },
  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 16, height: 52 },
  backBtn: { width: 44, height: 40, justifyContent: 'center' },
  headerTitle: { fontSize: 18, fontWeight: '900', color: Palette.ink },
  content: { paddingHorizontal: 20, paddingTop: 8 },
  monthNavRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 20, marginBottom: 16 },
  monthArrowBtn: { padding: 6 },
  monthTitle: { fontSize: 18, fontWeight: '900', color: Palette.ink },
  calendarCard: { backgroundColor: Palette.surface, borderRadius: 24, paddingVertical: 18, paddingHorizontal: 12, borderWidth: 1, borderColor: Palette.border, marginBottom: 24 },
  weekRow: { flexDirection: 'row', marginBottom: 10 },
  dateRow: { flexDirection: 'row', marginVertical: 4 },
  dayCell: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  weekdayText: { fontSize: 13, fontWeight: '700', color: Palette.subText },
  dayCircle: { width: 36, height: 36, borderRadius: 18, alignItems: 'center', justifyContent: 'center' },
  dayCircleSelected: { backgroundColor: Palette.ink },
  dayNumText: { fontSize: 15, fontWeight: '700', color: Palette.ink },
  dayNumTextSelected: { color: Palette.surface, fontWeight: '900' },
  eventDot: { width: 4.5, height: 4.5, borderRadius: 2.25, backgroundColor: '#C5C8CE', marginTop: 3 },
  eventDotPlaceholder: { height: 7.5 },
  sectionTitle: { fontSize: 16, fontWeight: '900', color: Palette.ink, marginBottom: 12, marginLeft: 2 },
  upcomingCard: { backgroundColor: Palette.surface, borderRadius: 22, paddingHorizontal: 18, borderWidth: 1, borderColor: Palette.border },
  upcomingRow: { flexDirection: 'row', alignItems: 'center', paddingVertical: 18, gap: 12 },
  upcomingRowBorder: { borderBottomWidth: 1, borderBottomColor: '#F1F2F4' },
  dateTimeCol: { width: 82 },
  itemDate: { fontSize: 14, fontWeight: '800', color: Palette.ink, marginBottom: 2 },
  itemTime: { fontSize: 11, color: Palette.subText },
  itemTitle: { flex: 1, fontSize: 15, fontWeight: '700', color: Palette.ink },
  attendBtn: { backgroundColor: Palette.ink, paddingHorizontal: 16, paddingVertical: 10, borderRadius: 999 },
  attendBtnText: { fontSize: 13, fontWeight: '800', color: Palette.surface },
  friendPill: { backgroundColor: '#F1F2F4', paddingHorizontal: 12, paddingVertical: 6, borderRadius: 999 },
  friendPillText: { fontSize: 12, fontWeight: '700', color: Palette.muted },
  pendingPill: { borderWidth: 1, borderColor: Palette.border, paddingHorizontal: 12, paddingVertical: 6, borderRadius: 999 },
  pendingPillText: { fontSize: 12, fontWeight: '600', color: Palette.subText },
  toastContainer: { position: 'absolute', left: 20, right: 20, height: 54, borderRadius: 18, backgroundColor: Palette.ink, flexDirection: 'row', alignItems: 'center', paddingHorizontal: 22, gap: 12 },
  toastText: { fontSize: 15, fontWeight: '700', color: Palette.surface },
});