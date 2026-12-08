/**
 * 커뮤니티 화면들이 같이 쓰는 부품
 * - TopBar: 뒤로가기 + 가운데 제목 + 오른쪽 버튼 (게시판 목록 · 글 상세 · 챌린지 등)
 * - SearchButton: 돋보기 (검색 화면으로). 누르면 검색창이 이 자리에서 옆으로 늘어나며 나타나요 (app/search.tsx)
 * - Chips: 최신순 · 인기순 같은 고르기 버튼 줄
 * - Dropdown: 누르면 바로 아래에 고르기 목록이 펼쳐지는 버튼 (게시판 인기순의 이번 주 · 전체)
 * - PostList: 글 목록 카드 (누르면 글 상세). 사진이 있는 글은 오른쪽에 첫 사진을 작게 보여 줘요
 * - PostPages: 서버에서 20개씩 받는 글 목록 (받는 중 · 오류 · 빈 목록 · "더 보기"까지)
 * - Avatar: 프로필 사진 동그라미 (사진이 없으면 이름 첫 글자)
 * - WriteFab: 오른쪽 아래 + 버튼. 누르면 +가 반 바퀴쯤 돌아 X가 되고,
 *   "글쓰기 · 내가 쓴 글"이 버튼 자리에서 위로 올라오며 펼쳐져요 (Figma: 글쓰기 메뉴 오버레이)
 *   계정 없이 들어왔으면 메뉴를 눌렀을 때 "로그인이 필요해요" 시트가 떠요
 */
