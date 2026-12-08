/**
 * 내가 쓴 글 — 내 정보 → "내가 쓴 글"로 들어와요 (주소: /my-posts)
 *
 * 커뮤니티의 내가 쓴 글((tabs)/community/mine.tsx)과 같은 목록 · 같은 모양이에요.
 * 그쪽은 탭 안이라 아래에 탭 바와 글쓰기 버튼이 있고, 여기는 내 정보에서 연 전체 화면이라 목록만 보여 줘요.
 *
 * 서버 연결: GET /api/posts/me (최신순으로 와요. 인기순은 받은 글을 앱에서 좋아요 순으로 다시 줄 세워요)
 */
import { useState } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Chips, PostPages, TopBar } from '@/components/community/parts';
import { Palette } from '@/constants/theme';
import { usePostPages } from '@/hooks/use-posts';

const SORTS = [
  { key: 'latest' as const, label: '최신순' },
  { key: 'popular' as const, label: '인기순' },
];

export default function MyPostsScreen() {
  const insets = useSafeAreaInsets();
  const [sort, setSort] = useState<'latest' | 'popular'>('latest');
  const list = usePostPages('/api/posts/me', 50);
  // 인기순: 좋아요 많은 글부터 (같으면 서버가 준 순서 = 최신순)
  const posts = list.posts && sort === 'popular' ? [...list.posts].sort((a, b) => b.likes - a.likes) : list.posts;

  return (
    <View style={styles.screen}>
      <TopBar title="내가 쓴 글" />
      {/* 아래는 폰의 내비게이션 바만큼 더 띄워서 마지막 글이 가려지지 않게 해요 */}
      <ScrollView contentContainerStyle={[styles.content, { paddingBottom: 32 + insets.bottom }]}>
        <Chips options={SORTS} value={sort} onChange={setSort} />
        <PostPages list={{ ...list, posts }} showBoard empty="아직 쓴 글이 없어요" />
      </ScrollView>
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
  },
});
