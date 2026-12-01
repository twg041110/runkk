import React, { useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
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

interface FriendCompareData {
  id: string;
  initial: string;
  name: string;
  avatarBg: string;
  totalTime: string;
  totalSec: number;
  avgPace: string;
  diffBanner: string;
  segments: {
    label: string;
    myPace: string;
    myPercent: number;
    friendPace: string;
    friendPercent: number;
  }[];
}

const FRIENDS_COMPARE_LIST: FriendCompareData[] = [
  {
    id: 'jihyun',
    initial: '지',
    name: '지현',
    avatarBg: '#D9FA4B',
    totalTime: '27:40',
    totalSec: 27 * 60 + 40,
    avgPace: "5'46\" /km",
    diffBanner: '지현님보다 1분 1초 늦어요 · 1km당 13초 차이',
    segments: [
      { label: '1km', myPace: "6'05\"", myPercent: 78, friendPace: "5'50\"", friendPercent: 75 },
      { label: '2km', myPace: "5'58\"", myPercent: 76, friendPace: "5'45\"", friendPercent: 73 },
      { label: '3km', myPace: "6'02\"", myPercent: 77, friendPace: "5'48\"", friendPercent: 74 },
      { label: '4km', myPace: "5'55\"", myPercent: 75, friendPace: "5'44\"", friendPercent: 72 },
      { label: '0.8km', myPace: "4'41\"", myPercent: 60, friendPace: "4'33\"", friendPercent: 58 },
    ],
  },
  {
    id: 'minsu',
    initial: '민',
    name: '민수',
    avatarBg: '#FDE8D7',
    totalTime: '28:12',
    totalSec: 28 * 60 + 12,
    avgPace: "5'53\" /km",
    diffBanner: '민수님보다 29초 늦어요 · 1km당 6초 차이',
    segments: [
      { label: '1km', myPace: "6'05\"", myPercent: 78, friendPace: "5'58\"", friendPercent: 76 },
      { label: '2km', myPace: "5'58\"", myPercent: 76, friendPace: "5'52\"", friendPercent: 74 },
      { label: '3km', myPace: "6'02\"", myPercent: 77, friendPace: "5'55\"", friendPercent: 75 },
      { label: '4km', myPace: "5'55\"", myPercent: 75, friendPace: "5'50\"", friendPercent: 73 },
      { label: '0.8km', myPace: "4'41\"", myPercent: 60, friendPace: "4'37\"", friendPercent: 59 },
    ],
  },
  {
    id: 'seoyeon',
    initial: '서',
    name: '서연',
    avatarBg: '#DCE8F8',
    totalTime: '29:15',
    totalSec: 29 * 60 + 15,
    avgPace: "6'06\" /km",
    diffBanner: '서연님보다 34초 빨라요 · 1km당 7초 앞서요',
    segments: [
      { label: '1km', myPace: "6'05\"", myPercent: 78, friendPace: "6'12\"", friendPercent: 80 },
      { label: '2km', myPace: "5'58\"", myPercent: 76, friendPace: "6'05\"", friendPercent: 78 },
      { label: '3km', myPace: "6'02\"", myPercent: 77, friendPace: "6'09\"", friendPercent: 79 },
      { label: '4km', myPace: "5'55\"", myPercent: 75, friendPace: "6'02\"", friendPercent: 77 },
      { label: '0.8km', myPace: "4'41\"", myPercent: 60, friendPace: "4'47\"", friendPercent: 62 },
    ],
  },
  {
    id: 'haeun',
    initial: '하',
    name: '하은',
    avatarBg: '#EAE2F8',
    totalTime: '30:05',
    totalSec: 30 * 60 + 5,
    avgPace: "6'16\" /km",
    diffBanner: '하은님보다 1분 24초 빨라요 · 1km당 17초 앞서요',
    segments: [
      { label: '1km', myPace: "6'05\"", myPercent: 78, friendPace: "6'22\"", friendPercent: 83 },
      { label: '2km', myPace: "5'58\"", myPercent: 76, friendPace: "6'15\"", friendPercent: 81 },
      { label: '3km', myPace: "6'02\"", myPercent: 77, friendPace: "6'18\"", friendPercent: 82 },
      { label: '4km', myPace: "5'55\"", myPercent: 75, friendPace: "6'12\"", friendPercent: 80 },
      { label: '0.8km', myPace: "4'41\"", myPercent: 60, friendPace: "4'58\"", friendPercent: 65 },
    ],
  },
];

export default function RecordCompareScreen() {
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const params = useLocalSearchParams<{
    courseTitle?: string;
    courseDistance?: string;
  }>();

  const courseTitle = params.courseTitle || '여의도 한바퀴';
  const courseDistance = params.courseDistance || '4.8';

  const [selectedFriendId, setSelectedFriendId] = useState('jihyun');
  const selectedFriend =
    FRIENDS_COMPARE_LIST.find((f) => f.id === selectedFriendId) || FRIENDS_COMPARE_LIST[0];

  const handleStartChallenge = () => {
    router.push({
      pathname: '/challenge-goal' as any,
      params: {
        courseTitle,
        courseDistance,
        challengerName: selectedFriend.name,
        targetSeconds: String(selectedFriend.totalSec),
      },
    });
  };

  return (
    <View style={[styles.screen, { paddingTop: insets.top }]}>
      {/* 상단 원형 뒤로가기 버튼 + 타이틀 */}
      <View style={styles.header}>
        <TouchableOpacity style={styles.circleBackBtn} onPress={() => router.back()}>
          <Feather name="chevron-left" size={24} color={Palette.ink} />
        </TouchableOpacity>
        <Text style={styles.headerTitle}>기록 비교</Text>
        <View style={styles.circleBackBtnSpacer} />
      </View>

      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.content}>
        {/* 코스 제목 & 거리 */}
        <View style={styles.courseTitleRow}>
          <Text style={styles.courseTitle}>{courseTitle}</Text>
          <Text style={styles.courseDistance}>{courseDistance}km</Text>
        </View>

        {/* 친구 아바타 선택 리스트 */}
        <View style={styles.friendsRow}>
          {FRIENDS_COMPARE_LIST.map((friend) => {
            const isSelected = friend.id === selectedFriendId;
            return (
              <TouchableOpacity
                key={friend.id}
                style={styles.friendItem}
                activeOpacity={0.8}
                onPress={() => setSelectedFriendId(friend.id)}
              >
                <View
                  style={[
                    styles.friendCircle,
                    { backgroundColor: friend.avatarBg },
                    isSelected && styles.friendCircleSelected,
                    !isSelected && { opacity: 0.65 },
                  ]}
                >
                  <Text
                    style={[
                      styles.friendInitial,
                      !isSelected && { color: Palette.muted },
                    ]}
                  >
                    {friend.initial}
                  </Text>
                </View>
                <Text
                  style={[
                    styles.friendName,
                    isSelected && styles.friendNameSelected,
                  ]}
                >
                  {friend.name}
                </Text>
              </TouchableOpacity>
            );
          })}
        </View>

        {/* 검은색 VS 비교 카드 */}
        <View style={styles.vsCard}>
          <View style={styles.vsTopRow}>
            <View style={styles.vsCol}>
              <Text style={styles.vsWho}>나</Text>
              <Text style={styles.myTime}>28:41</Text>
              <Text style={styles.vsPace}>5'59" /km</Text>
            </View>

            <Text style={styles.vsCenterText}>VS</Text>

            <View style={styles.vsCol}>
              <Text style={styles.vsWho}>{selectedFriend.name}</Text>
              <Text style={styles.friendTime}>{selectedFriend.totalTime}</Text>
              <Text style={styles.vsPace}>{selectedFriend.avgPace}</Text>
            </View>
          </View>

          <View style={styles.diffPill}>
            <Text style={styles.diffPillText}>{selectedFriend.diffBanner}</Text>
          </View>
        </View>

        {/* 구간 비교 카드 */}
        <View style={styles.segmentCard}>
          <View style={styles.segmentHeader}>
            <Text style={styles.segmentTitle}>구간 비교</Text>
            <View style={styles.legendRow}>
              <View style={styles.legendItem}>
                <View style={[styles.legendDot, { backgroundColor: Palette.ink }]} />
                <Text style={styles.legendText}>나</Text>
              </View>
              <View style={styles.legendItem}>
                <View
                  style={[
                    styles.legendDot,
                    {
                      backgroundColor: Palette.accent,
                      borderWidth: 1,
                      borderColor: Palette.ink,
                    },
                  ]}
                />
                <Text style={styles.legendText}>{selectedFriend.name}</Text>
              </View>
            </View>
          </View>

          <View style={styles.segmentList}>
            {selectedFriend.segments.map((seg, idx) => (
              <View key={idx} style={styles.segmentRow}>
                <Text style={styles.segKm}>{seg.label}</Text>

                <View style={styles.segBarsCol}>
                  <View style={[styles.myBar, { width: `${seg.myPercent}%` }]} />
                  <View style={[styles.friendBar, { width: `${seg.friendPercent}%` }]} />
                </View>

                <View style={styles.segTimesCol}>
                  <Text style={styles.mySegPace}>{seg.myPace}</Text>
                  <Text style={styles.friendSegPace}>{seg.friendPace}</Text>
                </View>
              </View>
            ))}
          </View>
        </View>

        <View style={{ height: 110 }} />
      </ScrollView>

      {/* 하단 고정 도전하기 CTA 버튼 */}
      <View style={[styles.bottomArea, { paddingBottom: Math.max(insets.bottom, 18) }]}>
        <TouchableOpacity
          style={styles.challengeBtn}
          activeOpacity={0.85}
          onPress={handleStartChallenge}
        >
          <Feather name="play" size={16} color={Palette.ink} />
          <Text style={styles.challengeBtnText}>
            {selectedFriend.name}님 기록에 도전하기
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
    height: 58,
  },
  circleBackBtn: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: Palette.surface,
    borderWidth: 1,
    borderColor: Palette.border,
    alignItems: 'center',
    justifyContent: 'center',
  },
  circleBackBtnSpacer: {
    width: 44,
    height: 44,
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
  courseTitleRow: {
    flexDirection: 'row',
    alignItems: 'baseline',
    gap: 8,
    marginBottom: 18,
  },
  courseTitle: {
    fontSize: 22,
    fontWeight: '900',
    color: Palette.ink,
  },
  courseDistance: {
    fontSize: 15,
    fontWeight: '600',
    color: Palette.muted,
  },
  friendsRow: {
    flexDirection: 'row',
    gap: 18,
    marginBottom: 22,
  },
  friendItem: {
    alignItems: 'center',
    gap: 7,
  },
  friendCircle: {
    width: 52,
    height: 52,
    borderRadius: 26,
    alignItems: 'center',
    justifyContent: 'center',
  },
  friendCircleSelected: {
    borderWidth: 2.5,
    borderColor: Palette.ink,
  },
  friendInitial: {
    fontSize: 18,
    fontWeight: '900',
    color: Palette.ink,
  },
  friendName: {
    fontSize: 13,
    fontWeight: '500',
    color: Palette.muted,
  },
  friendNameSelected: {
    fontWeight: '800',
    color: Palette.ink,
  },
  vsCard: {
    backgroundColor: Palette.ink,
    borderRadius: 24,
    paddingVertical: 24,
    paddingHorizontal: 20,
    marginBottom: 16,
  },
  vsTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 20,
  },
  vsCol: {
    flex: 1,
    alignItems: 'center',
  },
  vsWho: {
    fontSize: 13,
    color: '#A0A5B1',
    fontWeight: '600',
    marginBottom: 6,
  },
  myTime: {
    fontSize: 34,
    fontWeight: '900',
    color: Palette.surface,
    marginBottom: 4,
  },
  friendTime: {
    fontSize: 34,
    fontWeight: '900',
    color: Palette.accent,
    marginBottom: 4,
  },
  vsPace: {
    fontSize: 13,
    color: '#A0A5B1',
    fontWeight: '500',
  },
  vsCenterText: {
    fontSize: 15,
    fontWeight: '900',
    color: '#6B7280',
    marginHorizontal: 8,
  },
  diffPill: {
    backgroundColor: '#2F3137',
    borderRadius: 12,
    paddingVertical: 11,
    paddingHorizontal: 14,
    alignItems: 'center',
  },
  diffPillText: {
    fontSize: 13,
    fontWeight: '700',
    color: Palette.surface,
  },
  segmentCard: {
    backgroundColor: Palette.surface,
    borderRadius: 22,
    padding: 20,
    borderWidth: 1,
    borderColor: Palette.border,
  },
  segmentHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 20,
  },
  segmentTitle: {
    fontSize: 17,
    fontWeight: '900',
    color: Palette.ink,
  },
  legendRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
  },
  legendItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  legendDot: {
    width: 9,
    height: 9,
    borderRadius: 4.5,
  },
  legendText: {
    fontSize: 13,
    fontWeight: '600',
    color: Palette.muted,
  },
  segmentList: {
    gap: 18,
  },
  segmentRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  segKm: {
    width: 52,
    fontSize: 14,
    fontWeight: '800',
    color: Palette.ink,
  },
  segBarsCol: {
    flex: 1,
    gap: 4,
    paddingRight: 12,
  },
  myBar: {
    height: 8,
    borderRadius: 4,
    backgroundColor: Palette.ink,
  },
  friendBar: {
    height: 8,
    borderRadius: 4,
    backgroundColor: Palette.accent,
    borderWidth: 1,
    borderColor: Palette.ink,
  },
  segTimesCol: {
    width: 44,
    alignItems: 'flex-end',
  },
  mySegPace: {
    fontSize: 13,
    fontWeight: '800',
    color: Palette.ink,
  },
  friendSegPace: {
    fontSize: 12,
    fontWeight: '600',
    color: Palette.muted,
  },
  bottomArea: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    paddingHorizontal: 20,
    paddingTop: 12,
    backgroundColor: Palette.surface,
    borderTopWidth: 1,
    borderTopColor: Palette.border,
  },
  challengeBtn: {
    height: 56,
    borderRadius: 16,
    backgroundColor: Palette.accent,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  challengeBtnText: {
    fontSize: 16,
    fontWeight: '900',
    color: Palette.ink,
  },
});