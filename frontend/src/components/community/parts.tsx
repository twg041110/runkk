/**
 * 커뮤니티 화면들이 같이 쓰는 부품
 * - TopBar: 뒤로가기 + 가운데 제목 + 오른쪽 버튼 (게시판 목록 · 글 상세 · 챌린지 등)
 * - SearchButton: TopBar 오른쪽에 두는 돋보기 (검색 화면으로)
 * - Chips: 최신순 · 인기순 같은 고르기 버튼 줄
 * - PostList: 글 목록 카드 (누르면 글 상세)
 * - Avatar: 이름 첫 글자 동그라미
 * - WriteFab: 오른쪽 아래 + 버튼. 누르면 "내가 쓴 글 · 글쓰기" 메뉴가 펼쳐져요 (Figma: 글쓰기 메뉴 오버레이)
 */
import { router } from 'expo-router';
import { useRef, useState, type ComponentRef, type ReactNode } from 'react';
import { Modal, Pressable, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { ChevronLeftIcon, CloseIcon, CommunityIcon, HeartIcon, PencilIcon, PlusIcon, SearchIcon } from '@/components/common/icons';
import { avatarColor, findBoard, type Post } from '@/constants/community';
import { Palette } from '@/constants/theme';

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

export function SearchButton() {
  return (
    <Pressable onPress={() => router.push('/posts/search')} hitSlop={8} accessibilityRole="button" accessibilityLabel="검색">
      <SearchIcon color={Palette.ink} size={22} />
    </Pressable>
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

/** 글 목록 카드. showBoard면 아랫줄에 게시판 이름도 보여 줘요 (HOT · 내가 쓴 글 · 검색 결과) */
export function PostList({ posts, showBoard }: { posts: Post[]; showBoard?: boolean }) {
  if (posts.length === 0) return <Text style={styles.empty}>아직 글이 없어요</Text>;
  return (
    <View style={styles.card}>
      {posts.map((p, i) => (
        <Pressable
          key={p.id}
          style={[styles.row, i > 0 && styles.rowLine]}
          onPress={() => router.push({ pathname: '/posts/[id]', params: { id: p.id } })}
          accessibilityRole="button"
          accessibilityLabel={p.title}>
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
        </Pressable>
      ))}
    </View>
  );
}

export function Avatar({ name, size = 36 }: { name: string; size?: number }) {
  return (
    <View style={[styles.avatar, { width: size, height: size, borderRadius: size / 2, backgroundColor: avatarColor(name) }]}>
      <Text style={[styles.avatarText, { fontSize: size * 0.4 }]}>{name.slice(0, 1)}</Text>
    </View>
  );
}

export function WriteFab() {
  const fabRef = useRef<ComponentRef<typeof View>>(null);
  // 메뉴를 열 때 + 버튼 위치를 재 둬요. 메뉴(화면 전체를 덮는 창) 안의 X 버튼을 같은 자리에 두려고요
  const [spot, setSpot] = useState<{ x: number; y: number } | null>(null);

  const open = () => fabRef.current?.measureInWindow((x, y) => setSpot({ x, y }));
  const go = (path: '/posts/write' | '/community/mine') => {
    setSpot(null);
    router.push(path);
  };

  return (
    <>
      <View ref={fabRef} style={styles.fabWrap} collapsable={false}>
        <Pressable style={styles.fab} onPress={open} accessibilityRole="button" accessibilityLabel="글쓰기 메뉴">
          <PlusIcon color={Palette.ink} size={26} />
        </Pressable>
      </View>

      <Modal visible={spot !== null} transparent animationType="fade" onRequestClose={() => setSpot(null)}>
        <Pressable style={styles.dim} onPress={() => setSpot(null)} accessibilityLabel="닫기">
          {spot && (
            <View style={[styles.menu, { left: spot.x + FAB - MENU_WIDTH, top: spot.y - 2 * (SMALL + 12) }]}>
              <MenuItem label="내가 쓴 글" onPress={() => go('/community/mine')}>
                <CommunityIcon color={Palette.ink} />
              </MenuItem>
              <MenuItem label="글쓰기" accent onPress={() => go('/posts/write')}>
                <PencilIcon color={Palette.ink} />
              </MenuItem>
              <Pressable style={styles.fab} onPress={() => setSpot(null)} accessibilityRole="button" accessibilityLabel="메뉴 닫기">
                <CloseIcon color={Palette.ink} size={24} />
              </Pressable>
            </View>
          )}
        </Pressable>
      </Modal>
    </>
  );
}

const FAB = 56; // + 버튼 크기
const SMALL = 48; // 메뉴 동그라미 크기
const MENU_WIDTH = 220;

function MenuItem({ label, accent, onPress, children }: { label: string; accent?: boolean; onPress: () => void; children: ReactNode }) {
  return (
    <Pressable style={styles.menuItem} onPress={onPress} accessibilityRole="button" accessibilityLabel={label}>
      <Text style={styles.menuLabel}>{label}</Text>
      <View style={[styles.menuCircle, accent && styles.menuCircleAccent]}>{children}</View>
    </Pressable>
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
    fontWeight: '800',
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
  card: {
    paddingHorizontal: 16,
    borderRadius: 20,
    borderWidth: 1,
    borderColor: Palette.border,
    backgroundColor: Palette.surface,
  },
  row: {
    gap: 4,
    paddingVertical: 14,
  },
  rowLine: {
    borderTopWidth: 1,
    borderTopColor: Palette.border,
  },
  rowTitle: {
    fontSize: 15,
    fontWeight: '800',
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
  avatar: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarText: {
    fontWeight: '800',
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
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.45)',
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
