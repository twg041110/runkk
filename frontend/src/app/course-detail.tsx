import React, { useState, useRef } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  Animated,
  Modal,
  Pressable,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Feather } from '@expo/vector-icons';
import { useRouter, useLocalSearchParams } from 'expo-router';
import Svg, { Path, Ellipse, Circle, G, Text as SvgText } from 'react-native-svg';
import type { SavedCourseItem } from './saved-courses';

const Palette = {
  background: '#F4F5F7',
  ink: '#212124',
  muted: '#767676',
  subText: '#8E9299',
  surface: '#FFFFFF',
  border: '#E5E5E5',
  accent: '#D9FA4B',
  tipBg: '#EEF8AC',
  beginnerBg: '#DFF3DF',
  beginnerText: '#2B8A3E',
};

const FALLBACK_COURSE: SavedCourseItem = {
  id: 'course-yeouido',
  title: '여의도 한바퀴',
  summaryLine: '4.8km · 평지 · 약 29분',
  tag: '초보 추천',
  routeBadge: '출발 · 도착 같은 순환 코스',
  level: '초급',
  rating: '4.8',
  reviewCount: 213,
  locationDesc: '서울 영등포구 여의도동 · 여의나루역 2번 출구 출발',
  distance: '4.8',
  durationMin: '29',
  elevation: '+4',
  features: ['평지 위주', '화장실 2곳', '가로등 많음', '급수대 있음', '야경 명소', '자전거 도로 분리'],
  beginnerTip: '초보 팁 · 3km 지점 마포대교 아래에서 쉬어가기 좋아요',
  friends: [
    { initial: '민', name: '민준', record: '최근 27분 40초 완주' },
    { initial: '서', name: '서연', record: '최근 30분 12초 완주' },
  ],
  isBookmarked: true,
};

const INVITE_FRIENDS = [
  { id: 'f1', initial: '지', name: '지현', sub: '이 코스 최고 27:40', bg: '#D9FA4B' },
  { id: 'f2', initial: '민', name: '민수', sub: '최근 러닝 · 오늘', bg: '#FDE8D7' },
  { id: 'f3', initial: '서', name: '서연', sub: '최근 러닝 · 2일 전', bg: '#DCE8F8' },
  { id: 'f4', initial: '하', name: '하은', sub: '최근 러닝 · 3일 전', bg: '#EAE2F8' },
  { id: 'f5', initial: '도', name: '도윤', sub: '최근 러닝 · 어제', bg: '#DCF3DE' },
  { id: 'f6', initial: '준', name: '준호', sub: '최근 러닝 · 2주 전', bg: '#FADBD8' },
];

function BookmarkIcon({ filled }: { filled: boolean }) {
  return (
    <Svg width={22} height={24} viewBox="0 0 22 24">
      <Path
        d="M4 3.5C4 2.67 4.67 2 5.5 2H16.5C17.33 2 18 2.67 18 3.5V21L11 16.5L4 21V3.5Z"
        fill={filled ? Palette.accent : 'none'}
        stroke={Palette.ink}
        strokeWidth={2}
        strokeLinejoin="round"
      />
    </Svg>
  );
}

