import React, { useCallback, useState } from 'react';
import {
  ActivityIndicator,
  SafeAreaView,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useFocusEffect, useRouter } from 'expo-router';
import { api } from '../lib/api';

type MyPostItem = {
  postId: number;
  boardType: string;
  title: string;
  preview: string;
  runLocation: string | null;
  likeCount: number;
  commentCount: number;
  createdAt: string;
};

const BOARD_LABEL: Record<string, string> = {
  FREE: '자유',
  COURSE: '코스 공유',
  CREW: '크루',
  QNA: '질문',
  RECORD: '기록',
};

function formatDate(iso: string) {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  return `${d.getFullYear()}.${String(d.getMonth() + 1).padStart(2, '0')}.${String(
    d.getDate()
  ).padStart(2, '0')}`;
}

export default function MyPostsScreen() {
  const router = useRouter();
  const [posts, setPosts] = useState<MyPostItem[]>([]);
  const [loading, setLoading] = useState(true);

  const loadMyPosts = useCallback(async () => {
    try {
      setLoading(true);
      const res = await api<{ content?: MyPostItem[] } | MyPostItem[]>(
        'GET',
        '/api/posts/me?size=50'
      );
      const list = Array.isArray(res) ? res : res?.content ?? [];
      setPosts(list);
    } catch {
      setPosts([]);
    } finally {
      setLoading(false);
    }
  }, []);

  useFocusEffect(
    useCallback(() => {
      loadMyPosts();
    }, [loadMyPosts])
  );

  return (
    <SafeAreaView style={styles.container}>
      <View style={styles.header}>
        <TouchableOpacity
          onPress={() => router.back()}
          style={styles.backBtn}
          hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
        >
          <Ionicons name="chevron-back" size={24} color="#17191C" />
        </TouchableOpacity>
        <Text style={styles.headerTitle}>내가 쓴 글</Text>
        <View style={styles.backBtn} />
      </View>

      <ScrollView
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
      >
        {loading ? (
          <View style={styles.emptyCard}>
            <ActivityIndicator size="small" color="#17191C" />
          </View>
        ) : posts.length === 0 ? (
          <View style={styles.emptyCard}>
            <Text style={styles.emptyTitle}>작성한 게시글이 없어요</Text>
            <Text style={styles.emptySub}>
              커뮤니티에 러닝 기록이나 코스 후기를 공유해 보세요.
            </Text>
          </View>
        ) : (
          <View style={styles.listCard}>
            {posts.map((post, idx) => (
              <TouchableOpacity
                key={post.postId}
                style={[
                  styles.postRow,
                  idx !== posts.length - 1 && styles.rowBorder,
                ]}
                onPress={() => router.push(`/posts/${post.postId}` as any)}
                activeOpacity={0.75}
              >
                <View style={styles.metaRow}>
                  <View style={styles.boardBadge}>
                    <Text style={styles.boardBadgeText}>
                      {BOARD_LABEL[post.boardType] ?? '커뮤니티'}
                    </Text>
                  </View>
                  <Text style={styles.dateText}>
                    {formatDate(post.createdAt)}
                  </Text>
                </View>

                <Text style={styles.postTitle} numberOfLines={1}>
                  {post.title}
                </Text>

                {!!post.preview && (
                  <Text style={styles.postPreview} numberOfLines={2}>
                    {post.preview}
                  </Text>
                )}

                <View style={styles.statsRow}>
                  <View style={styles.statItem}>
                    <Ionicons name="heart-outline" size={14} color="#8E939E" />
                    <Text style={styles.statText}>{post.likeCount}</Text>
                  </View>
                  <View style={styles.statItem}>
                    <Ionicons
                      name="chatbubble-outline"
                      size={14}
                      color="#8E939E"
                    />
                    <Text style={styles.statText}>{post.commentCount}</Text>
                  </View>
                </View>
              </TouchableOpacity>
            ))}
          </View>
        )}
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#F4F5F7',
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingVertical: 12,
  },
  backBtn: {
    width: 32,
    height: 32,
    justifyContent: 'center',
  },
  headerTitle: {
    fontSize: 18,
    fontWeight: '700',
    color: '#17191C',
  },
  scrollContent: {
    paddingHorizontal: 20,
    paddingTop: 8,
    paddingBottom: 60,
  },
  emptyCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 18,
    paddingVertical: 36,
    paddingHorizontal: 20,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#ECEEF2',
  },
  emptyTitle: {
    fontSize: 15,
    fontWeight: '700',
    color: '#17191C',
    marginBottom: 6,
  },
  emptySub: {
    fontSize: 13,
    color: '#9CA3AF',
    textAlign: 'center',
  },
  listCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 18,
    paddingHorizontal: 18,
    borderWidth: 1,
    borderColor: '#ECEEF2',
  },
  postRow: {
    paddingVertical: 16,
  },
  rowBorder: {
    borderBottomWidth: 1,
    borderBottomColor: '#F0F1F4',
  },
  metaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 8,
  },
  boardBadge: {
    backgroundColor: '#F3F4F6',
    paddingHorizontal: 9,
    paddingVertical: 3,
    borderRadius: 8,
  },
  boardBadgeText: {
    fontSize: 11.5,
    fontWeight: '600',
    color: '#6E737D',
  },
  dateText: {
    fontSize: 12,
    color: '#9CA3AF',
  },
  postTitle: {
    fontSize: 15.5,
    fontWeight: '700',
    color: '#17191C',
    marginBottom: 4,
  },
  postPreview: {
    fontSize: 13.5,
    color: '#6E737D',
    lineHeight: 19,
    marginBottom: 10,
  },
  statsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
  },
  statItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  statText: {
    fontSize: 12.5,
    color: '#8E939E',
    fontWeight: '500',
  },
});