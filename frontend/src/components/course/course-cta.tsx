/**
 * 코스 화면 아래에 떠 있는 버튼 2개 (Figma: 저장한 코스 - 코스 상세 · 코스 추천 - 코스 후기)
 * - [친구와 함께] → 친구 초대 시트 (components/course/friend-invite-sheet.tsx)
 * - [이 코스로 달리기] → 러닝 코스 상세 (러닝 상태는 run/ 화면 묶음 안에서만 쓸 수 있어서 거기로 이어 가요)
 * 쓰는 곳: 저장한 코스 상세(app/saved-courses/[id].tsx), 코스 후기(app/course-reviews/[id].tsx)
 */
import { router } from 'expo-router';
import { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { FriendsIcon, PlayIcon } from '@/components/common/icons';
import { FriendInviteSheet } from '@/components/course/friend-invite-sheet';
import { Palette } from '@/constants/theme';
import type { Course } from '@/lib/courses';

export function CourseCta({ course }: { course: Course }) {
  const insets = useSafeAreaInsets();
  const [inviteOpen, setInviteOpen] = useState(false); // 친구와 함께 시트

  return (
    <>
      <View style={[styles.cta, { paddingBottom: insets.bottom + 16 }]}>
        <Pressable style={[styles.ctaButton, styles.ctaDark]} onPress={() => setInviteOpen(true)} accessibilityRole="button">
          <FriendsIcon color="#FFFFFF" size={20} />
          <Text style={styles.ctaDarkLabel}>친구와 함께</Text>
        </Pressable>
        {/* 경로 없이 등록한 코스는 따라 달릴 길이 없어서 달리기 버튼을 숨겨요 */}
        {course.route.length >= 2 && (
        <Pressable
          style={[styles.ctaButton, styles.ctaMain]}
          onPress={() => router.push({ pathname: '/run/course-detail', params: { id: String(course.id) } })}
          accessibilityRole="button">
          <PlayIcon color={Palette.ink} size={16} />
          <Text style={styles.ctaMainLabel}>이 코스로 달리기</Text>
        </Pressable>
        )}
      </View>
      <FriendInviteSheet
        visible={inviteOpen}
        onClose={() => setInviteOpen(false)}
        course={{ id: course.id, name: course.name, distanceKm: (course.distanceM / 1000).toFixed(1), startPlace: course.place }}
      />
    </>
  );
}

// Figma 크기 · 색 그대로
const styles = StyleSheet.create({
  cta: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    flexDirection: 'row',
    gap: 10,
    paddingTop: 12,
    paddingHorizontal: 20,
    borderTopWidth: 1,
    borderTopColor: Palette.border,
    backgroundColor: '#FFFFFF',
  },
  ctaButton: {
    height: 54,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    borderRadius: 16,
  },
  ctaDark: {
    paddingHorizontal: 18,
    backgroundColor: Palette.ink,
  },
  ctaDarkLabel: {
    fontSize: 15,
    fontWeight: '700',
    color: '#FFFFFF',
  },
  ctaMain: {
    flex: 1,
    gap: 8,
    backgroundColor: Palette.accent,
  },
  ctaMainLabel: {
    fontSize: 15,
    fontWeight: '700',
    color: Palette.ink,
  },
});
