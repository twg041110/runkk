/**
 * 내가 쓴 글 (Figma: 내가 쓴 글, 내가 쓴 글 · 인기순)
 *
 * 서버 연결: GET /api/posts/me (최신순으로 와요. 인기순은 받은 글을 앱에서 좋아요 순으로 다시 줄 세워요)
 * 앱에서 줄 세우려면 다 있어야 해서, 50개(서버가 한 번에 주는 최대)까지 한 번에 받아요.
 */
import { useState } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';

import { useTabBarSpace } from '@/components/common/tab-bar-space';
import { Chips, PostPages, SearchButton, TopBar, WriteFab } from '@/components/community/parts';
import { Palette } from '@/constants/theme';
import { usePostPages } from '@/hooks/use-posts';

const SORTS = [
  { key: 'latest' as const, label: '최신순' },
  { key: 'popular' as const, label: '인기순' },
];

export default function MyPostsScreen() {
  const tabSpace = useTabBarSpace(); // 떠 있는 하단 탭 바에 가려지지 않게 아래에 비워 둘 높이
  const [sort, setSort] = useState<'latest' | 'popular'>('latest');
  const list = usePostPages('/api/posts/me', 50);
  // 인기순: 좋아요 많은 글부터 (같으면 서버가 준 순서 = 최신순)
  const posts = list.posts && sort === 'popular' ? [...list.posts].sort((a, b) => b.likes - a.likes) : list.posts;

  return (
    <View style={styles.screen}>
      <TopBar title="내가 쓴 글" right={<SearchButton />} />
      <ScrollView contentContainerStyle={[styles.content, { paddingBottom: 96 + tabSpace }]}>
        <Chips options={SORTS} value={sort} onChange={setSort} />
        <PostPages list={{ ...list, posts }} showBoard empty="아직 쓴 글이 없어요" />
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
