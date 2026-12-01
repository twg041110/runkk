import AsyncStorage from '@react-native-async-storage/async-storage';

const SAVED_COURSES_KEY = '@runkk_saved_courses_v1';
const MY_POSTS_KEY = '@runkk_my_posts_v1';

export interface SavedCourseItem {
  id: string;
  name: string;
  location: string;
  distanceKm: number;
  level: string;
  savedAt: string;
}

export interface CommunityPostItem {
  id: string;
  author: string;
  isMine: boolean;
  category: string;
  title: string;
  content: string;
  timeLabel: string;
  likes: number;
  comments: number;
}

// 1. 저장한 코스 불러오기 (초기값: [])
export async function getSavedCourses(): Promise<SavedCourseItem[]> {
  try {
    const raw = await AsyncStorage.getItem(SAVED_COURSES_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

// 코스 저장 / 해제 토글
export async function toggleSavedCourse(
  course: Omit<SavedCourseItem, 'savedAt'>
): Promise<{ list: SavedCourseItem[]; isSaved: boolean }> {
  const existing = await getSavedCourses();
  const exists = existing.some((c) => c.id === course.id);

  let nextList: SavedCourseItem[];
  let isSaved: boolean;

  if (exists) {
    nextList = existing.filter((c) => c.id !== course.id);
    isSaved = false;
  } else {
    nextList = [
      { ...course, savedAt: '방금 저장함' },
      ...existing,
    ];
    isSaved = true;
  }

  await AsyncStorage.setItem(SAVED_COURSES_KEY, JSON.stringify(nextList));
  return { list: nextList, isSaved };
}

export async function clearSavedCourses(): Promise<void> {
  await AsyncStorage.removeItem(SAVED_COURSES_KEY);
}

// 2. 내가 쓴 글 불러오기 (초기값: [])
export async function getMyPosts(): Promise<CommunityPostItem[]> {
  try {
    const raw = await AsyncStorage.getItem(MY_POSTS_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

// 새 게시글 작성 (내가 쓴 글로 저장)
export async function addMyPost(
  post: Omit<CommunityPostItem, 'id' | 'isMine' | 'timeLabel' | 'likes' | 'comments'>
): Promise<CommunityPostItem[]> {
  const existing = await getMyPosts();
  const newPost: CommunityPostItem = {
    ...post,
    id: `post-${Date.now()}`,
    isMine: true,
    timeLabel: '방금 전',
    likes: 0,
    comments: 0,
  };
  const updated = [newPost, ...existing];
  await AsyncStorage.setItem(MY_POSTS_KEY, JSON.stringify(updated));
  return updated;
}

export async function deleteMyPost(id: string): Promise<CommunityPostItem[]> {
  const existing = await getMyPosts();
  const updated = existing.filter((p) => p.id !== id);
  await AsyncStorage.setItem(MY_POSTS_KEY, JSON.stringify(updated));
  return updated;
}

export async function clearMyPosts(): Promise<void> {
  await AsyncStorage.removeItem(MY_POSTS_KEY);
}