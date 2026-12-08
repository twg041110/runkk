/**
 * 게시판 글 목록 (Figma: 게시판 글 목록 / 자유 · 러닝 팁 · 장비 · 부상, 각각 최신순 · 인기순)
 * 주소의 [board] 자리에 FREE · TIP · GEAR · INJURY · COURSE_REVIEW · CREW_RECRUIT가 와요.
 *
 * 인기순을 고르면 오른쪽에 기간 드롭다운(이번 주 · 전체)이 생겨요. 처음엔 이번 주예요.
 *
 * 서버 연결: GET /api/posts?board=FREE&sort=latest|popular (인기순은 &period=week|all) (20개씩, 아래 "더 보기")
 */
import { useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';

import { useTabBarSpace } from '@/components/common/tab-bar-space';
import { Chips, Dropdown, PostPages, SearchButton, TopBar, WriteFab } from '@/components/community/parts';
import { findBoard } from '@/constants/community';
import { Palette } from '@/constants/theme';
import { usePostPages } from '@/hooks/use-posts';

const SORTS = [
  { key: 'latest' as const, label: '최신순' },
  { key: 'popular' as const, label: '인기순' },
];
const PERIODS = [
  { key: 'week' as const, label: '이번 주' },
  { key: 'all' as const, label: '전체' },
];

export default function BoardScreen() {
  const tabSpace = useTabBarSpace(); // 떠 있는 하단 탭 바에 가려지지 않게 아래에 비워 둘 높이
  const { board } = useLocalSearchParams<{ board: string }>();
  const info = findBoard(board);
  const [sort, setSort] = useState<'latest' | 'popular'>('latest');
  const [period, setPeriod] = useState<'week' | 'all'>('week'); // 인기순일 때만 써요
  const list = usePostPages(`/api/posts?board=${board}&sort=${sort}${sort === 'popular' ? `&period=${period}` : ''}`);

  return (
    <View style={styles.screen}>
      <TopBar title={`${info?.name ?? ''} 게시판`} right={<SearchButton />} />
      <ScrollView contentContainerStyle={[styles.content, { paddingBottom: 96 + tabSpace }]}>
        <View style={styles.filters}>
          <Chips options={SORTS} value={sort} onChange={setSort} />
          {sort === 'popular' && <Dropdown options={PERIODS} value={period} onChange={setPeriod} />}
        </View>
        <PostPages list={list} empty={sort === 'popular' && period === 'week' ? '이번 주에 올라온 글이 없어요' : undefined} />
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
  filters: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  content: {
    gap: 16,
    paddingTop: 8,
    paddingHorizontal: 20,
    paddingBottom: 96,
  },
});
