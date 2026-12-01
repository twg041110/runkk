import React, { useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  Modal,
  Pressable,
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

interface CourseReviewItem {
  id: string;
  initial: string;
  avatarBg: string;
  name: string;
  badge: string;
  timeAgo: string;
  rating: number;
  orderIndex: number;
  content: string;
}

const REVIEWS_DATA: CourseReviewItem[] = [
  {
    id: 'rev-1',
    initial: '하',
    avatarBg: '#EAE2F8',
    name: '하은',
    badge: '초급 러너',
    timeAgo: '4일 전',
    rating: 5,
    orderIndex: 1,
    content: '저녁 7시쯤 뛰었는데 가로등이 많아서 안심됐어요. 처음 5km 도전하기 딱 좋아요!',
  },
  {
    id: 'rev-2',
    initial: '도',
    avatarBg: '#DCF3DE',
    name: '도윤',
    badge: '중급 러너',
    timeAgo: '1주 전',
    rating: 4,
    orderIndex: 2,
    content: '주말 오전엔 자전거가 많아서 평일 추천합니다. 화장실 위치 표시 정확해요.',
  },
  {
    id: 'rev-3',
    initial: '지',
    avatarBg: '#D9FA4B',
    name: '지현',
    badge: '친구',
    timeAgo: '1주 전',
    rating: 5,
    orderIndex: 3,
    content: '바람 없는 날 기록 내기 좋아요. 27분대 찍었어요!',
  },
  {
    id: 'rev-4',
    initial: '서',
    avatarBg: '#DCE8F8',
    name: '서준',
    badge: '초급 러너',
    timeAgo: '2주 전',
    rating: 5,
    orderIndex: 4,
    content: '평지라 페이스 유지 연습하기 좋아요. 급수대가 2곳 있어서 여름에도 괜찮았어요.',
  },
  {
    id: 'rev-5',
    initial: '민',
    avatarBg: '#FDE8D7',
    name: '민지',
    badge: '상급 러너',
    timeAgo: '3주 전',
    rating: 4,
    orderIndex: 5,
    content: '인터벌 훈련 코스로 자주 써요. 마포대교 아래 구간은 사람이 많으니 조심하세요.',
  },
];

const RATING_BARS = [
  { star: 5, count: 172, percent: 81 },
  { star: 4, count: 31, percent: 15 },
  { star: 3, count: 7, percent: 4 },
  { star: 2, count: 2, percent: 2 },
  { star: 1, count: 1, percent: 1 },
];

const INVITE_FRIENDS = [
  { id: 'f1', initial: '지', name: '지현', sub: '이 코스 최고 27:40', bg: '#D9FA4B' },
  { id: 'f2', initial: '민', name: '민수', sub: '최근 러닝 · 오늘', bg: '#FDE8D7' },
  { id: 'f3', initial: '서', name: '서연', sub: '최근 러닝 · 2일 전', bg: '#DCE8F8' },
  { id: 'f4', initial: '하', name: '하은', sub: '최근 러닝 · 3일 전', bg: '#EAE2F8' },
  { id: 'f5', initial: '도', name: '도윤', sub: '최근 러닝 · 어제', bg: '#DCF3DE' },
  { id: 'f6', initial: '준', name: '준호', sub: '최근 러닝 · 2주 전', bg: '#FADBD8' },
];

export default function CourseReviewsScreen() {
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const params = useLocalSearchParams<{
    courseTitle?: string;
    courseDistance?: string;
    rating?: string;
    reviewCount?: string;
  }>();

  const courseTitle = params.courseTitle || '여의도 한바퀴';
  const courseDistance = params.courseDistance || '4.8';
  const rating = params.rating || '4.8';
  const reviewCount = params.reviewCount || '213';

  const [sortType, setSortType] = useState<'latest' | 'high' | 'low'>('latest');
  const [inviteModalVisible, setInviteModalVisible] = useState(false);
  const [invitedIds, setInvitedIds] = useState<string[]>([]);

  const sortedReviews = [...REVIEWS_DATA].sort((a, b) => {
    if (sortType === 'high') return b.rating - a.rating || a.orderIndex - b.orderIndex;
    if (sortType === 'low') return a.rating - b.rating || a.orderIndex - b.orderIndex;
    return a.orderIndex - b.orderIndex;
  });

  const handleToggleInvite = (id: string) => {
    setInvitedIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  };

  const handleStartCourseRun = () => {
    router.push({
      pathname: '/countdown' as any,
      params: {
        modeTitle: `${courseTitle} · ${courseDistance}km`,
      },
    });
  };

  return (
    <View style={[styles.screen, { paddingTop: insets.top }]}>
      {/* 상단 원형 뒤로가기 버튼 + 타이틀 */}
      <View style={styles.header}>
        <TouchableOpacity style={styles.circleHeaderBtn} onPress={() => router.back()}>
          <Feather name="chevron-left" size={24} color={Palette.ink} />
        </TouchableOpacity>
        <Text style={styles.headerTitle}>코스 후기</Text>
        <View style={styles.circleHeaderBtnSpacer} />
      </View>

      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.content}>
        {/* 평점 요약 카드 */}
        <View style={styles.summaryCard}>
          <View style={styles.scoreLeft}>
            <Text style={styles.bigScore}>{rating}</Text>
            <View style={styles.starsRow}>
              {[1, 2, 3, 4, 5].map((n) => (
                <Text key={n} style={styles.limeStar}>
                  ★
                </Text>
              ))}
            </View>
            <Text style={styles.totalReviewCount}>후기 {reviewCount}개</Text>
          </View>

          <View style={styles.barsRight}>
            {RATING_BARS.map((item) => (
              <View key={item.star} style={styles.barRow}>
                <Text style={styles.starNum}>{item.star}</Text>
                <View style={styles.barTrack}>
                  <View style={[styles.barFill, { width: `${item.percent}%` }]} />
                </View>
                <Text style={styles.barCount}>{item.count}</Text>
              </View>
            ))}
          </View>
        </View>

        {/* 정렬 필터 칩 */}
        <View style={styles.filterRow}>
          <TouchableOpacity
            style={[styles.filterChip, sortType === 'latest' && styles.filterChipActive]}
            onPress={() => setSortType('latest')}
          >
            <Text
              style={[
                styles.filterChipText,
                sortType === 'latest' && styles.filterChipTextActive,
              ]}
            >
              최신순
            </Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={[styles.filterChip, sortType === 'high' && styles.filterChipActive]}
            onPress={() => setSortType('high')}
          >
            <Text
              style={[
                styles.filterChipText,
                sortType === 'high' && styles.filterChipTextActive,
              ]}
            >
              별점 높은순
            </Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={[styles.filterChip, sortType === 'low' && styles.filterChipActive]}
            onPress={() => setSortType('low')}
          >
            <Text
              style={[
                styles.filterChipText,
                sortType === 'low' && styles.filterChipTextActive,
              ]}
            >
              별점 낮은순
            </Text>
          </TouchableOpacity>
        </View>

        {/* 후기 목록 카드 */}
        <View style={styles.reviewsCard}>
          {sortedReviews.map((rev, idx) => (
            <View
              key={rev.id}
              style={[
                styles.reviewItem,
                idx < sortedReviews.length - 1 && styles.reviewItemBorder,
              ]}
            >
              <View style={[styles.avatarCircle, { backgroundColor: rev.avatarBg }]}>
                <Text style={styles.avatarInitial}>{rev.initial}</Text>
              </View>

              <View style={styles.reviewBody}>
                <View style={styles.reviewMetaRow}>
                  <Text style={styles.reviewerName}>{rev.name}</Text>
                  <View style={styles.runnerBadge}>
                    <Text style={styles.runnerBadgeText}>{rev.badge}</Text>
                  </View>
                  <Text style={styles.timeAgoText}>{rev.timeAgo}</Text>
                </View>
                <Text style={styles.reviewContent}>{rev.content}</Text>
              </View>
            </View>
          ))}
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
              {courseTitle} {courseDistance}km · 초대받은 친구에게 알림이 가요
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
  circleHeaderBtnSpacer: {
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
    paddingTop: 8,
  },
  summaryCard: {
    backgroundColor: Palette.surface,
    borderRadius: 24,
    padding: 22,
    borderWidth: 1,
    borderColor: Palette.border,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 22,
    marginBottom: 16,
  },
  scoreLeft: {
    alignItems: 'center',
    width: 92,
  },
  bigScore: {
    fontSize: 44,
    fontWeight: '900',
    color: Palette.ink,
    lineHeight: 50,
  },
  starsRow: {
    flexDirection: 'row',
    gap: 2,
    marginVertical: 4,
  },
  limeStar: {
    fontSize: 15,
    color: '#D9FA4B',
    textShadowColor: Palette.ink,
    textShadowOffset: { width: 0, height: 0 },
    textShadowRadius: 1.5,
  },
  totalReviewCount: {
    fontSize: 12,
    fontWeight: '600',
    color: Palette.subText,
  },
  barsRight: {
    flex: 1,
    gap: 7,
  },
  barRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  starNum: {
    width: 12,
    fontSize: 12,
    fontWeight: '700',
    color: Palette.muted,
    textAlign: 'center',
  },
  barTrack: {
    flex: 1,
    height: 6,
    borderRadius: 3,
    backgroundColor: '#EDEEF2',
    overflow: 'hidden',
  },
  barFill: {
    height: '100%',
    borderRadius: 3,
    backgroundColor: Palette.ink,
  },
  barCount: {
    width: 26,
    fontSize: 12,
    color: Palette.subText,
    textAlign: 'right',
  },
  filterRow: {
    flexDirection: 'row',
    gap: 8,
    marginBottom: 16,
  },
  filterChip: {
    paddingHorizontal: 16,
    paddingVertical: 9,
    borderRadius: 999,
    backgroundColor: Palette.surface,
    borderWidth: 1,
    borderColor: Palette.border,
  },
  filterChipActive: {
    backgroundColor: Palette.ink,
    borderColor: Palette.ink,
  },
  filterChipText: {
    fontSize: 13,
    fontWeight: '700',
    color: Palette.muted,
  },
  filterChipTextActive: {
    color: Palette.surface,
  },
  reviewsCard: {
    backgroundColor: Palette.surface,
    borderRadius: 24,
    paddingHorizontal: 20,
    paddingVertical: 8,
    borderWidth: 1,
    borderColor: Palette.border,
  },
  reviewItem: {
    flexDirection: 'row',
    paddingVertical: 18,
    gap: 14,
  },
  reviewItemBorder: {
    borderBottomWidth: 1,
    borderBottomColor: '#F1F2F4',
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
    fontWeight: '800',
    color: Palette.ink,
  },
  reviewBody: {
    flex: 1,
  },
  reviewMetaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
    marginBottom: 6,
  },
  reviewerName: {
    fontSize: 15,
    fontWeight: '800',
    color: Palette.ink,
  },
  runnerBadge: {
    backgroundColor: '#EDEEF2',
    paddingHorizontal: 9,
    paddingVertical: 3,
    borderRadius: 999,
  },
  runnerBadgeText: {
    fontSize: 11,
    fontWeight: '700',
    color: Palette.muted,
  },
  timeAgoText: {
    fontSize: 12,
    color: Palette.subText,
  },
  reviewContent: {
    fontSize: 14,
    color: '#374151',
    lineHeight: 20,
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
});