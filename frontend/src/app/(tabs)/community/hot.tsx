/**
 * HOT 게시글 (Figma: 게시판 글 목록 / HOT)
 * 모든 게시판에서 좋아요가 많은 글 10개. 오늘 · 이번 주(월요일부터) · 전체로 기간을 골라요.
 *
 * 서버 연결: GET /api/posts?sort=popular&period=today|week|all&size=10
 */
import { useState } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';

import { Chips, PostPages, SearchButton, TopBar, WriteFab } from '@/components/community/parts';
import { Palette } from '@/constants/theme';
import { usePostPages } from '@/hooks/use-posts';

const PERIODS = [
  { key: 'today' as const, label: '오늘' },
  { key: 'week' as const, label: '이번 주' },
  { key: 'all' as const, label: '전체' },
];

export default function HotScreen() {
  const [period, setPeriod] = useState<'today' | 'week' | 'all'>('today');
  const list = usePostPages(`/api/posts?sort=popular&period=${period}`, 10);

  return (
    <View style={styles.screen}>
      <TopBar title="HOT 게시글" right={<SearchButton />} />
      <ScrollView contentContainerStyle={styles.content}>
        <Chips options={PERIODS} value={period} onChange={setPeriod} />
        {/* HOT은 10개까지만 보여 줘요 ("더 보기" 없음) */}
        <PostPages list={{ ...list, hasNext: false }} showBoard empty={period === 'today' ? '오늘 올라온 글이 없어요' : period === 'week' ? '이번 주에 올라온 글이 없어요' : undefined} />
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
