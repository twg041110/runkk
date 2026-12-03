/**
 * 게시판 글 목록 (Figma: 게시판 글 목록 / 자유 · 러닝 팁 · 장비 · 부상, 각각 최신순 · 인기순)
 * 주소의 [board] 자리에 FREE · TIP · GEAR · INJURY · COURSE_REVIEW · CREW_RECRUIT가 와요.
 *
 * 서버 연결: GET /api/posts?board=FREE&sort=latest|popular (20개씩, 아래 "더 보기")
 */
import { useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';

import { Chips, PostPages, SearchButton, TopBar, WriteFab } from '@/components/community/parts';
import { findBoard } from '@/constants/community';
import { Palette } from '@/constants/theme';
import { usePostPages } from '@/hooks/use-posts';

const SORTS = [
  { key: 'latest' as const, label: '최신순' },
  { key: 'popular' as const, label: '인기순' },
];

export default function BoardScreen() {
  const { board } = useLocalSearchParams<{ board: string }>();
  const info = findBoard(board);
  const [sort, setSort] = useState<'latest' | 'popular'>('latest');
  const list = usePostPages(`/api/posts?board=${board}&sort=${sort}`);

  return (
    <View style={styles.screen}>
      <TopBar title={`${info?.name ?? ''} 게시판`} right={<SearchButton />} />
      <ScrollView contentContainerStyle={styles.content}>
        <Chips options={SORTS} value={sort} onChange={setSort} />
        <PostPages list={list} />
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
