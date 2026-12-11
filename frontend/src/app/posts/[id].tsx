/**
 * 글 상세 (Figma: 글 상세)
 *
 * - 글쓴이 · 달린 곳 · 시간, 제목, 본문, (있으면) 사진 · 러닝 기록 칩, 좋아요 · 댓글 수
 * - 사진은 옆으로 밀어서 한 장씩 봐요. 오른쪽 위에 "1/3" (PhotoPager). 누르면 크게 보기 (components/community/photo-viewer.tsx)
 * - 하트를 누르면 좋아요 / 취소
 * - 크루 모집 글이면 본문 아래 "크루 가입하러 가기" (글쓴이의 크루 상세로. 크루가 없으면 크루 탭으로)
 * - 댓글 목록: 답글은 원래 댓글 아래에 들여 써요. 댓글의 "답글"을 누르면 그 댓글에 답글을 달고, 내 댓글은 "삭제", 남의 댓글은 "신고"할 수 있어요
 * - 글쓴이 · 댓글 쓴 사람의 사진이나 이름을 누르면 그 사람 프로필(app/member/[id].tsx)
 * - 오른쪽 위 ··· 메뉴: 내 글이면 수정 · 삭제, 다른 사람 글이면 신고 · 차단
 * - 계정 없이 들어왔으면 읽기만 돼요. 좋아요 · 댓글 · 메뉴를 누르면 "로그인이 필요해요" 시트가 떠요
 * - 키보드가 올라오면 아래 댓글 입력칸이 키보드 바로 위로 올라와요 (useKeyboardBottom)
 *
 * 서버 연결: 글 GET /api/posts/{id}, 좋아요 POST · DELETE /api/posts/{id}/like,
 *   댓글 GET · POST /api/posts/{id}/comments, 댓글 삭제 DELETE /api/posts/comments/{id},
 *   글 삭제 DELETE /api/posts/{id}, 신고 POST /api/reports, 차단 POST /api/blocks/{회원 번호}
 */
