/**
 * HOT 게시글 (Figma: 게시판 글 목록 / HOT)
 * 모든 게시판에서 좋아요가 많은 글 10개. 오늘 · 이번 주(월요일부터) · 전체로 기간을 골라요.
 * 좋아요 10개 이상(HOT_MIN_LIKES)인 글만 보여 줘요. 서버가 좋아요 많은 순서로 주니까, 받은 10개 중 기준 넘는 글만 남기면 돼요.
 *
 * 서버 연결: GET /api/posts?sort=popular&period=today|week|all&size=10
 */
import { useState } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';

import { useTabBarSpace } from '@/components/common/tab-bar-space';
import { Chips, PostPages, SearchButton, TopBar, WriteFab } from '@/components/community/parts';
import { HOT_MIN_LIKES } from '@/constants/community';
import { Palette } from '@/constants/theme';
import { usePostPages } from '@/hooks/use-posts';

const PERIODS = [
  { key: 'today' as const, label: '오늘' },
  { key: 'week' as const, label: '이번 주' },
  { key: 'all' as const, label: '전체' },
];

export default function HotScreen() {
  const tabSpace = useTabBarSpace(); // 떠 있는 하단 탭 바에 가려지지 않게 아래에 비워 둘 높이
  const [period, setPeriod] = useState<'today' | 'week' | 'all'>('today');
  const list = usePostPages(`/api/posts?sort=popular&period=${period}`, 10);
  const posts = list.posts?.filter((p) => p.likes >= HOT_MIN_LIKES);
  const when = period === 'today' ? '오늘 ' : period === 'week' ? '이번 주에 ' : '';

  return (
    <View style={styles.screen}>
      <TopBar title="HOT 게시글" right={<SearchButton />} />
      <ScrollView contentContainerStyle={[styles.content, { paddingBottom: 96 + tabSpace }]}>
        <Chips options={PERIODS} value={period} onChange={setPeriod} />
        {/* HOT은 10개까지만 보여 줘요 ("더 보기" 없음) */}
        <PostPages list={{ ...list, posts, hasNext: false }} showBoard empty={`${when}좋아요 ${HOT_MIN_LIKES}개 이상 받은 글이 아직 없어요`} />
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
