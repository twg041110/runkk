/**
 * 검색 (Figma: 검색)
 *
 * - 검색어를 넣고 키보드의 검색(완료)을 누르면 제목 · 내용에 그 말이 들어간 글을 보여 줘요
 * - 검색어가 비어 있으면: 최근 검색어(하나씩 · 전체 삭제), 인기 검색어 순위, 게시판에서 찾기
 * - 검색어를 넣으면 검색창 오른쪽 끝에 회색 X가 생겨요. 누르면 검색어가 다 지워지고 첫 화면으로 돌아가요.
 *
 * 열리는 모션 (두 단계)
 *   ① 누른 돋보기 자리(주소의 x · y · w · h)에서 검색창이 옆으로 길어지는 동안, 뒤 화면이 천천히 밝은 바탕으로 덮여요.
 *   ② 다 덮인 뒤에 검색 화면 내용이 천천히 나타나고, 그때 키보드가 올라와요.
 *   뒤로가기(< · 안드로이드 뒤로)는 같은 전환을 거꾸로: ② 내용이 천천히 사라지고 → ① 검색창이 줄어들며 바탕이 걷혀 돋보기로 돌아가요.
 *   (뒤 화면 위에 투명하게 겹쳐 여는 화면이에요: app/_layout.tsx의 search 설정, app/search/_layout.tsx)
 *
 * TODO(API): 검색 GET /api/posts?keyword=. 최근 검색어 · 인기 검색어는 서버에 아직 없어요 (지금은 예시).
 */
import { router, useFocusEffect, useLocalSearchParams } from 'expo-router';
import { useCallback, useEffect, useRef, useState, type ComponentRef } from 'react';
import { BackHandler, Keyboard, Pressable, ScrollView, StyleSheet, Text, TextInput, useWindowDimensions, View } from 'react-native';
import Animated, { Easing, interpolate, interpolateColor, useAnimatedStyle, useSharedValue, withDelay, withTiming } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { scheduleOnRN } from 'react-native-worklets';

import { ChevronLeftIcon, CloseIcon, SearchIcon } from '@/components/common/icons';
import { PostList, SEARCH_SWAP, searchMotion } from '@/components/community/parts';
import { BOARDS, POPULAR_SEARCHES, POSTS, RECENT_SEARCHES, sortPosts } from '@/constants/community';
import { Palette } from '@/constants/theme';

const EXPAND_MS = 320; // ① 검색창이 길어지며 바탕이 깔리는 시간
const REVEAL_MS = 250; // ② 내용이 나타나는 시간
// 닫을 때는 같은 전환을 거꾸로, 꽤 빠르게: ② 내용이 사라지고 → ① 검색창이 줄어들며 바탕이 걷혀요
const HIDE_MS = 90;
const CLOSE_MS = 180;
const EASE_OUT = Easing.bezier(0.33, 1, 0.68, 1); // 빠르게 시작해서 부드럽게 멈춤
const BOX_LEFT = 60; // 검색창 왼쪽 끝 (뒤로가기 버튼 12 + 40 + 간격 8)
const BOX_RIGHT = 20;
const BOX_HEIGHT = 44;
const BORDER = 1.5; // 검색창 테두리 두께

