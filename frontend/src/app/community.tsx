import React, { useState, useCallback } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  TextInput,
  Modal,
  Pressable,
  Alert,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Feather } from '@expo/vector-icons';
import { useRouter, useLocalSearchParams, useFocusEffect } from 'expo-router';
import {
  getMyPosts,
  addMyPost,
  deleteMyPost,
  CommunityPostItem,
} from '../utils/userContentStorage';

const Palette = {
  background: '#F4F5F7',
  ink: '#212124',
  muted: '#767676',
  subText: '#8E9299',
  surface: '#FFFFFF',
  border: '#E5E5E5',
  accent: '#D9FA4B',
};

export default function CommunityScreen() {
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const params = useLocalSearchParams<{ initialFilter?: 'all' | 'mine' }>();

  const [filter, setFilter] = useState<'all' | 'mine'>(
    params.initialFilter === 'mine' ? 'mine' : 'all'
  );
  const [posts, setPosts] = useState<CommunityPostItem[]>([]);

  // 글쓰기 모달 상태
  const [isWriteVisible, setIsWriteVisible] = useState(false);
  const [category, setCategory] = useState('러닝 인증');
  const [title, setTitle] = useState('');
  const [content, setContent] = useState('');

  useFocusEffect(
    useCallback(() => {
      getMyPosts().then(setPosts);
    }, [])
  );

  const handleCreatePost = async () => {
    if (!title.trim() || !content.trim()) {
      Alert.alert('내용 입력', '제목과 내용을 모두 입력해 주세요.');
      return;
    }

    const updated = await addMyPost({
      author: '진환',
      category,
      title: title.trim(),
      content: content.trim(),
    });

    setPosts(updated);
    setTitle('');
    setContent('');
    setIsWriteVisible(false);
  };

  const handleDeletePost = (id: string) => {
    Alert.alert('게시글 삭제', '작성한 글을 삭제할까요?', [
      { text: '취소', style: 'cancel' },
      {
        text: '삭제',
        style: 'destructive',
        onPress: async () => {
          const updated = await deleteMyPost(id);
          setPosts(updated);
        },
      },
    ]);
  };

  const displayedPosts =
    filter === 'mine' ? posts.filter((p) => p.isMine) : posts;

  return (
    <View style={[styles.screen, { paddingTop: insets.top }]}>
      {/* 헤더 */}
      <View style={styles.header}>
        <TouchableOpacity style={styles.backBtn} onPress={() => router.back()}>
          <Feather name="chevron-left" size={26} color={Palette.ink} />
        </TouchableOpacity>
        <Text style={styles.headerTitle}>
          {filter === 'mine' ? '내가 쓴 글' : '커뮤니티'}
        </Text>
        <TouchableOpacity
          style={styles.writeHeaderBtn}
          onPress={() => setIsWriteVisible(true)}
        >
          <Text style={styles.writeHeaderText}>글쓰기</Text>
        </TouchableOpacity>
      </View>

      {/* 전체 / 내가 쓴 글 탭 */}
      <View style={styles.tabRow}>
        <TouchableOpacity
          style={[styles.tabChip, filter === 'all' && styles.tabChipActive]}
          onPress={() => setFilter('all')}
        >
          <Text style={[styles.tabText, filter === 'all' && styles.tabTextActive]}>
            전체 글
          </Text>
        </TouchableOpacity>

        <TouchableOpacity
          style={[styles.tabChip, filter === 'mine' && styles.tabChipActive]}
          onPress={() => setFilter('mine')}
        >
          <Text style={[styles.tabText, filter === 'mine' && styles.tabTextActive]}>
            내가 쓴 글 ({posts.length})
          </Text>
        </TouchableOpacity>
      </View>

      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.content}>
        {displayedPosts.length === 0 ? (
          <View style={styles.emptyCard}>
            <View style={styles.emptyIconCircle}>
              <Feather name="edit-3" size={24} color={Palette.subText} />
            </View>
            <Text style={styles.emptyTitle}>아직 작성된 글이 없어요</Text>
            <Text style={styles.emptySub}>
              오늘 달린 소감이나 러닝 팁을{'\n'}첫 게시글로 남겨보세요!
            </Text>
            <TouchableOpacity
              style={styles.emptyWriteBtn}
              activeOpacity={0.85}
              onPress={() => setIsWriteVisible(true)}
            >
              <Text style={styles.emptyWriteBtnText}>첫 글 작성하기</Text>
            </TouchableOpacity>
          </View>
        ) : (
          displayedPosts.map((post) => (
            <View key={post.id} style={styles.postCard}>
              <View style={styles.postTopRow}>
                <View style={styles.categoryTag}>
                  <Text style={styles.categoryTagText}>{post.category}</Text>
                </View>

                <TouchableOpacity onPress={() => handleDeletePost(post.id)}>
                  <Feather name="trash-2" size={16} color={Palette.subText} />
                </TouchableOpacity>
              </View>

              <Text style={styles.postTitle}>{post.title}</Text>
              <Text style={styles.postBody}>{post.content}</Text>

              <View style={styles.postFooter}>
                <Text style={styles.postMeta}>
                  {post.author} · {post.timeLabel}
                </Text>
                <Text style={styles.postMeta}>
                  좋아요 {post.likes} · 댓글 {post.comments}
                </Text>
              </View>
            </View>
          ))
        )}

        <View style={{ height: 80 }} />
      </ScrollView>

      {/* 글쓰기 바텀 시트 모달 */}
      <Modal
        visible={isWriteVisible}
        transparent
        animationType="slide"
        onRequestClose={() => setIsWriteVisible(false)}
      >
        <Pressable style={styles.modalBackdrop} onPress={() => setIsWriteVisible(false)}>
          <Pressable
            style={[styles.sheetContainer, { paddingBottom: Math.max(insets.bottom, 24) }]}
            onPress={(e) => e.stopPropagation()}
          >
            <View style={styles.sheetHandle} />
            <Text style={styles.sheetTitle}>새 글 작성</Text>

            <View style={styles.catRow}>
              {['러닝 인증', '코스 추천', '질문'].map((cat) => (
                <TouchableOpacity
                  key={cat}
                  style={[styles.catChip, category === cat && styles.catChipActive]}
                  onPress={() => setCategory(cat)}
                >
                  <Text
                    style={[
                      styles.catChipText,
                      category === cat && styles.catChipTextActive,
                    ]}
                  >
                    {cat}
                  </Text>
                </TouchableOpacity>
              ))}
            </View>

            <TextInput
              style={styles.titleInput}
              placeholder="제목을 입력하세요"
              placeholderTextColor="#9CA3AF"
              value={title}
              onChangeText={setTitle}
            />

            <TextInput
              style={styles.bodyInput}
              placeholder="오늘 러닝은 어떠셨나요?"
              placeholderTextColor="#9CA3AF"
              value={content}
              onChangeText={setContent}
              multiline
              textAlignVertical="top"
            />

            <TouchableOpacity
              style={styles.submitBtn}
              activeOpacity={0.85}
              onPress={handleCreatePost}
            >
              <Text style={styles.submitBtnText}>등록하기</Text>
            </TouchableOpacity>
          </Pressable>
        </Pressable>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: Palette.background },
  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 16, height: 52 },
  backBtn: { width: 52, height: 40, justifyContent: 'center' },
  writeHeaderBtn: { width: 52, height: 40, alignItems: 'flex-end', justifyContent: 'center' },
  writeHeaderText: { fontSize: 14, fontWeight: '800', color: Palette.ink },
  headerTitle: { fontSize: 18, fontWeight: '900', color: Palette.ink },
  tabRow: { flexDirection: 'row', paddingHorizontal: 20, gap: 8, marginBottom: 12 },
  tabChip: { paddingHorizontal: 14, paddingVertical: 8, borderRadius: 999, backgroundColor: Palette.surface, borderWidth: 1, borderColor: Palette.border },
  tabChipActive: { backgroundColor: Palette.ink, borderColor: Palette.ink },
  tabText: { fontSize: 13, fontWeight: '700', color: Palette.muted },
  tabTextActive: { color: Palette.accent },
  content: { paddingHorizontal: 20, paddingTop: 4 },
  emptyCard: { backgroundColor: Palette.surface, borderRadius: 24, paddingVertical: 56, paddingHorizontal: 24, alignItems: 'center', borderWidth: 1, borderColor: Palette.border, marginTop: 8 },
  emptyIconCircle: { width: 56, height: 56, borderRadius: 28, backgroundColor: Palette.background, alignItems: 'center', justifyContent: 'center', marginBottom: 16 },
  emptyTitle: { fontSize: 17, fontWeight: '900', color: Palette.ink, marginBottom: 8 },
  emptySub: { fontSize: 14, color: Palette.muted, textAlign: 'center', lineHeight: 20, marginBottom: 22 },
  emptyWriteBtn: { backgroundColor: Palette.ink, paddingHorizontal: 22, paddingVertical: 13, borderRadius: 999 },
  emptyWriteBtnText: { fontSize: 14, fontWeight: '800', color: Palette.accent },
  postCard: { backgroundColor: Palette.surface, borderRadius: 20, padding: 20, borderWidth: 1, borderColor: Palette.border, marginBottom: 12 },
  postTopRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 10 },
  categoryTag: { backgroundColor: Palette.background, paddingHorizontal: 10, paddingVertical: 4, borderRadius: 999 },
  categoryTagText: { fontSize: 11, fontWeight: '700', color: Palette.ink },
  postTitle: { fontSize: 16, fontWeight: '900', color: Palette.ink, marginBottom: 6 },
  postBody: { fontSize: 14, color: Palette.muted, lineHeight: 20, marginBottom: 14 },
  postFooter: { flexDirection: 'row', justifyContent: 'space-between' },
  postMeta: { fontSize: 12, color: Palette.subText },
  modalBackdrop: { flex: 1, backgroundColor: 'rgba(0,0,0,0.45)', justifyContent: 'flex-end' },
  sheetContainer: { backgroundColor: Palette.surface, borderTopLeftRadius: 28, borderTopRightRadius: 28, paddingHorizontal: 24, paddingTop: 12 },
  sheetHandle: { width: 44, height: 4, borderRadius: 2, backgroundColor: '#D1D5DB', alignSelf: 'center', marginBottom: 18 },
  sheetTitle: { fontSize: 20, fontWeight: '900', color: Palette.ink, marginBottom: 14 },
  catRow: { flexDirection: 'row', gap: 8, marginBottom: 14 },
  catChip: { paddingHorizontal: 12, paddingVertical: 7, borderRadius: 999, backgroundColor: Palette.background },
  catChipActive: { backgroundColor: Palette.ink },
  catChipText: { fontSize: 12, fontWeight: '700', color: Palette.muted },
  catChipTextActive: { color: Palette.accent },
  titleInput: { height: 48, borderRadius: 14, borderWidth: 1, borderColor: Palette.border, backgroundColor: Palette.background, paddingHorizontal: 16, fontSize: 15, color: Palette.ink, marginBottom: 10 },
  bodyInput: { height: 110, borderRadius: 14, borderWidth: 1, borderColor: Palette.border, backgroundColor: Palette.background, padding: 16, fontSize: 15, color: Palette.ink, marginBottom: 16 },
  submitBtn: { height: 54, borderRadius: 16, backgroundColor: Palette.ink, alignItems: 'center', justifyContent: 'center' },
  submitBtnText: { fontSize: 16, fontWeight: '900', color: Palette.accent },
});