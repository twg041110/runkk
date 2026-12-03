/**
 * 커뮤니티 메인 (Figma: 4. 커뮤니티 - 커뮤니티)
 *
 * - 오른쪽 위 돋보기: 검색 (/search, 다른 커뮤니티 화면과 같은 테두리 없는 아이콘)
 * - 이번 주 챌린지 배너: 챌린지 상세 (/challenge)
 * - HOT 게시글 2개: 좋아요 10개 이상(HOT_MIN_LIKES)인 글 중 좋아요 많은 순 (제목 줄을 누르면 HOT 게시글 목록)
 * - 게시판 6개: 자유 · 러닝 팁 · 장비 · 부상 · 코스 후기 · 크루 모집 (누르면 그 게시판 글 목록). 게시판마다 가장 최근 글 제목을 보여 줘요
 * - 오른쪽 아래 + 버튼: 내가 쓴 글 · 글쓰기 메뉴
 *
 * 서버 연결: HOT GET /api/posts?sort=popular&size=2, 게시판 최근 글 GET /api/posts?board=FREE&size=1 (게시판마다)
 * 챌린지는 서버에 아직 없어서 예시예요 (constants/community.ts).
 */
import { router, useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { ChevronRightIcon, HeartIcon } from '@/components/common/icons';
import { LoadState } from '@/components/common/load-state';
import { SearchButton, WriteFab } from '@/components/community/parts';
import { BOARDS, CHALLENGE, findBoard, HOT_MIN_LIKES } from '@/constants/community';
import { Palette } from '@/constants/theme';
import { usePostPages } from '@/hooks/use-posts';
import { fetchPostPage } from '@/lib/posts';

export default function CommunityScreen() {
  const insets = useSafeAreaInsets();
  const hot = usePostPages('/api/posts?sort=popular', 2);
  // 좋아요 많은 순서로 오니까, 기준(10개)을 넘는 글만 남기면 돼요
  const hotPosts = hot.posts?.filter((p) => p.likes >= HOT_MIN_LIKES);
  // 게시판마다 가장 최근 글 제목 (게시판 key → 제목, 글이 없으면 ''). 화면에 돌아올 때마다 새로 받아요
  const [latest, setLatest] = useState<Record<string, string>>({});
  useFocusEffect(
    useCallback(() => {
      let cancelled = false;
      for (const b of BOARDS) {
        fetchPostPage(`/api/posts?board=${b.key}`, 0, 1)
          .then((page) => !cancelled && setLatest((old) => ({ ...old, [b.key]: page.content[0]?.title ?? '' })))
          .catch(() => {}); // 못 받으면 제목 줄만 비워 둬요 (HOT 쪽에서 오류를 보여 줘요)
      }
      return () => {
        cancelled = true;
      };
    }, []),
  );

  return (
    <View style={styles.screen}>
      <ScrollView contentContainerStyle={[styles.content, { paddingTop: insets.top + 16 }]}>
        <View style={styles.header}>
          <View style={styles.headerText}>
            <Text style={styles.title} accessibilityRole="header">
              커뮤니티
            </Text>
          </View>
          <SearchButton />
        </View>

        {/* 이번 주 챌린지 배너 */}
        <Pressable style={styles.challenge} onPress={() => router.push('/challenge')} accessibilityRole="button" accessibilityLabel="이번 주 챌린지">
          <View style={styles.challengeText}>
            <Text style={styles.challengeLabel}>이번 주 챌린지</Text>
            <Text style={styles.challengeTitle} numberOfLines={1}>
              {CHALLENGE.title}
            </Text>
          </View>
          <Text style={styles.dDay}>D-{CHALLENGE.dDay}</Text>
        </Pressable>

        {/* HOT 게시글 */}
        <View style={styles.card}>
          <Pressable style={styles.cardHeader} onPress={() => router.push('/community/hot')} accessibilityRole="button" accessibilityLabel="HOT 게시글 전체 보기">
            <Text style={styles.cardTitle}>HOT 게시글</Text>
            <ChevronRightIcon color={Palette.hint} size={18} />
          </Pressable>
          {!hot.posts && <LoadState error={hot.error} onRetry={hot.retry} />}
          {hotPosts?.length === 0 && <Text style={styles.hotEmpty}>좋아요 {HOT_MIN_LIKES}개 이상 받은 글이 아직 없어요</Text>}
          {hotPosts?.map((p, i) => (
            <Pressable
              key={p.id}
              style={[styles.hotRow, i > 0 && styles.line]}
              onPress={() => router.push({ pathname: '/posts/[id]', params: { id: String(p.id) } })}
              accessibilityRole="button"
              accessibilityLabel={p.title}>
              {/* Figma처럼 자유 게시판은 "자유", 나머지는 한 글자(팁 · 장 · 부 · 코 · 크) */}
              <Text style={styles.hotBadge}>{p.board === 'FREE' ? '자유' : findBoard(p.board)?.short}</Text>
              <Text style={styles.hotTitle} numberOfLines={1}>
                {p.title}
              </Text>
              <HeartIcon color={Palette.hint} size={13} />
              <Text style={styles.hotMeta}>
                {p.likes} · {p.comments}
              </Text>
            </Pressable>
          ))}
        </View>

        {/* 게시판 */}
        <View style={styles.card}>
          <Text style={[styles.cardTitle, styles.cardHeader]}>게시판</Text>
          {BOARDS.map((b, i) => (
            <Pressable
              key={b.key}
              style={[styles.boardRow, i > 0 && styles.line]}
              onPress={() => router.push({ pathname: '/community/board/[board]', params: { board: b.key } })}
              accessibilityRole="button"
              accessibilityLabel={`${b.name} 게시판`}>
              <View style={[styles.boardIcon, { backgroundColor: b.color }]}>
                <Text style={styles.boardIconText}>{b.short}</Text>
              </View>
              <View style={styles.boardText}>
                <Text style={styles.boardName}>{b.name} 게시판</Text>
                <Text style={styles.boardLatest} numberOfLines={1}>
                  {latest[b.key] === '' ? '아직 글이 없어요' : (latest[b.key] ?? ' ') /* 받는 동안은 빈칸 (줄 높이 유지) */}
                </Text>
              </View>
              <ChevronRightIcon color={Palette.ink} size={20} />
            </Pressable>
          ))}
        </View>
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
    paddingHorizontal: 20,
    paddingBottom: 96, // + 버튼에 가리지 않게
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  headerText: {
    gap: 4,
  },
  title: {
    fontSize: 28,
    fontWeight: '900',
    color: Palette.ink,
  },
  challenge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingVertical: 16,
    paddingHorizontal: 18,
    borderRadius: 20,
    backgroundColor: Palette.ink,
  },
  challengeText: {
    flex: 1,
    gap: 4,
  },
  challengeLabel: {
    fontSize: 12,
    color: '#C9CBD1',
  },
  challengeTitle: {
    fontSize: 17,
    fontWeight: '700',
    color: Palette.background,
  },
  dDay: {
    paddingVertical: 4,
    paddingHorizontal: 12,
    borderRadius: 999,
    overflow: 'hidden',
    fontSize: 13,
    fontWeight: '700',
    color: Palette.ink,
    backgroundColor: Palette.accent,
  },
  card: {
    paddingHorizontal: 16,
    paddingBottom: 6,
    borderRadius: 20,
    borderWidth: 1,
    borderColor: Palette.border,
    backgroundColor: Palette.surface,
  },
  cardHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingTop: 16,
    paddingBottom: 8,
  },
  cardTitle: {
    fontSize: 16,
    fontWeight: '700',
    color: Palette.ink,
  },
  line: {
    borderTopWidth: 1,
    borderTopColor: Palette.border,
  },
  hotRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingVertical: 12,
  },
  hotBadge: {
    paddingVertical: 3,
    paddingHorizontal: 7,
    borderRadius: 6,
    overflow: 'hidden',
    fontSize: 12,
    fontWeight: '700',
    color: Palette.accent,
    backgroundColor: Palette.ink,
  },
  hotEmpty: {
    paddingVertical: 16,
    textAlign: 'center',
    fontSize: 13,
    color: Palette.hint,
  },
  hotTitle: {
    flex: 1,
    fontSize: 14,
    fontWeight: '500',
    color: Palette.ink,
  },
  hotMeta: {
    fontSize: 12,
    color: Palette.hint,
  },
  boardRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingVertical: 12,
  },
  boardIcon: {
    width: 36,
    height: 36,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  boardIconText: {
    fontSize: 15,
    fontWeight: '700',
    color: Palette.ink,
  },
  boardText: {
    flex: 1,
    gap: 2,
  },
  boardName: {
    fontSize: 15,
    fontWeight: '700',
    color: Palette.ink,
  },
  boardLatest: {
    fontSize: 12,
    color: Palette.muted,
  },
});