export default function SearchScreen() {
  const insets = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  // 누른 돋보기의 위치 · 크기 (없으면 모션 없이 바로 보여요)
  const params = useLocalSearchParams<{ x?: string; y?: string; w?: string; h?: string }>();
  const from = params.x ? { x: Number(params.x), y: Number(params.y), w: Number(params.w), h: Number(params.h) } : null;
  const to = { x: BOX_LEFT, y: insets.top + 8, w: width - BOX_LEFT - BOX_RIGHT, h: BOX_HEIGHT };
  const progress = searchMotion; // ① 0: 돋보기 → 1: 검색창 (+ 밝은 바탕). 누른 돋보기도 이 값을 봐요 (parts.tsx)
  const reveal = useSharedValue(from ? 0 : 1); // ② 0 → 1: 검색 화면 내용
  const inputRef = useRef<ComponentRef<typeof TextInput>>(null);

  // ①이 끝나면 ②: 내용이 나타나기 시작하면서 입력칸에 커서를 둬요 (키보드가 올라와요)
  const showContent = useCallback(() => {
    inputRef.current?.focus();
    reveal.set(withTiming(1, { duration: REVEAL_MS, easing: EASE_OUT }));
  }, [reveal]);

  const animate = from !== null;
  useEffect(() => {
    if (!animate) {
      progress.set(1);
      inputRef.current?.focus(); // 모션 없이 열린 경우
      return;
    }
    progress.set(0);
    progress.set(
      withTiming(1, { duration: EXPAND_MS, easing: EASE_OUT }, (finished) => {
        if (finished) scheduleOnRN(showContent);
      }),
    );
  }, [animate, progress, showContent]);

  // 닫기: 키보드를 내리고, 내용이 사라진 뒤 검색창이 줄어들어 돋보기로 → 이전 화면으로
  const close = useCallback(() => {
    Keyboard.dismiss();
    if (!from) return router.back();
    reveal.set(withTiming(0, { duration: HIDE_MS, easing: EASE_OUT }));
    progress.set(
      withDelay(
        HIDE_MS,
        withTiming(0, { duration: CLOSE_MS, easing: EASE_OUT }, (finished) => {
          if (finished) scheduleOnRN(router.back);
        }),
      ),
    );
  }, [from, progress, reveal]);

  useFocusEffect(
    useCallback(() => {
      const sub = BackHandler.addEventListener('hardwareBackPress', () => {
        close();
        return true;
      });
      return () => sub.remove();
    }, [close]),
  );

  const start = from ?? to;
  // 검색창: 돋보기 자리에서 옆 · 아래로 늘어나며 제자리로. 테두리와 바탕은 점점 진해져요
  const boxStyle = useAnimatedStyle(() => {
    const p = progress.get();
    // 돋보기 바꿔치기(p가 0 ~ SEARCH_SWAP) 동안은 검색창이 돋보기와 똑같은 자리 · 크기에 머물러요 (어긋난 두 돋보기가 보이지 않게).
    // 그다음부터(q) 옆으로 길어져요
    const q = interpolate(p, [SEARCH_SWAP, 1], [0, 1], 'clamp');
    return {
      left: interpolate(q, [0, 1], [start.x, to.x]),
      top: interpolate(q, [0, 1], [start.y, to.y]),
      width: interpolate(q, [0, 1], [start.w, to.w]),
      height: interpolate(q, [0, 1], [start.h, to.h]),
      // 처음엔 돋보기가 버튼 속 돋보기와 정확히 같은 자리 (테두리 두께 1.5만큼 빼요)
      paddingLeft: interpolate(q, [0, 1], [(start.w - 22) / 2 - BORDER, 16]),
      // 진짜 돋보기와 바꿔 보여요: 같은 자리라 바뀌는 게 티 나지 않아요 (parts.tsx의 SearchButton이 반대로 숨어요)
      opacity: interpolate(p, [0, SEARCH_SWAP], [0, 1], 'clamp'),
      borderColor: interpolateColor(q, [0, 1], ['rgba(28, 30, 34, 0)', Palette.ink]),
      backgroundColor: interpolateColor(q, [0, 1], ['rgba(248, 249, 250, 0)', Palette.surface]),
    };
  });
  // ① 뒤 화면을 덮는 밝은 바탕: 검색창이 길어지는 동안 천천히 깔려요
  const backdropStyle = useAnimatedStyle(() => ({ opacity: progress.get() }));
  // ② 나머지 내용(뒤로가기, 입력 글자, 검색어 목록 등): 바탕이 다 깔린 뒤 천천히 나타나요
  // (제자리에서 진해지기만 해요. 아래에서 올라오면 아이콘들이 어긋나 보여서요)
  const contentStyle = useAnimatedStyle(() => ({ opacity: reveal.get() }));
  const inputStyle = useAnimatedStyle(() => ({ opacity: reveal.get() }));
  // 돋보기 진한색 → 회색 (바꿔치기 동안은 진짜 돋보기와 같은 진한색)
  const inkIconStyle = useAnimatedStyle(() => ({ opacity: 1 - interpolate(progress.get(), [SEARCH_SWAP, 1], [0, 1], 'clamp') }));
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
      <Animated.View style={[styles.backdrop, backdropStyle]} />
      <Animated.View style={[styles.topBar, contentStyle]}>
        <Pressable style={styles.back} onPress={close} hitSlop={8} accessibilityRole="button" accessibilityLabel="뒤로가기">
          <ChevronLeftIcon color={Palette.ink} size={22} />
        </Pressable>
      </Animated.View>

      {/* 검색창 (화면 위에 떠 있고, 열릴 때 돋보기 자리에서 늘어나요) */}
      <Animated.View style={[styles.searchBox, boxStyle]}>
        <View style={styles.searchIcon}>
          <SearchIcon color={Palette.hint} size={22} />
          <Animated.View style={[StyleSheet.absoluteFill, inkIconStyle]}>
            <SearchIcon color={Palette.ink} size={22} />
          </Animated.View>
        </View>
        <Animated.View style={[styles.fill, inputStyle]}>
          <TextInput
            ref={inputRef}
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
          />
        </Animated.View>
        {/* 검색어를 지우는 회색 X (글자가 있을 때만) */}
        {query !== '' && (
          <Pressable
            style={styles.clear}
            onPress={() => {
              setQuery('');
              setSearched(''); // 첫 화면(최근 · 인기 검색어)으로
              inputRef.current?.focus();
            }}
            hitSlop={10}
            accessibilityRole="button"
            accessibilityLabel="검색어 지우기">
            <CloseIcon color={Palette.background} size={12} />
          </Pressable>
        )}
      </Animated.View>

      <Animated.View style={[styles.fill, contentStyle]}>
        <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
          {searched ? (
            <>
              <Text style={styles.sectionTitle}>
                "{searched}" 검색 결과 {results.length}개
              </Text>
              <PostList posts={results} showBoard fromSearch />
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
      </Animated.View>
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
  },
  // 뒤 화면을 덮는 바탕 (화면 자체는 투명해서 열리는 동안 뒤 화면이 비쳐요)
  backdrop: {
    ...StyleSheet.absoluteFill,
    backgroundColor: Palette.background,
  },
  fill: {
    flex: 1,
  },
  topBar: {
    flexDirection: 'row',
    alignItems: 'center',
    height: BOX_HEIGHT,
    paddingLeft: 12,
    marginBottom: 8,
  },
  back: {
    width: 40,
    height: 40,
    alignItems: 'center',
    justifyContent: 'center',
  },
  // 검색창은 위치 · 크기가 움직여서 화면 위에 따로 띄워요 (left · top · width · height는 boxStyle이 정해요)
  searchBox: {
    position: 'absolute',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingRight: 16,
    borderRadius: 16,
    borderWidth: BORDER,
    overflow: 'hidden',
  },
  searchIcon: {
    width: 22,
    height: 22,
  },
  clear: {
    width: 20,
    height: 20,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: Palette.hint,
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
