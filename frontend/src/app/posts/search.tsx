/**
 * 검색 (Figma: 검색)
 *
 * - 검색어를 넣고 키보드의 검색(완료)을 누르면 제목 · 내용에 그 말이 들어간 글을 보여 줘요
 * - 검색어가 비어 있으면: 최근 검색어(하나씩 · 전체 삭제), 인기 검색어 순위, 게시판에서 찾기
 *
 * TODO(API): 검색 GET /api/posts?keyword=. 최근 검색어 · 인기 검색어는 서버에 아직 없어요 (지금은 예시).
 */
import { router } from 'expo-router';
import { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { ChevronLeftIcon, CloseIcon, SearchIcon } from '@/components/common/icons';
import { PostList } from '@/components/community/parts';
import { BOARDS, POPULAR_SEARCHES, POSTS, RECENT_SEARCHES, sortPosts } from '@/constants/community';
import { Palette } from '@/constants/theme';

export default function SearchScreen() {
  const insets = useSafeAreaInsets();
  const [query, setQuery] = useState('');
  const [searched, setSearched] = useState(''); // 검색 버튼을 누른 검색어 (비어 있으면 첫 화면)
  const [recent, setRecent] = useState(RECENT_SEARCHES);

  const search = (word: string) => {
    const w = word.trim();
    if (!w) return;
    setQuery(w);
    setSearched(w);
    setRecent([w, ...recent.filter((r) => r !== w)].slice(0, 8)); // 같은 말은 맨 앞으로
  };

  const results = sortPosts(
    POSTS.filter((p) => p.title.includes(searched) || p.body.includes(searched)),
    'latest',
  );

  return (
    <View style={[styles.screen, { paddingTop: insets.top + 8 }]}>
      <View style={styles.topBar}>
        <Pressable style={styles.back} onPress={() => router.back()} hitSlop={8} accessibilityRole="button" accessibilityLabel="뒤로가기">
          <ChevronLeftIcon color={Palette.ink} size={22} />
        </Pressable>
        <View style={styles.searchBox}>
          <SearchIcon color={Palette.hint} size={20} />
          <TextInput
            style={styles.searchInput}
            value={query}
            onChangeText={(t) => {
              setQuery(t);
              if (!t) setSearched(''); // 다 지우면 첫 화면으로
            }}
            placeholder="게시글을 검색해보세요"
            placeholderTextColor={Palette.hint}
            returnKeyType="search"
            onSubmitEditing={() => search(query)}
            autoFocus
          />
        </View>
      </View>

      <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
        {searched ? (
          <>
            <Text style={styles.sectionTitle}>
              "{searched}" 검색 결과 {results.length}개
            </Text>
            <PostList posts={results} showBoard />
          </>
        ) : (
          <>
            <View style={styles.sectionHeader}>
              <Text style={styles.sectionTitle}>최근 검색어</Text>
              {recent.length > 0 && (
                <Pressable onPress={() => setRecent([])} hitSlop={8} accessibilityRole="button">
                  <Text style={styles.clearAll}>전체 삭제</Text>
                </Pressable>
              )}
            </View>
            <View style={styles.wrap}>
              {recent.length === 0 && <Text style={styles.clearAll}>최근 검색어가 없어요</Text>}
              {recent.map((r) => (
                <View key={r} style={styles.recentChip}>
                  <Pressable onPress={() => search(r)} accessibilityRole="button">
                    <Text style={styles.recentText}>{r}</Text>
                  </Pressable>
                  <Pressable onPress={() => setRecent(recent.filter((x) => x !== r))} hitSlop={8} accessibilityRole="button" accessibilityLabel={`${r} 지우기`}>
                    <CloseIcon color={Palette.hint} size={14} />
                  </Pressable>
                </View>
              ))}
            </View>

            <View style={styles.card}>
              <View style={styles.sectionHeader}>
                <Text style={styles.sectionTitle}>인기 검색어</Text>
                <Text style={styles.clearAll}>오늘 기준</Text>
              </View>
              {POPULAR_SEARCHES.map((p, i) => (
                <Pressable key={p.word} style={[styles.rankRow, i > 0 && styles.line]} onPress={() => search(p.word)} accessibilityRole="button">
                  <Text style={[styles.rank, i < 3 && styles.rankTop]}>{i + 1}</Text>
                  <Text style={styles.rankWord}>{p.word}</Text>
                  <Text style={styles.rankChange}>{changeLabel(p.change)}</Text>
                </Pressable>
              ))}
            </View>

            <Text style={styles.sectionTitle}>게시판에서 찾기</Text>
            <View style={styles.wrap}>
              {BOARDS.map((b) => (
                <Pressable
                  key={b.key}
                  style={styles.boardChip}
                  onPress={() => router.push({ pathname: '/community/board/[board]', params: { board: b.key } })}
                  accessibilityRole="button">
                  <Text style={styles.boardChipText}>{b.name}</Text>
                </Pressable>
              ))}
            </View>
          </>
        )}
      </ScrollView>
    </View>
  );
}

/** 순위 변화: ▲ 2 (올라감) / ▼ 1 (내려감) / — (그대로) / NEW */
function changeLabel(change: number | 'new') {
  if (change === 'new') return 'NEW';
  if (change > 0) return `▲ ${change}`;
  if (change < 0) return `▼ ${-change}`;
  return '—';
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: Palette.background,
  },
  topBar: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingLeft: 12,
    paddingRight: 20,
    paddingBottom: 8,
  },
  back: {
    width: 40,
    height: 40,
    alignItems: 'center',
    justifyContent: 'center',
  },
  searchBox: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    height: 44,
    paddingHorizontal: 16,
    borderRadius: 16,
    borderWidth: 1.5,
    borderColor: Palette.ink,
    backgroundColor: Palette.surface,
  },
  searchInput: {
    flex: 1,
    minWidth: 0,
    height: '100%',
    fontSize: 15,
    color: Palette.ink,
  },
  content: {
    gap: 14,
    paddingTop: 12,
    paddingHorizontal: 20,
    paddingBottom: 32,
  },
  sectionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  sectionTitle: {
    fontSize: 16,
    fontWeight: '800',
    color: Palette.ink,
  },
  clearAll: {
    fontSize: 12,
    color: Palette.muted,
  },
  wrap: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  recentChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingVertical: 8,
    paddingHorizontal: 14,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: Palette.border,
    backgroundColor: Palette.surface,
  },
  recentText: {
    fontSize: 13,
    fontWeight: '600',
    color: Palette.ink,
  },
  card: {
    gap: 4,
    padding: 16,
    borderRadius: 20,
    borderWidth: 1,
    borderColor: Palette.border,
    backgroundColor: Palette.surface,
  },
  rankRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingVertical: 12,
  },
  line: {
    borderTopWidth: 1,
    borderTopColor: Palette.border,
  },
  rank: {
    width: 24,
    height: 24,
    lineHeight: 24,
    borderRadius: 6,
    overflow: 'hidden',
    textAlign: 'center',
    fontSize: 14,
    fontWeight: '800',
    color: Palette.muted,
  },
  rankTop: {
    color: Palette.ink,
    backgroundColor: Palette.accent,
  },
  rankWord: {
    flex: 1,
    fontSize: 15,
    color: Palette.ink,
  },
  rankChange: {
    fontSize: 12,
    fontWeight: '700',
    color: Palette.muted,
  },
  boardChip: {
    paddingVertical: 8,
    paddingHorizontal: 14,
    borderRadius: 999,
    backgroundColor: Palette.ink,
  },
  boardChipText: {
    fontSize: 13,
    fontWeight: '800',
    color: Palette.accent,
  },
});
