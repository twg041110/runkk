import React, { useState, useCallback } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Feather } from '@expo/vector-icons';
import { useRouter, useFocusEffect } from 'expo-router';
import {
  getSavedCourses,
  toggleSavedCourse,
  SavedCourseItem,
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

export default function SavedCoursesScreen() {
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const [courses, setCourses] = useState<SavedCourseItem[]>([]);

  useFocusEffect(
    useCallback(() => {
      getSavedCourses().then(setCourses);
    }, [])
  );

  const handleUnsave = async (item: SavedCourseItem) => {
    const { list } = await toggleSavedCourse({
      id: item.id,
      name: item.name,
      location: item.location,
      distanceKm: item.distanceKm,
      level: item.level,
    });
    setCourses(list);
  };

  return (
    <View style={[styles.screen, { paddingTop: insets.top }]}>
      <View style={styles.header}>
        <TouchableOpacity style={styles.backBtn} onPress={() => router.back()}>
          <Feather name="chevron-left" size={26} color={Palette.ink} />
        </TouchableOpacity>
        <Text style={styles.headerTitle}>저장한 코스</Text>
        <View style={styles.backBtn} />
      </View>

      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.content}>
        {courses.length === 0 ? (
          <View style={styles.emptyCard}>
            <View style={styles.emptyIconCircle}>
              <Feather name="bookmark" size={24} color={Palette.subText} />
            </View>
            <Text style={styles.emptyTitle}>저장한 코스가 없어요</Text>
            <Text style={styles.emptySub}>
              마음에 드는 러닝 코스를 저장하면{'\n'}언제든 빠르게 찾아 달릴 수 있어요.
            </Text>
            <TouchableOpacity
              style={styles.goCourseBtn}
              activeOpacity={0.85}
              onPress={() => router.push('/course' as any)}
            >
              <Text style={styles.goCourseBtnText}>코스 둘러보기</Text>
            </TouchableOpacity>
          </View>
        ) : (
          <View style={styles.listCard}>
            {courses.map((item, idx) => (
              <View
                key={item.id}
                style={[
                  styles.courseRow,
                  idx < courses.length - 1 && styles.rowBorder,
                ]}
              >
                <View style={styles.courseInfo}>
                  <Text style={styles.courseTitle}>{item.name}</Text>
                  <Text style={styles.courseMeta}>
                    {item.location} · {item.distanceKm}km · {item.level}
                  </Text>
                </View>

                <View style={styles.rowActions}>
                  <TouchableOpacity
                    style={styles.runBtn}
                    activeOpacity={0.85}
                    onPress={() =>
                      router.push({
                        pathname: '/countdown' as any,
                        params: { modeTitle: item.name },
                      })
                    }
                  >
                    <Text style={styles.runBtnText}>달리기</Text>
                  </TouchableOpacity>

                  <TouchableOpacity
                    style={styles.bookmarkBtn}
                    onPress={() => handleUnsave(item)}
                  >
                    <Feather name="bookmark" size={18} color={Palette.ink} />
                  </TouchableOpacity>
                </View>
              </View>
            ))}
          </View>
        )}

        <View style={{ height: 80 }} />
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: Palette.background },
  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 16, height: 52 },
  backBtn: { width: 44, height: 40, justifyContent: 'center' },
  headerTitle: { fontSize: 18, fontWeight: '900', color: Palette.ink },
  content: { paddingHorizontal: 20, paddingTop: 10 },
  emptyCard: { backgroundColor: Palette.surface, borderRadius: 24, paddingVertical: 56, paddingHorizontal: 24, alignItems: 'center', borderWidth: 1, borderColor: Palette.border, marginTop: 12 },
  emptyIconCircle: { width: 56, height: 56, borderRadius: 28, backgroundColor: Palette.background, alignItems: 'center', justifyContent: 'center', marginBottom: 16 },
  emptyTitle: { fontSize: 17, fontWeight: '900', color: Palette.ink, marginBottom: 8 },
  emptySub: { fontSize: 14, color: Palette.muted, textAlign: 'center', lineHeight: 20, marginBottom: 22 },
  goCourseBtn: { backgroundColor: Palette.ink, paddingHorizontal: 22, paddingVertical: 13, borderRadius: 999 },
  goCourseBtnText: { fontSize: 14, fontWeight: '800', color: Palette.accent },
  listCard: { backgroundColor: Palette.surface, borderRadius: 22, paddingHorizontal: 18, borderWidth: 1, borderColor: Palette.border },
  courseRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingVertical: 18, gap: 10 },
  rowBorder: { borderBottomWidth: 1, borderBottomColor: '#F1F2F4' },
  courseInfo: { flex: 1, gap: 4 },
  courseTitle: { fontSize: 16, fontWeight: '800', color: Palette.ink },
  courseMeta: { fontSize: 13, color: Palette.muted },
  rowActions: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  runBtn: { backgroundColor: Palette.ink, paddingHorizontal: 14, paddingVertical: 8, borderRadius: 999 },
  runBtnText: { fontSize: 12, fontWeight: '800', color: Palette.accent },
  bookmarkBtn: { width: 36, height: 36, borderRadius: 18, backgroundColor: Palette.accent, alignItems: 'center', justifyContent: 'center' },
});