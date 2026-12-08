/**
 * 크루 공지 상세 — 크루 탭 "공지"의 공지 칸을 누르면 열려요 (주소: /crew/notice/공지번호)
 *
 * 크루 탭에서는 공지 글이 두 줄까지만 보이고, 여기서 전체를 읽어요.
 * 크루장에게는 아래에 "공지 고치기" · "공지 지우기"가 보여요. 지우면 크루 탭으로 돌아가 안내가 떠요.
 */
import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { ConfirmDialog } from '@/components/common/confirm-dialog';
import { ScreenHeader } from '@/components/common/screen-header';
import { Toast } from '@/components/common/toast';
import { DetailState } from '@/components/crew/detail-parts';
import { NoticeEditSheet } from '@/components/crew/edit-sheets';
import { Palette } from '@/constants/theme';
import { useServerData } from '@/hooks/use-server-data';
import { errorMessage } from '@/lib/api';
import { setCrewNotice } from '@/lib/crew-detail';
import { editNotice, fetchCrewScreen, removeNotice } from '@/lib/crews';
import { formatClock, formatDate } from '@/utils/when';

export default function NoticeDetailScreen() {
  const insets = useSafeAreaInsets();
  const { id } = useLocalSearchParams<{ id: string }>();
  const { data, loading, error, reload } = useServerData(fetchCrewScreen);
  const [confirm, setConfirm] = useState(false);
  const [editing, setEditing] = useState(false); // 공지 고치기 시트
  const [toast, setToast] = useState('');

  const notice = data?.state === 'joined' ? data.notices.find((n) => String(n.noticeId) === id) : undefined;

  if (!notice || data?.state !== 'joined') {
    return (
      <View style={styles.screen}>
        <ScreenHeader title="공지" />
        <DetailState loading={loading} error={error} missing={'공지를 찾을 수 없어요.\n지워진 공지일 수 있어요.'} />
      </View>
    );
  }

  const remove = async () => {
    setConfirm(false);
    try {
      await removeNotice(notice.noticeId);
      setCrewNotice('공지를 지웠어요');
      router.back();
    } catch (e) {
      setToast(errorMessage(e));
    }
  };

  // 공지 고치기 (크루장만): 성공하면 true (시트를 닫아요)
  const save = async (title: string, content: string) => {
    try {
      await editNotice(notice.noticeId, title, content);
      await reload();
      setToast('공지를 고쳤어요');
      return true;
    } catch (e) {
      setToast(errorMessage(e));
      return false;
    }
  };

  return (
    <View style={styles.screen}>
      <ScreenHeader title="공지" />
      <ScrollView contentContainerStyle={[styles.content, { paddingBottom: 32 + insets.bottom }]}>
        <View style={styles.card}>
          <Text style={styles.crew}>{data.crew.crew.name}</Text>
          <Text style={styles.title}>{notice.title}</Text>
          <Text style={styles.meta}>
            {[notice.writer?.nickname, `${formatDate(notice.createdAt)} ${formatClock(notice.createdAt)}`].filter(Boolean).join(' · ')}
          </Text>
          <View style={styles.line} />
          <Text style={styles.body}>{notice.content}</Text>
        </View>

        {data.crew.iAmLeader ? (
          <View style={styles.leaderRow}>
            <Pressable style={styles.delete} onPress={() => setEditing(true)} accessibilityRole="button">
              <Text style={styles.editText}>공지 고치기</Text>
            </Pressable>
            <Pressable style={styles.delete} onPress={() => setConfirm(true)} accessibilityRole="button">
              <Text style={styles.deleteText}>공지 지우기</Text>
            </Pressable>
          </View>
        ) : null}
      </ScrollView>

      <ConfirmDialog
        visible={confirm}
        title="공지를 지울까요?"
        message="지운 공지는 되돌릴 수 없어요."
        confirmLabel="지우기"
        danger
        onConfirm={remove}
        onCancel={() => setConfirm(false)}
      />
      <NoticeEditSheet visible={editing} notice={notice} onClose={() => setEditing(false)} onSave={save} />
      <Toast message={toast} onHide={() => setToast('')} bottom={24 + insets.bottom} />
    </View>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: Palette.background,
  },
  content: {
    gap: 12,
    paddingHorizontal: 20,
    paddingTop: 8,
  },
  card: {
    gap: 8,
    padding: 20,
    borderRadius: 16,
    backgroundColor: Palette.surface,
  },
  crew: {
    fontSize: 13,
    fontWeight: '700',
    color: Palette.muted,
  },
  title: {
    fontSize: 20,
    fontWeight: '800',
    lineHeight: 27,
    color: Palette.ink,
  },
  meta: {
    fontSize: 13,
    color: Palette.hint,
  },
  line: {
    height: 1,
    marginVertical: 8,
    backgroundColor: Palette.border,
  },
  body: {
    fontSize: 16,
    lineHeight: 25,
    color: Palette.ink,
  },
  leaderRow: {
    flexDirection: 'row',
    justifyContent: 'center',
    gap: 28,
  },
  editText: {
    fontSize: 15,
    fontWeight: '700',
    color: Palette.ink,
  },
  delete: {
    alignItems: 'center',
    paddingVertical: 16,
  },
  deleteText: {
    fontSize: 15,
    fontWeight: '700',
    color: Palette.alert,
  },
});
