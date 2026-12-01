/**
 * HOT 게시글 (Figma: 게시판 글 목록 / HOT)
 * 모든 게시판에서 좋아요가 많은 글. 오늘 · 이번 주 · 전체로 기간을 골라요.
 *
 * TODO(API): 서버에 기간별 인기 글 API가 아직 없어요 (지금은 GET /api/posts?sort=popular 만 있음).
 */
import { useState } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';

import { Chips, PostList, SearchButton, TopBar, WriteFab } from '@/components/community/parts';
import { POSTS, sortPosts } from '@/constants/community';
import { Palette } from '@/constants/theme';

const PERIODS = [
  { key: 'today' as const, label: '오늘', maxMinutes: 24 * 60 },
  { key: 'week' as const, label: '이번 주', maxMinutes: 7 * 24 * 60 },
  { key: 'all' as const, label: '전체', maxMinutes: Infinity },
];

export default function HotScreen() {
  const [period, setPeriod] = useState<'today' | 'week' | 'all'>('today');
  const max = PERIODS.find((p) => p.key === period)!.maxMinutes;
  const posts = sortPosts(
    POSTS.filter((p) => p.minutesAgo <= max),
    'popular',
  ).slice(0, 10);

  return (
    <View style={styles.screen}>
      <TopBar title="HOT 게시글" right={<SearchButton />} />
      <ScrollView contentContainerStyle={styles.content}>
        <Chips options={PERIODS} value={period} onChange={setPeriod} />
        <PostList posts={posts} showBoard />
      </ScrollView>
      <WriteFab />
    </View>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: Palette.background,
  },
  content: {
    gap: 16,
    paddingTop: 8,
    paddingHorizontal: 20,
    paddingBottom: 96,
  },
});