import { Image } from 'expo-image';
import { router, useFocusEffect, useLocalSearchParams, type Href } from 'expo-router';
import { useCallback, useEffect, useState } from 'react';
import { Keyboard, LayoutAnimation, Platform, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { BottomSheet } from '@/components/common/bottom-sheet';
import { ConfirmDialog } from '@/components/common/confirm-dialog';
import { ArrowRightIcon, CloseIcon, HeartIcon, MoreIcon } from '@/components/common/icons';
import { LoadState } from '@/components/common/load-state';
import { useLoginGate } from '@/components/common/login-sheet';
import { useReport } from '@/components/common/report-sheet';
import { Toast } from '@/components/common/toast';
import { Avatar, TopBar } from '@/components/community/parts';
import { PhotoViewer } from '@/components/community/photo-viewer';
import { findBoard } from '@/constants/community';
import { Palette } from '@/constants/theme';
import { api, errorMessage, hasToken } from '@/lib/api';
import { serverPhotoUrl } from '@/lib/photos';
import { addComment, fetchComments, fetchPost, toggleLike, type Comment, type PostDetail } from '@/lib/posts';

// 신고 이유 (하나를 누르면 바로 신고해요)
const REPORT_REASONS = ['스팸 · 광고', '욕설 · 비방', '음란 · 불쾌한 내용', '개인정보 노출', '기타'];
const SHEET_CLOSE_MS = 400; // 메뉴 시트가 다 내려간 뒤에 다음 창을 열어요 (아이폰은 창 두 개가 겹치면 안 열려요)

/** 평균 페이스(초) → 5'40"/km */
function paceLabel(sec: number) {
  return `${Math.floor(sec / 60)}'${String(sec % 60).padStart(2, '0')}"/km`;
}

export default function PostScreen() {
  const insets = useSafeAreaInsets();
  const { id } = useLocalSearchParams<{ id: string }>();
  const postId = Number(id);
  const gate = useLoginGate();
  const keyboardBottom = useKeyboardBottom();

  const [post, setPost] = useState<PostDetail | null>(null);
  const [comments, setComments] = useState<Comment[]>([]);
  const [loadError, setLoadError] = useState('');
  const [tries, setTries] = useState(0); // "다시 시도"를 누를 때마다 1씩 늘어서 다시 받아요

  const [draft, setDraft] = useState('');
  const [replyTo, setReplyTo] = useState<Comment | null>(null); // 답글을 다는 댓글
  const [sending, setSending] = useState(false);
  const [liking, setLiking] = useState(false);
  const [menu, setMenu] = useState(false); // ··· 메뉴 시트
  const [reportSheet, setReportSheet] = useState(false);
  const [confirm, setConfirm] = useState<'deletePost' | 'block' | Comment | null>(null); // 확인 팝업
  const [notice, setNotice] = useState(''); // 아래 안내 (Toast)
  const commentReport = useReport(setNotice); // 댓글 신고 (이유 고르기 시트)

  // 글쓴이 · 댓글 쓴 사람 프로필 열기
  const openProfile = (memberId: number) => router.push(`/member/${memberId}` as Href);

  // 화면이 보일 때마다 (처음 + 수정하고 돌아왔을 때) 글과 댓글을 받아요
  useFocusEffect(
    useCallback(() => {
      let cancelled = false;
      Promise.all([fetchPost(postId), fetchComments(postId)])
        .then(([p, c]) => {
          if (cancelled) return;
          setPost(p);
          setComments(c);
          setLoadError('');
        })
        .catch((e) => !cancelled && setLoadError(errorMessage(e)));
      return () => {
        cancelled = true;
      };
    }, [postId, tries]),
  );

  if (!post) {
    return (
      <View style={styles.screen}>
        <TopBar title="" />
        <LoadState
          error={loadError}
          onRetry={() => {
            setLoadError('');
            setTries((t) => t + 1);
          }}
        />
      </View>
    );
  }

  const like = async () => {
    if (!gate.check() || liking) return;
    setLiking(true);
    try {
      const res = await toggleLike(post.id, post.liked);
      setPost({ ...post, liked: res.liked, likes: res.likeCount });
    } catch (e) {
      setNotice(errorMessage(e));
    } finally {
      setLiking(false);
    }
  };

  const send = async () => {
    const text = draft.trim();
    if (!text || sending) return;
    setSending(true);
    try {
      const c = await addComment(post.id, text, replyTo?.id ?? null);
      setComments([...comments, c]);
      setPost({ ...post, comments: post.comments + 1 });
      setDraft('');
      setReplyTo(null);
    } catch (e) {
      setNotice(errorMessage(e));
    } finally {
      setSending(false);
    }
  };

  // 확인 팝업에서 확인을 눌렀을 때
  const confirmed = async () => {
    const what = confirm;
    setConfirm(null);
    try {
      if (what === 'deletePost') {
        await api('DELETE', `/api/posts/${post.id}`);
        router.back(); // 목록은 돌아가면 새로 받아요
      } else if (what === 'block') {
        await api('POST', `/api/blocks/${post.authorId}`);
        router.back(); // 차단한 사람의 글은 목록에서 안 보여요
      } else if (what) {
        await api('DELETE', `/api/posts/comments/${what.id}`);
        // 답글이 달린 댓글은 "삭제된 댓글이에요"로 남아서, 서버에서 다시 받아요
        setComments(await fetchComments(post.id));
        setPost({ ...post, comments: Math.max(post.comments - 1, 0) });
      }
    } catch (e) {
      setNotice(errorMessage(e));
    }
  };

  const report = async (reason: string) => {
    setReportSheet(false);
    try {
      await api('POST', '/api/reports', { targetType: 'POST', targetId: post.id, reason });
      setNotice('신고했어요. 확인 후 조치할게요.');
    } catch (e) {
      setNotice(errorMessage(e)); // 이미 신고한 글이면 서버가 알려 줘요
    }
  };

  // 메뉴 한 줄을 누르면: 시트를 닫고 할 일
  const menuAction = (action: () => void) => () => {
    setMenu(false);
    setTimeout(action, SHEET_CLOSE_MS);
  };

  // 댓글은 작성 순서대로 와요. 답글은 원래 댓글 바로 아래로 모아요
  const topLevel = comments.filter((c) => c.parentId === null);
  const repliesOf = (c: Comment) => comments.filter((r) => r.parentId === c.id);

  const renderComment = (c: Comment, reply: boolean) => (
    <View key={c.id} style={[styles.comment, reply && styles.reply]}>
      {c.deleted ? (
        <View style={styles.deletedAvatar} />
      ) : (
        <Pressable onPress={() => c.authorId !== null && openProfile(c.authorId)} accessibilityRole="button" accessibilityLabel={`${c.author} 프로필 보기`}>
          <Avatar name={c.author} photo={c.authorPhoto} size={reply ? 28 : 32} />
        </Pressable>
      )}
      <View style={styles.commentText}>
        {!c.deleted && (
          <Text style={styles.commentAuthor}>
            <Text onPress={() => c.authorId !== null && openProfile(c.authorId)}>{c.author}</Text> <Text style={styles.commentAgo}>{c.ago}</Text>
          </Text>
        )}
        <Text style={[styles.commentBody, c.deleted && styles.deletedText]}>{c.text}</Text>
        {!c.deleted && (
          <View style={styles.commentActions}>
            {/* 답글에는 답글을 달지 않아요 (한 단계까지만) */}
            {!reply && (
              <Pressable onPress={() => gate.check() && setReplyTo(c)} hitSlop={6} accessibilityRole="button" accessibilityLabel={`${c.author}님 댓글에 답글`}>
                <Text style={styles.commentAction}>답글</Text>
              </Pressable>
            )}
            {c.mine && (
              <Pressable onPress={() => setConfirm(c)} hitSlop={6} accessibilityRole="button" accessibilityLabel="내 댓글 삭제">
                <Text style={styles.commentAction}>삭제</Text>
              </Pressable>
            )}
            {!c.mine && (
              <Pressable onPress={() => gate.check() && commentReport.open('COMMENT', c.id)} hitSlop={6} accessibilityRole="button" accessibilityLabel={`${c.author}님 댓글 신고`}>
                <Text style={styles.commentAction}>신고</Text>
              </Pressable>
            )}
          </View>
        )}
      </View>
    </View>
  );

  return (
    <View style={styles.screen}>
      <TopBar
        title={`${findBoard(post.board)?.name ?? ''} 게시판`}
        right={
          <Pressable onPress={() => gate.check() && setMenu(true)} hitSlop={8} accessibilityRole="button" accessibilityLabel="더 보기">
            <MoreIcon color={Palette.ink} />
          </Pressable>
        }
      />

      <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
        <View style={styles.card}>
          <Pressable style={styles.author} onPress={() => openProfile(post.authorId)} accessibilityRole="button" accessibilityLabel={`${post.author} 프로필 보기`}>
            <Avatar name={post.author} photo={post.authorPhoto} />
            <View style={styles.authorText}>
              <Text style={styles.authorName}>{post.author}</Text>
              <Text style={styles.authorMeta}>{[post.place, post.ago].filter(Boolean).join(' · ')}</Text>
            </View>
          </Pressable>
          <Text style={styles.title}>{post.title}</Text>
          <Text style={styles.body}>{post.content}</Text>
          {post.photos.length > 0 && <PhotoPager photos={post.photos} />}
          {post.record && (
            <View style={styles.runChips}>
              <Text style={[styles.runChip, styles.runChipDark]}>{post.record.distanceKm} km</Text>
              {post.record.avgPaceSec !== null && <Text style={styles.runChip}>{paceLabel(post.record.avgPaceSec)}</Text>}
              {post.record.courseName && <Text style={styles.runChip}>{post.record.courseName}</Text>}
            </View>
          )}
          {post.board === 'CREW_RECRUIT' && (
            // 글쓴이의 크루 번호가 있으면 그 크루 상세(가입 버튼이 있어요)로, 없으면 크루 탭으로 가요
            <Pressable
              style={styles.crewButton}
              onPress={() => (post.crewId ? router.push(`/crew/info?id=${post.crewId}` as Href) : router.dismissTo('/crew'))}
              accessibilityRole="button">
              <Text style={styles.crewLabel}>크루 가입하러 가기</Text>
            </Pressable>
          )}
          <View style={styles.counts}>
            <Pressable style={styles.like} onPress={like} hitSlop={8} accessibilityRole="button" accessibilityLabel="좋아요" accessibilityState={{ selected: post.liked }}>
              <HeartIcon color={post.liked ? Palette.alert : Palette.muted} size={26} filled={post.liked} />
              <Text style={styles.countText}>{post.likes}</Text>
            </Pressable>
            <Text style={styles.countText}>댓글 {post.comments}</Text>
          </View>
        </View>

        <View style={styles.card}>
          <Text style={styles.commentTitle}>댓글 {post.comments}</Text>
          {comments.length === 0 && <Text style={styles.noComment}>첫 댓글을 남겨 보세요</Text>}
          {topLevel.map((c, i) => (
            <View key={c.id} style={i > 0 && styles.line}>
              {renderComment(c, false)}
              {repliesOf(c).map((r) => renderComment(r, true))}
            </View>
          ))}
        </View>
      </ScrollView>

      {/* 아래 댓글 입력칸 */}
      {/* 키보드가 열려 있으면 키보드 바로 위, 닫혀 있으면 홈 바(아래 안전 영역) 위 */}
      <View style={[styles.inputBar, { paddingBottom: (keyboardBottom > 0 ? keyboardBottom : insets.bottom) + 12 }]}>
        {replyTo && (
          <View style={styles.replyBar}>
            <Text style={styles.replyLabel}>{replyTo.author}님에게 답글 다는 중</Text>
            <Pressable onPress={() => setReplyTo(null)} hitSlop={8} accessibilityRole="button" accessibilityLabel="답글 취소">
              <CloseIcon color={Palette.muted} size={16} />
            </Pressable>
          </View>
        )}
        <View style={styles.inputRow}>
          {hasToken() ? (
            <TextInput
              style={styles.input}
              value={draft}
              onChangeText={setDraft}
              placeholder={replyTo ? '답글을 입력하세요' : '댓글을 입력하세요'}
              placeholderTextColor={Palette.hint}
              returnKeyType="send"
              onSubmitEditing={send}
              maxLength={1000}
            />
          ) : (
            // 계정 없이 들어왔으면 입력칸 대신 누르면 "로그인이 필요해요"가 뜨는 칸
            <Pressable style={[styles.input, styles.fakeInput]} onPress={gate.check} accessibilityRole="button">
              <Text style={styles.fakeInputText}>로그인하고 댓글을 남겨 보세요</Text>
            </Pressable>
          )}
          <Pressable
            style={[styles.send, (!draft.trim() || sending) && styles.sendOff]}
            onPress={() => gate.check() && send()}
            accessibilityRole="button"
            accessibilityLabel="댓글 보내기">
            <ArrowRightIcon color={Palette.ink} size={22} />
          </Pressable>
        </View>
      </View>

      {commentReport.sheet}

      {/* ··· 메뉴 */}
      <BottomSheet visible={menu} onClose={() => setMenu(false)}>
        {post.mine ? (
          <>
            <MenuRow label="수정하기" onPress={menuAction(() => router.push({ pathname: '/posts/write', params: { id: String(post.id) } }))} />
            <MenuRow label="삭제하기" danger onPress={menuAction(() => setConfirm('deletePost'))} />
          </>
        ) : (
          <>
            <MenuRow label="신고하기" onPress={menuAction(() => setReportSheet(true))} />
            <MenuRow label={`${post.author}님 차단하기`} danger onPress={menuAction(() => setConfirm('block'))} />
          </>
        )}
      </BottomSheet>

      {/* 신고 이유 고르기 */}
      <BottomSheet visible={reportSheet} onClose={() => setReportSheet(false)}>
        <Text style={styles.sheetTitle}>신고 이유를 골라 주세요</Text>
        {REPORT_REASONS.map((r) => (
          <MenuRow key={r} label={r} onPress={() => report(r)} />
        ))}
      </BottomSheet>

      <ConfirmDialog
        visible={confirm !== null}
        title={confirm === 'deletePost' ? '글을 삭제할까요?' : confirm === 'block' ? `${post.author}님을 차단할까요?` : '댓글을 삭제할까요?'}
        message={
          confirm === 'deletePost'
            ? '삭제한 글은 되돌릴 수 없어요. 댓글과 좋아요도 함께 사라져요.'
            : confirm === 'block'
              ? '차단하면 이 사람의 글과 댓글이 보이지 않아요. 설정 → 계정 관리 → 차단한 친구에서 풀 수 있어요.'
              : '삭제한 댓글은 되돌릴 수 없어요.'
        }
        confirmLabel={confirm === 'block' ? '차단' : '삭제'}
        onConfirm={confirmed}
        onCancel={() => setConfirm(null)}
      />

      <Toast message={notice} onHide={() => setNotice('')} bottom={96} />
      {gate.sheet}
    </View>
  );
}

/**
 * 키보드가 화면 맨 아래에서부터 덮는 높이 (닫혀 있으면 0)
 * - 아이폰: 키보드 높이에 홈 바 자리까지 들어 있어요. 그래서 키보드가 열리면 홈 바 여백을 따로 더하지 않아요
 * - 안드로이드: 화면이 맨 아래(내비게이션 바 뒤)까지 그려지고 키보드가 그 위를 덮어요.
 *   알려 주는 키보드 높이에는 내비게이션 바가 빠져 있어서 아래 안전 영역(insets.bottom)을 더해요
 */
function useKeyboardBottom() {
  const insets = useSafeAreaInsets();
  const [height, setHeight] = useState(0);
  useEffect(() => {
    // 아이폰은 키보드가 움직이기 시작할 때(Will), 안드로이드는 다 움직인 뒤(Did)에만 알려 줘요
    const ios = Platform.OS === 'ios';
    const change = (next: number, duration?: number) => {
      // 아이폰은 키보드와 같은 속도로 입력칸도 부드럽게 움직여요 (React Native의 KeyboardAvoidingView와 같은 방법)
      if (ios && duration) LayoutAnimation.configureNext(LayoutAnimation.create(duration, LayoutAnimation.Types.keyboard, 'opacity'));
      setHeight(next);
    };
    const show = Keyboard.addListener(ios ? 'keyboardWillShow' : 'keyboardDidShow', (e) =>
      change(e.endCoordinates.height + (ios ? 0 : insets.bottom), e.duration),
    );
    const hide = Keyboard.addListener(ios ? 'keyboardWillHide' : 'keyboardDidHide', (e) => change(0, e.duration));
    return () => {
      show.remove();
      hide.remove();
    };
  }, [insets.bottom]);
  return height;
}

function MenuRow({ label, danger, onPress }: { label: string; danger?: boolean; onPress: () => void }) {
  return (
    <Pressable style={styles.menuRow} onPress={onPress} accessibilityRole="button">
      <Text style={[styles.menuLabel, danger && styles.menuDanger]}>{label}</Text>
    </Pressable>
  );
}

/** 글 사진: 옆으로 밀어서 한 장씩 (가로 4 : 세로 3). 오른쪽 위에 지금 몇 번째인지 */
function PhotoPager({ photos: raw }: { photos: string[] }) {
  // 서버에 올린 사진만 보여 줘요 (lib/photos.ts의 serverPhotoUrl)
  const photos = raw.map(serverPhotoUrl).filter((u): u is string => u !== null);
  const [width, setWidth] = useState(0); // 카드 안쪽 너비 (그려진 뒤에 재요)
  const [index, setIndex] = useState(0);
  const [open, setOpen] = useState<number | null>(null); // 크게 보는 사진 순서 (null이면 닫힘)
  return (
    <View style={styles.pager} onLayout={(e) => setWidth(e.nativeEvent.layout.width)}>
      {width > 0 && (
        <ScrollView
          horizontal
          pagingEnabled
          showsHorizontalScrollIndicator={false}
          onScroll={(e) => setIndex(Math.round(e.nativeEvent.contentOffset.x / width))}
          scrollEventThrottle={32}>
          {photos.map((p, i) => (
            <Pressable key={`${p}-${i}`} onPress={() => setOpen(i)} accessibilityRole="button">
              <Image
                source={{ uri: p }}
                style={{ width, height: (width * 3) / 4 }}
                contentFit="cover"
                accessibilityLabel={`사진 ${i + 1}`}
              />
            </Pressable>
          ))}
        </ScrollView>
      )}
      {photos.length > 1 && (
        <Text style={styles.pagerCount}>
          {Math.min(index, photos.length - 1) + 1}/{photos.length}
        </Text>
      )}
      <PhotoViewer photos={photos} start={open} onClose={() => setOpen(null)} />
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
  pager: {
    overflow: 'hidden',
    borderRadius: 14,
    backgroundColor: Palette.border,
  },
  pagerCount: {
    position: 'absolute',
    top: 10,
    right: 10,
    paddingVertical: 3,
    paddingHorizontal: 9,
    borderRadius: 999,
    overflow: 'hidden',
    fontSize: 12,
    fontWeight: '700',
    color: Palette.surface,
    backgroundColor: 'rgba(23, 25, 28, 0.6)',
  },
  runChips: {
    flexDirection: 'row',
    flexWrap: 'wrap',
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
  crewButton: {
    height: 48,
    borderRadius: 999,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: Palette.accent,
  },
  crewLabel: {
    fontSize: 15,
    fontWeight: '700',
    color: Palette.ink,
  },
  counts: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 16,
  },
  like: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  countText: {
    fontSize: 15,
    color: Palette.muted,
  },
  commentTitle: {
    fontSize: 16,
    fontWeight: '700',
    color: Palette.ink,
  },
  noComment: {
    paddingVertical: 12,
    textAlign: 'center',
    fontSize: 13,
    color: Palette.hint,
  },
  comment: {
    flexDirection: 'row',
    gap: 10,
    paddingVertical: 10,
  },
  reply: {
    marginLeft: 42, // 원래 댓글 글자 시작 위치에 맞춰 들여 써요
    paddingTop: 4,
  },
  line: {
    borderTopWidth: 1,
    borderTopColor: Palette.border,
  },
  deletedAvatar: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: '#E6E8EE',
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
  deletedText: {
    paddingTop: 6,
    color: Palette.hint,
  },
  commentActions: {
    flexDirection: 'row',
    gap: 14,
    marginTop: 2,
  },
  commentAction: {
    fontSize: 12,
    fontWeight: '700',
    color: Palette.muted,
  },
  inputBar: {
    gap: 8,
    paddingTop: 12,
    paddingHorizontal: 20,
    borderTopWidth: 1,
    borderTopColor: Palette.border,
    backgroundColor: Palette.surface,
  },
  replyBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  replyLabel: {
    fontSize: 12,
    fontWeight: '700',
    color: Palette.muted,
  },
  inputRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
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
  fakeInput: {
    justifyContent: 'center',
  },
  fakeInputText: {
    fontSize: 15,
    color: Palette.hint,
  },
  send: {
    width: 48,
    height: 48,
    borderRadius: 24,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: Palette.accent,
  },
  sendOff: {
    opacity: 0.45,
  },
  sheetTitle: {
    marginBottom: 4,
    fontSize: 18,
    fontWeight: '700',
    color: Palette.ink,
  },
  menuRow: {
    paddingVertical: 16,
  },
  menuLabel: {
    fontSize: 16,
    fontWeight: '700',
    color: Palette.ink,
  },
  menuDanger: {
    color: Palette.alert,
  },
});
