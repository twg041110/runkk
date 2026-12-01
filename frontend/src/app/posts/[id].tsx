/**
 * 글 상세 (Figma: 글 상세)
 *
 * - 글쓴이 · 달린 곳 · 시간, 제목, 본문, (있으면) 러닝 기록 칩, 좋아요 · 댓글 수
 * - 하트를 누르면 좋아요 / 취소
 * - 댓글 목록 + 아래 댓글 입력칸 (보내기를 누르면 목록 맨 아래에 붙어요)
 *
 * TODO(API): 글 GET /api/posts/{id}, 좋아요 POST · DELETE /api/posts/{id}/like,
 *   댓글 GET · POST /api/posts/{id}/comments. 오른쪽 위 ··· 메뉴(수정 · 삭제 · 신고)도 아직 없어요.
 */
import { useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { ArrowRightIcon, HeartIcon, MoreIcon } from '@/components/common/icons';
import { Avatar, TopBar } from '@/components/community/parts';
import { findBoard, findPost, SAMPLE_COMMENTS, type Comment } from '@/constants/community';
import { Palette } from '@/constants/theme';

export default function PostScreen() {
  const insets = useSafeAreaInsets();
  const { id } = useLocalSearchParams<{ id: string }>();
  const post = findPost(id);
  const [liked, setLiked] = useState(false);
  const [comments, setComments] = useState<Comment[]>(SAMPLE_COMMENTS);
  const [draft, setDraft] = useState('');

  if (!post) return null; // 잘못된 주소로 들어온 경우

  const send = () => {
    const text = draft.trim();
    if (!text) return;
    setComments([...comments, { id: `new-${comments.length}`, author: '나', ago: '방금', text }]);
    setDraft('');
  };

  return (
    <KeyboardAvoidingView style={styles.screen} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <TopBar
        title={`${findBoard(post.board)?.name} 게시판`}
        right={
          <Pressable hitSlop={8} accessibilityRole="button" accessibilityLabel="더 보기">
            <MoreIcon color={Palette.ink} />
          </Pressable>
        }
      />

      <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
        <View style={styles.card}>
          <View style={styles.author}>
            <Avatar name={post.author} />
            <View style={styles.authorText}>
              <Text style={styles.authorName}>{post.author}</Text>
              <Text style={styles.authorMeta}>{[post.place, post.ago].filter(Boolean).join(' · ')}</Text>
            </View>
          </View>
          <Text style={styles.title}>{post.title}</Text>
          <Text style={styles.body}>{post.body}</Text>
          {post.run && (
            <View style={styles.runChips}>
              <Text style={[styles.runChip, styles.runChipDark]}>{post.run.km} km</Text>
              <Text style={styles.runChip}>{post.run.pace}</Text>
            </View>
          )}
          <View style={styles.counts}>
            <Pressable style={styles.like} onPress={() => setLiked(!liked)} hitSlop={8} accessibilityRole="button" accessibilityLabel="좋아요" accessibilityState={{ selected: liked }}>
              <HeartIcon color={liked ? Palette.alert : Palette.muted} size={16} filled={liked} />
              <Text style={styles.countText}>{post.likes + (liked ? 1 : 0)}</Text>
            </Pressable>
            <Text style={styles.countText}>댓글 {post.comments - SAMPLE_COMMENTS.length + comments.length}</Text>
          </View>
        </View>

        <View style={styles.card}>
          <Text style={styles.commentTitle}>댓글 {comments.length}</Text>
          {comments.map((c, i) => (
            <View key={c.id} style={[styles.comment, i > 0 && styles.line]}>
              <Avatar name={c.author} size={32} />
              <View style={styles.commentText}>
                <Text style={styles.commentAuthor}>
                  {c.author} <Text style={styles.commentAgo}>{c.ago}</Text>
                </Text>
                <Text style={styles.commentBody}>{c.text}</Text>
              </View>
            </View>
          ))}
        </View>
      </ScrollView>

      {/* 아래 댓글 입력칸 */}
      <View style={[styles.inputBar, { paddingBottom: insets.bottom + 12 }]}>
        <TextInput
          style={styles.input}
          value={draft}
          onChangeText={setDraft}
          placeholder="댓글을 입력하세요"
          placeholderTextColor={Palette.hint}
          returnKeyType="send"
          onSubmitEditing={send}
        />
        <Pressable style={styles.send} onPress={send} accessibilityRole="button" accessibilityLabel="댓글 보내기">
          <ArrowRightIcon color={Palette.ink} size={22} />
        </Pressable>
      </View>
    </KeyboardAvoidingView>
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
    paddingBottom: 24,
  },
  card: {
    gap: 12,
    padding: 16,
    borderRadius: 20,
    borderWidth: 1,
    borderColor: Palette.border,
    backgroundColor: Palette.surface,
  },
  author: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  authorText: {
    gap: 2,
  },
  authorName: {
    fontSize: 15,
    fontWeight: '700',
    color: Palette.ink,
  },
  authorMeta: {
    fontSize: 12,
    color: Palette.muted,
  },
  title: {
    fontSize: 20,
    fontWeight: '900',
    color: Palette.ink,
  },
  body: {
    fontSize: 15,
    lineHeight: 23,
    color: Palette.ink,
  },
  runChips: {
    flexDirection: 'row',
    gap: 8,
  },
  runChip: {
    paddingVertical: 6,
    paddingHorizontal: 12,
    borderRadius: 999,
    overflow: 'hidden',
    fontSize: 13,
    fontWeight: '700',
    color: Palette.ink,
    backgroundColor: '#E6E8EE',
  },
  runChipDark: {
    color: Palette.accent,
    backgroundColor: Palette.ink,
  },
  counts: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
  },
  like: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  countText: {
    fontSize: 12,
    color: Palette.muted,
  },
  commentTitle: {
    fontSize: 16,
    fontWeight: '700',
    color: Palette.ink,
  },
  comment: {
    flexDirection: 'row',
    gap: 10,
    paddingTop: 12,
  },
  line: {
    borderTopWidth: 1,
    borderTopColor: Palette.border,
  },
  commentText: {
    flex: 1,
    gap: 3,
  },
  commentAuthor: {
    fontSize: 14,
    fontWeight: '700',
    color: Palette.ink,
  },
  commentAgo: {
    fontSize: 11,
    fontWeight: '400',
    color: Palette.hint,
  },
  commentBody: {
    fontSize: 14,
    color: Palette.ink,
  },
  inputBar: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingTop: 12,
    paddingHorizontal: 20,
    borderTopWidth: 1,
    borderTopColor: Palette.border,
    backgroundColor: Palette.surface,
  },
  input: {
    flex: 1,
    height: 48,
    paddingHorizontal: 16,
    borderRadius: 24,
    borderWidth: 1,
    borderColor: Palette.border,
    fontSize: 15,
    color: Palette.ink,
    backgroundColor: '#FFFFFF',
  },
  send: {
    width: 48,
    height: 48,
    borderRadius: 24,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: Palette.accent,
  },
});