import { Image } from 'expo-image';
import { router } from 'expo-router';
import { useRef, useState, type ComponentRef, type ReactNode } from 'react';
import { ActivityIndicator, Modal, Pressable, StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import Animated, { Easing, interpolate, makeMutable, useAnimatedStyle, useSharedValue, withTiming, type SharedValue } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { scheduleOnRN } from 'react-native-worklets';

import { useTabBarSpace } from '@/components/common/tab-bar-space';
import { CheckIcon, ChevronDownIcon, ChevronLeftIcon, CommunityIcon, HeartIcon, PencilIcon, PlusIcon, SearchIcon } from '@/components/common/icons';
import { LoadState } from '@/components/common/load-state';
import { useLoginGate } from '@/components/common/login-sheet';
import { avatarColor, findBoard } from '@/constants/community';
import { Palette } from '@/constants/theme';
import type { usePostPages } from '@/hooks/use-posts';
import { photoUrl, serverPhotoUrl } from '@/lib/photos';
import type { Post } from '@/lib/posts';

export function TopBar({ title, right, onBack }: { title: string; right?: ReactNode; onBack?: () => void }) {
  const insets = useSafeAreaInsets();
  return (
    <View style={[styles.topBar, { paddingTop: insets.top + 8 }]}>
      <Pressable style={styles.iconButton} onPress={onBack ?? (() => router.back())} hitSlop={8} accessibilityRole="button" accessibilityLabel="뒤로가기">
        <ChevronLeftIcon color={Palette.ink} size={22} />
      </Pressable>
      <Text style={styles.topTitle} numberOfLines={1}>
        {title}
      </Text>
      <View style={styles.iconButton}>{right}</View>
    </View>
  );
}

/**
 * 검색창이 열린 정도 (0: 돋보기 → 1: 검색창). 검색 화면(app/search/index.tsx)이 움직이고, 누른 돋보기가 이 값을 봐요.
 * 검색 화면과 돋보기가 서로 다른 화면이라 화면 밖(모듈)에 하나만 만들어 두고 같이 써요.
 */
export const searchMotion = makeMutable(0);
/** 검색창이 아주 조금(3%)만 열려도 검색창 속 돋보기로 바꿔 보여요. 그때는 두 돋보기가 같은 자리라 바뀌는 게 티 나지 않아요 */
export const SEARCH_SWAP = 0.03;

export function SearchButton() {
  const ref = useRef<ComponentRef<typeof View>>(null);
  const [pressed, setPressed] = useState(false); // 이 돋보기를 눌러서 검색이 열렸는지
  // 누를 때 버튼 위치 · 크기를 재서 검색 화면에 넘겨요
  const open = () =>
    ref.current?.measureInWindow((x, y, w, h) => {
      setPressed(true);
      router.push({ pathname: '/search', params: { x, y, w, h } });
    });
  // 누른 돋보기는 검색창이 늘어나기 시작하면 숨어요 (검색창 속 돋보기가 대신 움직여서, 두 개로 보이지 않게).
  // 검색창이 줄어들어 돌아오면 다시 보여요
  const iconStyle = useAnimatedStyle(() => ({
    opacity: pressed ? 1 - interpolate(searchMotion.get(), [0, SEARCH_SWAP], [0, 1], 'clamp') : 1,
  }));
  return (
    <View ref={ref} collapsable={false}>
      <Pressable style={styles.iconButton} onPress={open} hitSlop={8} accessibilityRole="button" accessibilityLabel="검색">
        <Animated.View style={iconStyle}>
          <SearchIcon color={Palette.ink} size={22} />
        </Animated.View>
      </Pressable>
    </View>
  );
}

export function Chips<T extends string>({ options, value, onChange }: { options: { key: T; label: string }[]; value: T; onChange: (key: T) => void }) {
  return (
    <View style={styles.chips}>
      {options.map((o) => {
        const on = o.key === value;
        return (
          <Pressable
            key={o.key}
            style={[styles.chip, on && styles.chipOn]}
            onPress={() => onChange(o.key)}
            accessibilityRole="button"
            accessibilityState={{ selected: on }}>
            <Text style={[styles.chipText, on && styles.chipTextOn]}>{o.label}</Text>
          </Pressable>
        );
      })}
    </View>
  );
}

/**
 * 드롭다운: 지금 고른 값 + ▾ 버튼. 누르면 버튼 바로 아래(오른쪽 끝 맞춤)에 목록이 펼쳐지고, 고르거나 바깥을 누르면 닫혀요
 */
export function Dropdown<T extends string>({ options, value, onChange }: { options: { key: T; label: string }[]; value: T; onChange: (key: T) => void }) {
  const ref = useRef<ComponentRef<typeof View>>(null);
  // 펼칠 때 버튼 위치를 재 둬요. 목록(화면 전체를 덮는 창)을 버튼 바로 아래에 그리려고요
  const [spot, setSpot] = useState<{ right: number; top: number } | null>(null);
  const { width } = useWindowDimensions();
  const current = options.find((o) => o.key === value);

  const open = () => ref.current?.measureInWindow((x, y, w, h) => setSpot({ right: width - (x + w), top: y + h + 6 }));

  return (
    <>
      <View ref={ref} collapsable={false}>
        <Pressable style={styles.dropButton} onPress={open} accessibilityRole="button" accessibilityLabel={`기간: ${current?.label}`}>
          <Text style={styles.chipText}>{current?.label}</Text>
          <ChevronDownIcon color={Palette.ink} size={16} />
        </Pressable>
      </View>
      <Modal visible={spot !== null} transparent animationType="fade" onRequestClose={() => setSpot(null)}>
        <Pressable style={styles.fill} onPress={() => setSpot(null)} accessibilityLabel="닫기" />
        {spot && (
          <View style={[styles.dropMenu, spot]}>
            {options.map((o) => {
              const on = o.key === value;
              return (
                <Pressable
                  key={o.key}
                  style={styles.dropRow}
                  onPress={() => {
                    onChange(o.key);
                    setSpot(null);
                  }}
                  accessibilityRole="button"
                  accessibilityState={{ selected: on }}>
                  <Text style={[styles.dropLabel, on && styles.dropLabelOn]}>{o.label}</Text>
                  {on && <CheckIcon color={Palette.ink} size={16} />}
                </Pressable>
              );
            })}
          </View>
        )}
      </Modal>
    </>
  );
}

/**
 * 글 목록 카드. showBoard면 아랫줄에 게시판 이름도 보여 줘요 (HOT · 내가 쓴 글 · 검색 결과)
 * fromSearch: 검색 화면 안에서 쓸 때. 글 상세를 검색 묶음 안의 주소로 열어요 (app/search/_layout.tsx 참고)
 */
export function PostList({ posts, showBoard, fromSearch, empty = '아직 글이 없어요' }: { posts: Post[]; showBoard?: boolean; fromSearch?: boolean; empty?: string }) {
  if (posts.length === 0) return <Text style={styles.empty}>{empty}</Text>;
  return (
    <View style={styles.card}>
      {posts.map((p, i) => (
        <Pressable
          key={p.id}
          style={[styles.row, i > 0 && styles.rowLine]}
          onPress={() => router.push({ pathname: fromSearch ? '/search/post/[id]' : '/posts/[id]', params: { id: String(p.id) } })}
          accessibilityRole="button"
          accessibilityLabel={p.title}>
          <View style={styles.rowText}>
            <Text style={styles.rowTitle} numberOfLines={1}>
              {p.title}
            </Text>
            <Text style={styles.rowPreview} numberOfLines={1}>
              {p.preview}
            </Text>
            <View style={styles.meta}>
              <Text style={styles.metaText}>
                {[showBoard ? findBoard(p.board)?.name : null, p.author, p.ago].filter(Boolean).join(' · ')} ·{' '}
              </Text>
              <HeartIcon color={Palette.hint} size={12} />
              <Text style={styles.metaText}>
                {' '}
                {p.likes} · 댓글 {p.comments}
              </Text>
            </View>
          </View>
          {serverPhotoUrl(p.thumbnail) && <Image source={{ uri: serverPhotoUrl(p.thumbnail)! }} style={styles.thumb} contentFit="cover" accessibilityLabel="첫 사진" />}
        </Pressable>
      ))}
    </View>
  );
}

/**
 * 서버에서 받는 글 목록 (usePostPages의 결과를 그대로 넘겨요)
 * 처음 받는 중이면 빙글빙글, 못 받았으면 "다시 시도", 더 있으면 아래에 "더 보기"
 */
export function PostPages({
  list,
  showBoard,
  fromSearch,
  empty,
}: {
  list: ReturnType<typeof usePostPages>;
  showBoard?: boolean;
  fromSearch?: boolean;
  empty?: string;
}) {
  if (!list.posts) return <LoadState error={list.error} onRetry={list.retry} />;
  return (
    <>
      <PostList posts={list.posts} showBoard={showBoard} fromSearch={fromSearch} empty={empty} />
      {list.error !== '' && <Text style={styles.moreError}>{list.error}</Text>}
      {list.hasNext && (
        <Pressable style={styles.more} onPress={list.loadMore} disabled={list.loadingMore} accessibilityRole="button" accessibilityLabel="더 보기">
          {list.loadingMore ? <ActivityIndicator color={Palette.ink} /> : <Text style={styles.moreLabel}>더 보기</Text>}
        </Pressable>
      )}
    </>
  );
}

export function Avatar({ name, photo = null, size = 36 }: { name: string; photo?: string | null; size?: number }) {
  return (
    <View style={[styles.avatar, { width: size, height: size, borderRadius: size / 2, backgroundColor: avatarColor(name) }]}>
      {photo ? (
        <Image source={photoUrl(photo)} style={StyleSheet.absoluteFill} contentFit="cover" />
      ) : (
        <Text style={[styles.avatarText, { fontSize: size * 0.4 }]}>{name.slice(0, 1)}</Text>
      )}
    </View>
  );
}

export function WriteFab() {
  const tabSpace = useTabBarSpace(); // 떠 있는 하단 탭 바에 가려지지 않게 아래에 비워 둘 높이
  const fabRef = useRef<ComponentRef<typeof View>>(null);
  // 메뉴를 열 때 + 버튼 위치를 재 둬요. 메뉴(화면 전체를 덮는 창) 안에 같은 버튼을 같은 자리에 다시 그리려고요
  const [spot, setSpot] = useState<{ x: number; y: number } | null>(null);
  const progress = useSharedValue(0); // 0: 닫힘(+) → 1: 열림(X)
  const gate = useLoginGate(); // 계정 없이 들어왔으면 "로그인이 필요해요" 시트

  const open = () => {
    if (spot) return;
    fabRef.current?.measureInWindow((x, y) => {
      setSpot({ x, y });
      progress.set(withTiming(1, { duration: OPEN_MS, easing: EASE_OUT }));
    });
  };
  // 닫을 때도 거꾸로 움직인 뒤에 창을 없애요 (X가 다시 +로 돌아와요)
  const close = () => {
    progress.set(
      withTiming(0, { duration: CLOSE_MS, easing: EASE_OUT }, (finished) => {
        if (finished) scheduleOnRN(setSpot, null);
      }),
    );
  };
  const go = (path: '/posts/write' | '/community/mine') => {
    progress.set(0);
    setSpot(null);
    if (gate.check()) router.push(path);
  };

  const dimStyle = useAnimatedStyle(() => ({ opacity: progress.get() }));
  // +가 135도(반 바퀴쯤) 돌면 X 모양이 돼요
  const iconStyle = useAnimatedStyle(() => ({ transform: [{ rotate: `${progress.get() * 135}deg` }] }));

  return (
    <>
      <View ref={fabRef} style={[styles.fabWrap, { bottom: 16 + tabSpace }]} collapsable={false}>
        <Pressable style={styles.fab} onPress={open} accessibilityRole="button" accessibilityLabel="글쓰기 메뉴">
          <PlusIcon color={Palette.ink} size={26} />
        </Pressable>
      </View>

      <Modal visible={spot !== null} transparent animationType="none" onRequestClose={close}>
        <Animated.View style={[styles.dim, dimStyle]}>
          <Pressable style={styles.fill} onPress={close} accessibilityLabel="닫기" />
        </Animated.View>
        {spot && (
          <View style={[styles.menu, { left: spot.x + FAB - MENU_WIDTH, top: spot.y - 2 * STEP }]} pointerEvents="box-none">
            {/* 위에서부터: 내가 쓴 글(버튼에서 두 칸 위), 글쓰기(한 칸 위) */}
            <MenuItem label="내가 쓴 글" steps={2} progress={progress} onPress={() => go('/community/mine')}>
              <CommunityIcon color={Palette.ink} />
            </MenuItem>
            <MenuItem label="글쓰기" steps={1} accent progress={progress} onPress={() => go('/posts/write')}>
              <PencilIcon color={Palette.ink} />
            </MenuItem>
            <Pressable style={styles.fab} onPress={close} accessibilityRole="button" accessibilityLabel="메뉴 닫기">
              <Animated.View style={iconStyle}>
                <PlusIcon color={Palette.ink} size={26} />
              </Animated.View>
            </Pressable>
          </View>
        )}
      </Modal>
      {gate.sheet}
    </>
  );
}

const FAB = 56; // + 버튼 크기
const SMALL = 48; // 메뉴 동그라미 크기
const MENU_WIDTH = 220;
const STEP = SMALL + 12; // 메뉴 한 칸의 높이 (동그라미 + 간격)
const OPEN_MS = 260;
const CLOSE_MS = 200;
const EASE_OUT = Easing.bezier(0.33, 1, 0.68, 1); // 빠르게 시작해서 부드럽게 멈춤

/**
 * 메뉴 한 줄 (글자 + 동그라미). + 버튼 자리에서 위로 올라오며 나타나요.
 * steps: + 버튼에서 몇 칸 위인지. 먼 것(2칸)은 조금 늦게 출발해서 차례로 펼쳐지는 느낌을 줘요
 */
function MenuItem({
  label,
  steps,
  accent,
  progress,
  onPress,
  children,
}: {
  label: string;
  steps: number;
  accent?: boolean;
  progress: SharedValue<number>;
  onPress: () => void;
  children: ReactNode;
}) {
  const from = steps * STEP + (FAB - SMALL) / 2; // 처음엔 + 버튼과 같은 높이에 겹쳐 있어요
  const start = steps === 1 ? 0 : 0.2;
  const style = useAnimatedStyle(() => {
    const t = interpolate(progress.get(), [start, start + 0.8], [0, 1], 'clamp');
    return { opacity: t, transform: [{ translateY: (1 - t) * from }, { scale: 0.6 + 0.4 * t }] };
  });
  return (
    <Animated.View style={style}>
      <Pressable style={styles.menuItem} onPress={onPress} accessibilityRole="button" accessibilityLabel={label}>
        <Text style={styles.menuLabel}>{label}</Text>
        <View style={[styles.menuCircle, accent && styles.menuCircleAccent]}>{children}</View>
      </Pressable>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  topBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 12,
    paddingBottom: 8,
  },
  iconButton: {
    width: 40,
    height: 40,
    alignItems: 'center',
    justifyContent: 'center',
  },
  topTitle: {
    flex: 1,
    textAlign: 'center',
    fontSize: 18,
    fontWeight: '700',
    color: Palette.ink,
  },
  chips: {
    flexDirection: 'row',
    gap: 8,
  },
  chip: {
    paddingVertical: 8,
    paddingHorizontal: 16,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: Palette.border,
    backgroundColor: Palette.surface,
  },
  chipOn: {
    borderColor: Palette.ink,
    backgroundColor: Palette.ink,
  },
  chipText: {
    fontSize: 14,
    fontWeight: '700',
    color: Palette.ink,
  },
  chipTextOn: {
    color: Palette.accent,
  },
  dropButton: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingVertical: 8,
    paddingLeft: 14,
    paddingRight: 10,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: Palette.border,
    backgroundColor: Palette.surface,
  },
  dropMenu: {
    position: 'absolute',
    minWidth: 120,
    paddingVertical: 6,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: Palette.border,
    backgroundColor: Palette.surface,
    shadowColor: '#000000',
    shadowOpacity: 0.08,
    shadowRadius: 12,
    shadowOffset: { width: 0, height: 4 },
    elevation: 4,
  },
  dropRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
    paddingVertical: 10,
    paddingHorizontal: 16,
  },
  dropLabel: {
    fontSize: 14,
    fontWeight: '500',
    color: Palette.muted,
  },
  dropLabelOn: {
    fontWeight: '700',
    color: Palette.ink,
  },
  card: {
    paddingHorizontal: 16,
    borderRadius: 20,
    borderWidth: 1,
    borderColor: Palette.border,
    backgroundColor: Palette.surface,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingVertical: 14,
  },
  rowText: {
    flex: 1,
    gap: 4,
  },
  thumb: {
    width: 56,
    height: 56,
    borderRadius: 10,
    backgroundColor: Palette.border,
  },
  rowLine: {
    borderTopWidth: 1,
    borderTopColor: Palette.border,
  },
  rowTitle: {
    fontSize: 15,
    fontWeight: '700',
    color: Palette.ink,
  },
  rowPreview: {
    fontSize: 13,
    color: Palette.muted,
  },
  meta: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  metaText: {
    fontSize: 12,
    color: Palette.hint,
  },
  empty: {
    paddingVertical: 40,
    textAlign: 'center',
    fontSize: 14,
    color: Palette.hint,
  },
  more: {
    height: 48,
    borderRadius: 999,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: Palette.border,
    backgroundColor: Palette.surface,
  },
  moreLabel: {
    fontSize: 14,
    fontWeight: '700',
    color: Palette.ink,
  },
  moreError: {
    textAlign: 'center',
    fontSize: 13,
    color: Palette.alert,
  },
  avatar: {
    overflow: 'hidden', // 사진을 동그랗게 잘라요
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarText: {
    fontWeight: '700',
    color: Palette.ink,
  },
  fabWrap: {
    position: 'absolute',
    right: 20,
    bottom: 16,
  },
  fab: {
    width: FAB,
    height: FAB,
    borderRadius: FAB / 2,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: Palette.accent,
  },
  dim: {
    ...StyleSheet.absoluteFill,
    backgroundColor: 'rgba(0, 0, 0, 0.45)',
  },
  fill: {
    flex: 1,
  },
  menu: {
    position: 'absolute',
    width: MENU_WIDTH,
    alignItems: 'flex-end',
    gap: 12,
  },
  menuItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    marginRight: (FAB - SMALL) / 2,
  },
  menuLabel: {
    paddingVertical: 7,
    paddingHorizontal: 14,
    borderRadius: 999,
    overflow: 'hidden',
    fontSize: 14,
    fontWeight: '700',
    color: Palette.ink,
    backgroundColor: Palette.surface,
  },
  menuCircle: {
    width: SMALL,
    height: SMALL,
    borderRadius: SMALL / 2,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: Palette.border,
    backgroundColor: Palette.surface,
  },
  menuCircleAccent: {
    borderColor: Palette.accent,
    backgroundColor: Palette.accent,
  },
});
