/**
 * 커뮤니티 메인 (Figma: 4. 커뮤니티 - 커뮤니티)
 *
 * - 오른쪽 위 돋보기: 검색 (/posts/search)
 * - 이번 주 챌린지 배너: 챌린지 상세 (/challenge)
 * - HOT 게시글 2개 (제목 줄을 누르면 HOT 게시글 목록)
 * - 게시판 4개: 자유 · 러닝 팁 · 장비 · 부상 (누르면 그 게시판 글 목록)
 * - 오른쪽 아래 + 버튼: 내가 쓴 글 · 글쓰기 메뉴
 *
 * TODO(API): 지금은 constants/community.ts의 예시 데이터예요.
 */
import { router } from 'expo-router';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { ChevronRightIcon, HeartIcon, SearchIcon } from '@/components/common/icons';
import { WriteFab } from '@/components/community/parts';
import { BOARDS, CHALLENGE, findBoard, POSTS, sortPosts } from '@/constants/community';
import { Palette } from '@/constants/theme';

export default function CommunityScreen() {
  const insets = useSafeAreaInsets();
  const hot = sortPosts(POSTS, 'popular').slice(0, 2);

  return (
    <View style={styles.screen}>
      <ScrollView contentContainerStyle={[styles.content, { paddingTop: insets.top + 16 }]}>
        <View style={styles.header}>
          <View style={styles.headerText}>
            <Text style={styles.title} accessibilityRole="header">
              커뮤니티
            </Text>
            <Text style={styles.subtitle}>함께 달리는 러너들의 이야기</Text>
          </View>
          <Pressable style={styles.searchButton} onPress={() => router.push('/posts/search')} accessibilityRole="button" accessibilityLabel="검색">
            <SearchIcon color={Palette.ink} size={22} />
          </Pressable>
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
          {hot.map((p, i) => (
            <Pressable
              key={p.id}
              style={[styles.hotRow, i > 0 && styles.line]}
              onPress={() => router.push({ pathname: '/posts/[id]', params: { id: p.id } })}
              accessibilityRole="button"
              accessibilityLabel={p.title}>
              {/* Figma처럼 자유 게시판은 "자유", 나머지는 한 글자(팁 · 장 · 부) */}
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
                  {b.latest}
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
    fontSize: 30,
    fontWeight: '800',
    letterSpacing: -0.6,
    color: Palette.ink,
  },
  subtitle: {
    fontSize: 14,
    color: Palette.muted,
  },
  searchButton: {
    width: 44,
    height: 44,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: Palette.border,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: Palette.surface,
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
    color: '#B9BEC6',
  },
  challengeTitle: {
    fontSize: 17,
    fontWeight: '800',
    color: Palette.background,
  },
  dDay: {
    paddingVertical: 4,
    paddingHorizontal: 12,
    borderRadius: 999,
    overflow: 'hidden',
    fontSize: 13,
    fontWeight: '800',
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
    fontWeight: '800',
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
    fontWeight: '800',
    color: Palette.accent,
    backgroundColor: Palette.ink,
  },
  hotTitle: {
    flex: 1,
    fontSize: 14,
    fontWeight: '600',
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
    fontWeight: '800',
    color: Palette.ink,
  },
  boardText: {
    flex: 1,
    gap: 2,
  },
  boardName: {
    fontSize: 15,
    fontWeight: '800',
    color: Palette.ink,
  },
  boardLatest: {
    fontSize: 12,
    color: Palette.muted,
  },
});