export default function CourseDetailScreen() {
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const params = useLocalSearchParams<{ courseJson?: string }>();

  let course = FALLBACK_COURSE;
  if (params.courseJson) {
    try {
      course = JSON.parse(params.courseJson);
    } catch {
      course = FALLBACK_COURSE;
    }
  }

  const [isBookmarked, setIsBookmarked] = useState(true);
  const [inviteModalVisible, setInviteModalVisible] = useState(false);
  const [invitedIds, setInvitedIds] = useState<string[]>([]);
  const [toastText, setToastText] = useState<string | null>(null);

  const toastOpacity = useRef(new Animated.Value(0)).current;
  const toastTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const triggerToast = (message: string) => {
    if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
    setToastText(message);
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
      }).start(() => setToastText(null));
    }, 2500);
  };

  const handleToggleBookmark = () => {
    const next = !isBookmarked;
    setIsBookmarked(next);
    triggerToast(next ? '코스를 저장했어요' : '코스 저장을 해제했어요');
  };

  const handleOpenCompare = () => {
    router.push({
      pathname: '/record-compare' as any,
      params: {
        courseTitle: course.title,
        courseDistance: course.distance,
      },
    });
  };

  const handleOpenReviews = () => {
    router.push({
      pathname: '/course-reviews' as any,
      params: {
        courseTitle: course.title,
        courseDistance: course.distance,
        rating: course.rating,
        reviewCount: String(course.reviewCount),
      },
    });
  };

  const handleToggleInvite = (id: string) => {
    setInvitedIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  };

  // '이 코스로 달리기' 클릭 시 3 -> 2 -> 1 카운트다운 화면으로 이동
  const handleStartCourseRun = () => {
    router.push({
      pathname: '/countdown' as any,
      params: {
        modeTitle: `${course.title} · ${course.distance}km`,
      },
    });
  };

  return (
    <View style={[styles.screen, { paddingTop: insets.top }]}>
      {/* 상단 원형 버튼 헤더 */}
      <View style={styles.header}>
        <TouchableOpacity style={styles.circleHeaderBtn} onPress={() => router.back()}>
          <Feather name="chevron-left" size={24} color={Palette.ink} />
        </TouchableOpacity>

        <Text style={styles.headerTitle}>코스 상세</Text>

        <TouchableOpacity style={styles.circleHeaderBtn} onPress={handleToggleBookmark}>
          <BookmarkIcon filled={isBookmarked} />
        </TouchableOpacity>
      </View>

      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.content}>
        {/* 순환 코스 지도 일러스트 */}
        <View style={styles.mapContainer}>
          <Svg width="100%" height="100%" viewBox="0 0 360 220" preserveAspectRatio="none">
            <Path d="M0 0 H360 V220 H0 Z" fill="#E3E6EC" />
            <Path d="M0 62 L360 15 L360 72 L0 120 Z" fill="#C9E7D2" />
            <Path d="M0 135 L360 175 L360 220 L0 195 Z" fill="#CDE2F6" />

            <Path d="M265 0 L288 220" stroke="#FFFFFF" strokeWidth={6} />
            <Path d="M88 125 L108 220" stroke="#FFFFFF" strokeWidth={5} />
            <Path d="M0 165 L360 112" stroke="#FFFFFF" strokeWidth={6} />
            <Path d="M242 95 L258 175" stroke="#FFFFFF" strokeWidth={5} />

            <G transform="rotate(-7 180 115)">
              <Ellipse
                cx={180}
                cy={115}
                rx={124}
                ry={52}
                fill="none"
                stroke={Palette.ink}
                strokeWidth={9}
              />
              <Ellipse
                cx={180}
                cy={115}
                rx={124}
                ry={52}
                fill="none"
                stroke={Palette.accent}
                strokeWidth={5}
              />
            </G>

            <Circle
              cx={60}
              cy={138}
              r={6.5}
              fill={Palette.surface}
              stroke={Palette.ink}
              strokeWidth={2.5}
            />

            <Circle
              cx={200}
              cy={62}
              r={10.5}
              fill={Palette.surface}
              stroke={Palette.ink}
              strokeWidth={2}
            />
            <SvgText
              x={200}
              y={66}
              fontSize={11}
              fontWeight="bold"
              fill={Palette.ink}
              textAnchor="middle"
            >
              1
            </SvgText>

            <Circle
              cx={302}
              cy={102}
              r={10.5}
              fill={Palette.surface}
              stroke={Palette.ink}
              strokeWidth={2}
            />
            <SvgText
              x={302}
              y={106}
              fontSize={11}
              fontWeight="bold"
              fill={Palette.ink}
              textAnchor="middle"
            >
              2
            </SvgText>

            <Circle
              cx={162}
              cy={167}
              r={10.5}
              fill={Palette.surface}
              stroke={Palette.ink}
              strokeWidth={2}
            />
            <SvgText
              x={162}
              y={171}
              fontSize={11}
              fontWeight="bold"
              fill={Palette.ink}
              textAnchor="middle"
            >
              3
            </SvgText>
          </Svg>

          <View style={styles.mapBadge}>
            <Text style={styles.mapBadgeText}>{course.routeBadge}</Text>
          </View>
        </View>

        {/* 난이도 + 평점 배지 */}
        <View style={styles.metaBadgeRow}>
          <View style={styles.levelPill}>
            <Text style={styles.levelPillText}>{course.level}</Text>
          </View>
          <View style={styles.ratingPill}>
            <Text style={styles.starIcon}>★</Text>
            <Text style={styles.ratingText}>
              {course.rating} ({course.reviewCount})
            </Text>
          </View>
        </View>

        {/* 코스 제목 & 출발지 위치 */}
        <Text style={styles.courseTitle}>{course.title}</Text>
        <Text style={styles.locationText}>{course.locationDesc}</Text>

        {/* 거리 / 예상 시간 / 고도 3단 카드 */}
        <View style={styles.metricRow}>
          <View style={styles.metricCard}>
            <Text style={styles.metricLabel}>거리</Text>
            <Text style={styles.metricValue}>
              {course.distance} <Text style={styles.metricUnit}>km</Text>
            </Text>
          </View>

          <View style={styles.metricCard}>
            <Text style={styles.metricLabel}>예상 시간</Text>
            <Text style={styles.metricValue}>
              {course.durationMin} <Text style={styles.metricUnit}>분</Text>
            </Text>
          </View>

          <View style={styles.metricCard}>
            <Text style={styles.metricLabel}>고도</Text>
            <Text style={styles.metricValue}>
              {course.elevation} <Text style={styles.metricUnit}>m</Text>
            </Text>
          </View>
        </View>

        {/* 코스 특징 카드 */}
        <View style={styles.sectionCard}>
          <Text style={styles.sectionTitle}>코스 특징</Text>
          <View style={styles.chipWrap}>
            {course.features.map((feat, idx) => (
              <View key={idx} style={styles.featureChip}>
                <Text style={styles.featureChipText}>{feat}</Text>
              </View>
            ))}
          </View>

          <View style={styles.tipBanner}>
            <Text style={styles.tipBannerText}>{course.beginnerTip}</Text>
          </View>
        </View>

        {/* 이 코스를 달린 친구 카드 */}
        <View style={styles.sectionCard}>
          <Text style={styles.sectionTitle}>이 코스를 달린 친구</Text>
          <View style={styles.friendSummaryRow}>
            <View style={styles.avatarStack}>
              <View style={[styles.stackAvatar, { backgroundColor: '#D9FA4B', zIndex: 4 }]}>
                <Text style={styles.stackAvatarText}>지</Text>
              </View>
              <View
                style={[
                  styles.stackAvatar,
                  { backgroundColor: '#FDE8D7', marginLeft: -10, zIndex: 3 },
                ]}
              >
                <Text style={styles.stackAvatarText}>민</Text>
              </View>
              <View
                style={[
                  styles.stackAvatar,
                  { backgroundColor: '#DCE8F8', marginLeft: -10, zIndex: 2 },
                ]}
              >
                <Text style={styles.stackAvatarText}>서</Text>
              </View>
              <View
                style={[
                  styles.stackAvatar,
                  { backgroundColor: '#EDEEF2', marginLeft: -10, zIndex: 1 },
                ]}
              >
                <Text style={styles.stackAvatarText}>+1</Text>
              </View>
            </View>

            <View style={styles.friendSummaryMid}>
              <Text style={styles.friendSummaryTitle}>지현 님 외 3명이 달렸어요</Text>
              <Text style={styles.friendSummarySub}>친구 최고 기록 · 지현 27:40</Text>
            </View>

            <TouchableOpacity
              style={styles.compareBtn}
              activeOpacity={0.85}
              onPress={handleOpenCompare}
            >
              <Text style={styles.compareBtnText}>기록 비교</Text>
            </TouchableOpacity>
          </View>
        </View>

        {/* 코스 후기 213 미리보기 카드 */}
        <View style={styles.sectionCard}>
          <View style={styles.reviewHeaderRow}>
            <Text style={[styles.sectionTitle, { marginBottom: 0 }]}>
              코스 후기 {course.reviewCount}
            </Text>

            <TouchableOpacity
              style={styles.moreReviewsBtn}
              activeOpacity={0.7}
              onPress={handleOpenReviews}
            >
              <Text style={styles.moreReviewsText}>후기 더보기</Text>
              <Feather name="chevron-right" size={16} color={Palette.muted} />
            </TouchableOpacity>
          </View>

          <View style={styles.previewReviewRow}>
            <View style={styles.previewAvatar}>
              <Text style={styles.previewAvatarText}>하</Text>
            </View>

            <View style={styles.previewBody}>
              <View style={styles.previewMeta}>
                <Text style={styles.previewName}>하은</Text>
                <View style={styles.previewBadge}>
                  <Text style={styles.previewBadgeText}>초급 러너</Text>
                </View>
                <Text style={styles.previewTime}>4일 전</Text>
              </View>
              <Text style={styles.previewComment}>
                저녁 7시쯤 뛰었는데 가로등이 많아서 안심됐어요. 처음 5km 도전하기 딱 좋아요!
              </Text>
            </View>
          </View>
        </View>

        <View style={{ height: 110 }} />
      </ScrollView>

      {/* 하단 고정 2분할 CTA 버튼 */}
      <View style={[styles.bottomBar, { paddingBottom: Math.max(insets.bottom, 16) }]}>
        <TouchableOpacity
          style={styles.togetherBtn}
          activeOpacity={0.85}
          onPress={() => setInviteModalVisible(true)}
        >
          <Feather name="users" size={18} color={Palette.surface} />
          <Text style={styles.togetherBtnText}>친구와 함께</Text>
        </TouchableOpacity>

        <TouchableOpacity
          style={styles.runBtn}
          activeOpacity={0.85}
          onPress={handleStartCourseRun}
        >
          <Feather name="play" size={16} color={Palette.ink} />
          <Text style={styles.runBtnText}>이 코스로 달리기</Text>
        </TouchableOpacity>
      </View>

      {/* 같이 달릴 친구 초대 바텀 시트 모달 */}
      <Modal
        visible={inviteModalVisible}
        transparent
        animationType="slide"
        onRequestClose={() => setInviteModalVisible(false)}
      >
        <Pressable
          style={styles.modalBackdrop}
          onPress={() => setInviteModalVisible(false)}
        >
          <Pressable
            style={[
              styles.bottomSheet,
              { paddingBottom: Math.max(insets.bottom, 24) },
            ]}
            onPress={() => {}}
          >
            <View style={styles.sheetHandle} />
            <Text style={styles.sheetTitle}>같이 달릴 친구 초대</Text>
            <Text style={styles.sheetSubtitle}>
              {course.title} {course.distance}km · 초대받은 친구에게 알림이 가요
            </Text>

            <View style={styles.inviteList}>
              {INVITE_FRIENDS.map((friend) => {
                const isInvited = invitedIds.includes(friend.id);
                return (
                  <View key={friend.id} style={styles.inviteRow}>
                    <View style={[styles.inviteAvatar, { backgroundColor: friend.bg }]}>
                      <Text style={styles.inviteAvatarText}>{friend.initial}</Text>
                    </View>

                    <View style={styles.inviteInfo}>
                      <Text style={styles.inviteName}>{friend.name}</Text>
                      <Text style={styles.inviteSub}>{friend.sub}</Text>
                    </View>

                    <TouchableOpacity
                      style={[
                        styles.inviteBtn,
                        isInvited && styles.inviteBtnDone,
                      ]}
                      activeOpacity={0.8}
                      onPress={() => handleToggleInvite(friend.id)}
                    >
                      <Text
                        style={[
                          styles.inviteBtnText,
                          isInvited && styles.inviteBtnTextDone,
                        ]}
                      >
                        {isInvited ? '초대됨' : '초대'}
                      </Text>
                    </TouchableOpacity>
                  </View>
                );
              })}
            </View>
          </Pressable>
        </Pressable>
      </Modal>

      {toastText && (
        <Animated.View
          style={[
            styles.toastContainer,
            { bottom: Math.max(insets.bottom, 16) + 72, opacity: toastOpacity },
          ]}
        >
          <Feather name="check" size={18} color={Palette.accent} />
          <Text style={styles.toastText}>{toastText}</Text>
        </Animated.View>
      )}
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
  circleHeaderBtn: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: Palette.surface,
    borderWidth: 1,
    borderColor: Palette.border,
    alignItems: 'center',
    justifyContent: 'center',
  },
  headerTitle: {
    fontSize: 18,
    fontWeight: '900',
    color: Palette.ink,
  },
  content: {
    paddingHorizontal: 20,
    paddingTop: 8,
  },
  mapContainer: {
    height: 215,
    borderRadius: 24,
    overflow: 'hidden',
    marginBottom: 18,
    position: 'relative',
  },
  mapBadge: {
    position: 'absolute',
    top: 14,
    left: 14,
    backgroundColor: Palette.surface,
    paddingHorizontal: 14,
    paddingVertical: 7,
    borderRadius: 999,
  },
  mapBadgeText: {
    fontSize: 12,
    fontWeight: '800',
    color: Palette.ink,
  },
  metaBadgeRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginBottom: 10,
  },
  levelPill: {
    backgroundColor: Palette.beginnerBg,
    paddingHorizontal: 11,
    paddingVertical: 4,
    borderRadius: 999,
  },
  levelPillText: {
    fontSize: 12,
    fontWeight: '800',
    color: Palette.beginnerText,
  },
  ratingPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: '#EDEEF2',
    paddingHorizontal: 11,
    paddingVertical: 4,
    borderRadius: 999,
  },
  starIcon: {
    fontSize: 12,
    color: '#F59E0B',
  },
  ratingText: {
    fontSize: 12,
    fontWeight: '700',
    color: Palette.ink,
  },
  courseTitle: {
    fontSize: 28,
    fontWeight: '900',
    color: Palette.ink,
    marginBottom: 6,
  },
  locationText: {
    fontSize: 14,
    color: Palette.muted,
    marginBottom: 20,
  },
  metricRow: {
    flexDirection: 'row',
    gap: 10,
    marginBottom: 16,
  },
  metricCard: {
    flex: 1,
    backgroundColor: Palette.surface,
    borderRadius: 18,
    paddingVertical: 16,
    paddingHorizontal: 16,
    borderWidth: 1,
    borderColor: Palette.border,
  },
  metricLabel: {
    fontSize: 12,
    color: Palette.subText,
    marginBottom: 8,
  },
  metricValue: {
    fontSize: 24,
    fontWeight: '900',
    color: Palette.ink,
  },
  metricUnit: {
    fontSize: 14,
    fontWeight: '600',
    color: Palette.muted,
  },
  sectionCard: {
    backgroundColor: Palette.surface,
    borderRadius: 22,
    padding: 20,
    borderWidth: 1,
    borderColor: Palette.border,
    marginBottom: 14,
  },
  sectionTitle: {
    fontSize: 17,
    fontWeight: '900',
    color: Palette.ink,
    marginBottom: 14,
  },
  chipWrap: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    marginBottom: 16,
  },
  featureChip: {
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: Palette.border,
    backgroundColor: Palette.surface,
  },
  featureChipText: {
    fontSize: 13,
    fontWeight: '600',
    color: Palette.ink,
  },
  tipBanner: {
    backgroundColor: Palette.tipBg,
    borderRadius: 14,
    paddingVertical: 13,
    paddingHorizontal: 16,
  },
  tipBannerText: {
    fontSize: 13,
    fontWeight: '700',
    color: Palette.ink,
  },
  friendSummaryRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  avatarStack: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  stackAvatar: {
    width: 34,
    height: 34,
    borderRadius: 17,
    borderWidth: 2,
    borderColor: Palette.surface,
    alignItems: 'center',
    justifyContent: 'center',
  },
  stackAvatarText: {
    fontSize: 12,
    fontWeight: '800',
    color: Palette.ink,
  },
  friendSummaryMid: {
    flex: 1,
  },
  friendSummaryTitle: {
    fontSize: 14,
    fontWeight: '800',
    color: Palette.ink,
    lineHeight: 19,
  },
  friendSummarySub: {
    fontSize: 12,
    color: Palette.subText,
    marginTop: 2,
  },
  compareBtn: {
    backgroundColor: Palette.ink,
    paddingHorizontal: 15,
    paddingVertical: 11,
    borderRadius: 999,
  },
  compareBtnText: {
    fontSize: 13,
    fontWeight: '800',
    color: Palette.surface,
  },
  reviewHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 16,
  },
  moreReviewsBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 2,
  },
  moreReviewsText: {
    fontSize: 13,
    fontWeight: '700',
    color: Palette.muted,
  },
  previewReviewRow: {
    flexDirection: 'row',
    gap: 12,
  },
  previewAvatar: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: '#EAE2F8',
    alignItems: 'center',
    justifyContent: 'center',
  },
  previewAvatarText: {
    fontSize: 14,
    fontWeight: '800',
    color: Palette.ink,
  },
  previewBody: {
    flex: 1,
  },
  previewMeta: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginBottom: 5,
  },
  previewName: {
    fontSize: 14,
    fontWeight: '800',
    color: Palette.ink,
  },
  previewBadge: {
    backgroundColor: '#EDEEF2',
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 999,
  },
  previewBadgeText: {
    fontSize: 11,
    fontWeight: '700',
    color: Palette.muted,
  },
  previewTime: {
    fontSize: 12,
    color: Palette.subText,
  },
  previewComment: {
    fontSize: 13,
    color: '#374151',
    lineHeight: 19,
  },
  bottomBar: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    flexDirection: 'row',
    gap: 10,
    paddingHorizontal: 20,
    paddingTop: 12,
    backgroundColor: Palette.surface,
    borderTopWidth: 1,
    borderTopColor: Palette.border,
  },
  togetherBtn: {
    flex: 0.9,
    height: 54,
    borderRadius: 16,
    backgroundColor: Palette.ink,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  togetherBtnText: {
    fontSize: 15,
    fontWeight: '800',
    color: Palette.surface,
  },
  runBtn: {
    flex: 1.3,
    height: 54,
    borderRadius: 16,
    backgroundColor: Palette.accent,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  runBtnText: {
    fontSize: 15,
    fontWeight: '900',
    color: Palette.ink,
  },
  modalBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.42)',
    justifyContent: 'flex-end',
  },
  bottomSheet: {
    backgroundColor: Palette.surface,
    borderTopLeftRadius: 28,
    borderTopRightRadius: 28,
    paddingHorizontal: 24,
    paddingTop: 12,
  },
  sheetHandle: {
    width: 40,
    height: 4,
    borderRadius: 2,
    backgroundColor: '#E5E7EB',
    alignSelf: 'center',
    marginBottom: 18,
  },
  sheetTitle: {
    fontSize: 22,
    fontWeight: '900',
    color: Palette.ink,
    marginBottom: 6,
  },
  sheetSubtitle: {
    fontSize: 14,
    color: Palette.muted,
    marginBottom: 20,
  },
  inviteList: {
    gap: 16,
  },
  inviteRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
  },
  inviteAvatar: {
    width: 44,
    height: 44,
    borderRadius: 22,
    alignItems: 'center',
    justifyContent: 'center',
  },
  inviteAvatarText: {
    fontSize: 16,
    fontWeight: '800',
    color: Palette.ink,
  },
  inviteInfo: {
    flex: 1,
  },
  inviteName: {
    fontSize: 16,
    fontWeight: '800',
    color: Palette.ink,
    marginBottom: 2,
  },
  inviteSub: {
    fontSize: 13,
    color: Palette.subText,
  },
  inviteBtn: {
    backgroundColor: Palette.ink,
    paddingHorizontal: 18,
    paddingVertical: 10,
    borderRadius: 999,
  },
  inviteBtnDone: {
    backgroundColor: '#EDEEF2',
  },
  inviteBtnText: {
    fontSize: 13,
    fontWeight: '800',
    color: Palette.surface,
  },
  inviteBtnTextDone: {
    color: Palette.muted,
  },
  toastContainer: {
    position: 'absolute',
    left: 20,
    right: 20,
    height: 52,
    borderRadius: 16,
    backgroundColor: Palette.ink,
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 20,
    gap: 12,
  },
  toastText: {
    fontSize: 15,
    fontWeight: '700',
    color: Palette.surface,
  },
});