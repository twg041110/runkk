/**
 * 내가 쓴 글 (Figma: 내가 쓴 글, 내가 쓴 글 · 인기순)
 *
 * TODO(API): GET /api/posts/me
 */
import { useState } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';

import { Chips, PostList, SearchButton, TopBar, WriteFab } from '@/components/community/parts';
import { POSTS, sortPosts } from '@/constants/community';
import { Palette } from '@/constants/theme';

const SORTS = [
  { key: 'latest' as const, label: '최신순' },
  { key: 'popular' as const, label: '인기순' },
];

export default function MyPostsScreen() {
  const [sort, setSort] = useState<'latest' | 'popular'>('latest');
  const posts = sortPosts(
    POSTS.filter((p) => p.mine),
    sort,
  );

  return (
    <View style={styles.screen}>
      <TopBar title="내가 쓴 글" right={<SearchButton />} />
      <ScrollView contentContainerStyle={styles.content}>
        <Chips options={SORTS} value={sort} onChange={setSort} />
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
