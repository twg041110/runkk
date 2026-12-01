/**
 * 글쓰기 (Figma: 글쓰기, 글쓰기 / 러닝 팁 · 장비 · 부상, 게시판 선택 오버레이)
 *
 * - 왼쪽 위 X: 닫기 / 오른쪽 위 등록 (제목과 내용을 다 쓰면 진해져요)
 * - 게시판 버튼을 누르면 아래에서 "게시판 선택" 시트가 올라와요
 * - 주소에 board가 있으면 그 게시판으로 시작해요 (예: /posts/write?board=TIP)
 *
 * TODO(API): 등록 POST /api/posts { boardType, title, content, recordId?, imageUrls? }
 * TODO: 러닝 기록 첨부 · 사진 추가는 아직 버튼만 있어요.
 */
import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { BottomSheet } from '@/components/common/bottom-sheet';
import { ChevronDownIcon, CloseIcon, ImageIcon, TrendIcon } from '@/components/common/icons';
import { BOARDS, findBoard, type BoardKey } from '@/constants/community';
import { Palette } from '@/constants/theme';

export default function WriteScreen() {
  const insets = useSafeAreaInsets();
  const params = useLocalSearchParams<{ board?: string }>();
  const [board, setBoard] = useState<BoardKey>(findBoard(params.board)?.key ?? 'FREE');
  const [pickBoard, setPickBoard] = useState(false);
  const [title, setTitle] = useState('');
  const [content, setContent] = useState('');
  const canPost = title.trim() !== '' && content.trim() !== '';

  const submit = () => {
    if (!canPost) return;
    // TODO(API): POST /api/posts 로 보내고, 성공하면 그 글 상세로 가요
    router.back();
  };

  return (
    <View style={[styles.screen, { paddingTop: insets.top + 8 }]}>
      <View style={styles.topBar}>
        <Pressable style={styles.iconButton} onPress={() => router.back()} hitSlop={8} accessibilityRole="button" accessibilityLabel="닫기">
          <CloseIcon color={Palette.ink} size={24} />
        </Pressable>
        <Text style={styles.topTitle}>글쓰기</Text>
        <Pressable
          style={[styles.postButton, !canPost && styles.postButtonOff]}
          onPress={submit}
          disabled={!canPost}
          accessibilityRole="button"
          accessibilityState={{ disabled: !canPost }}>
          <Text style={styles.postLabel}>등록</Text>
        </Pressable>
      </View>

      <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
        <Pressable style={styles.boardButton} onPress={() => setPickBoard(true)} accessibilityRole="button" accessibilityLabel="게시판 고르기">
          <Text style={styles.boardLabel}>{findBoard(board)?.name} 게시판</Text>
          <ChevronDownIcon color={Palette.accent} size={18} />
        </Pressable>

        <TextInput
          style={[styles.box, styles.titleInput]}
          value={title}
          onChangeText={setTitle}
          placeholder="제목을 입력하세요"
          placeholderTextColor={Palette.hint}
          maxLength={100}
        />
        <TextInput
          style={[styles.box, styles.bodyInput]}
          value={content}
          onChangeText={setContent}
          placeholder="러너들과 나누고 싶은 이야기를 적어보세요. 운동 기록을 함께 올리면 더 많은 응원을 받을 수 있어요."
          placeholderTextColor={Palette.hint}
          multiline
          textAlignVertical="top"
        />

        <View style={styles.attach}>
          <Pressable style={styles.attachButton} accessibilityRole="button">
            <TrendIcon color={Palette.ink} size={18} />
            <Text style={styles.attachLabel}>러닝 기록 첨부</Text>
          </Pressable>
          <Pressable style={styles.attachButton} accessibilityRole="button">
            <ImageIcon color={Palette.ink} size={18} />
            <Text style={styles.attachLabel}>사진 추가</Text>
          </Pressable>
        </View>
        <Text style={styles.notice}>커뮤니티 이용 규칙을 지켜주세요. 비방·광고성 글은 삭제될 수 있어요.</Text>
      </ScrollView>

      {/* 게시판 선택 시트 */}
      <BottomSheet visible={pickBoard} onClose={() => setPickBoard(false)}>
        <Text style={styles.sheetTitle}>게시판 선택</Text>
        <View style={styles.sheetList}>
          {BOARDS.map((b) => (
            <Pressable
              key={b.key}
              style={styles.sheetRow}
              onPress={() => {
                setBoard(b.key);
                setPickBoard(false);
              }}
              accessibilityRole="button"
              accessibilityState={{ selected: b.key === board }}>
              <View style={[styles.sheetIcon, { backgroundColor: b.color }]}>
                <Text style={styles.sheetIconText}>{b.short}</Text>
              </View>
              <Text style={styles.sheetName}>{b.name} 게시판</Text>
            </Pressable>
          ))}
        </View>
      </BottomSheet>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: Palette.background,
  },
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
    fontSize: 18,
    fontWeight: '800',
    color: Palette.ink,
  },
  postButton: {
    paddingVertical: 9,
    paddingHorizontal: 18,
    marginRight: 8,
    borderRadius: 999,
    backgroundColor: Palette.accent,
  },
  postButtonOff: {
    opacity: 0.45,
  },
  postLabel: {
    fontSize: 14,
    fontWeight: '800',
    color: Palette.ink,
  },
  content: {
    gap: 16,
    paddingTop: 8,
    paddingHorizontal: 20,
    paddingBottom: 24,
  },
  boardButton: {
    alignSelf: 'flex-start',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingVertical: 8,
    paddingLeft: 16,
    paddingRight: 12,
    borderRadius: 999,
    backgroundColor: Palette.ink,
  },
  boardLabel: {
    fontSize: 13,
    fontWeight: '800',
    color: Palette.accent,
  },
  box: {
    paddingHorizontal: 16,
    borderRadius: 20,
    borderWidth: 1,
    borderColor: Palette.border,
    fontSize: 15,
    color: Palette.ink,
    backgroundColor: Palette.surface,
  },
  titleInput: {
    height: 52,
    fontSize: 17,
    fontWeight: '700',
  },
  bodyInput: {
    height: 260,
    paddingTop: 16,
    lineHeight: 22,
  },
  attach: {
    flexDirection: 'row',
    gap: 8,
  },
  attachButton: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingVertical: 10,
    paddingHorizontal: 16,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: Palette.border,
    backgroundColor: Palette.surface,
  },
  attachLabel: {
    fontSize: 13,
    fontWeight: '700',
    color: Palette.ink,
  },
  notice: {
    fontSize: 12,
    color: Palette.muted,
  },
  sheetTitle: {
    fontSize: 18,
    fontWeight: '800',
    color: Palette.ink,
  },
  sheetList: {
    paddingVertical: 8,
  },
  sheetRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingVertical: 12,
  },
  sheetIcon: {
    width: 40,
    height: 40,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  sheetIconText: {
    fontSize: 15,
    fontWeight: '800',
    color: Palette.ink,
  },
  sheetName: {
    fontSize: 16,
    fontWeight: '700',
    color: Palette.ink,
  },
});
