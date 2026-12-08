/**
 * 커뮤니티 글 · 댓글을 서버에서 받아 화면에서 쓰기 좋은 모양으로 바꿔요 (backend PostDto)
 *
 * 서버 주소 (자세한 건 backend/API.md)
 * - 글 목록: GET /api/posts?board=&keyword=&sort=latest|popular&period=today|week|all&page=&size=
 * - 내가 쓴 글: GET /api/posts/me
 * - 글 상세: GET /api/posts/{id}, 글쓰기 POST /api/posts, 수정 PUT /api/posts/{id}, 삭제 DELETE /api/posts/{id}
 * - 좋아요: POST · DELETE /api/posts/{id}/like
 * - 댓글: GET · POST /api/posts/{id}/comments (답글은 parentId), 댓글 삭제 DELETE /api/posts/comments/{id}
 */
import type { BoardKey } from '@/constants/community';
import { api } from '@/lib/api';

/** 서버가 목록을 나눠서(페이지) 줄 때의 모양 (backend PageResponse) */
export type Page<T> = { content: T[]; page: number; size: number; totalElements: number; hasNext: boolean };

type ServerAuthor = { memberId: number; nickname: string; profileImageUrl: string | null };

type ServerSummary = {
  postId: number;
  boardType: BoardKey;
  title: string;
  preview: string;
  runLocation: string | null;
  author: ServerAuthor;
  likeCount: number;
  commentCount: number;
  liked: boolean;
  thumbnailUrl: string | null; // 첫 사진 ("/uploads/…", 없으면 null)
  createdAt: string; // "2026-12-03T09:10:00" (한국 시각, 폰도 한국 시각이라고 보고 계산해요)
};

/** 글에 붙인 러닝 기록 (backend RunDto.Summary 중 쓰는 값만) */
export type RunSummary = {
  recordId: number;
  distanceKm: number;
  durationSec: number;
  avgPaceSec: number | null;
  startedAt: string;
  courseName: string | null;
};

type ServerDetail = ServerSummary & {
  content: string;
  imageUrls: string[];
  record: RunSummary | null;
  mine: boolean;
  crewId: number | null;
};

type ServerComment = {
  commentId: number;
  parentId: number | null;
  author: ServerAuthor | null; // 지운 댓글이면 null
  content: string;
  deleted: boolean;
  mine: boolean;
  createdAt: string;
};

/** 목록 카드 하나 */
export type Post = {
  id: number;
  board: BoardKey;
  title: string;
  preview: string; // 목록에 보이는 본문 앞부분
  author: string;
  authorId: number;
  authorPhoto: string | null; // 글쓴이 프로필 사진 ("/uploads/…", 없으면 null)
  place: string | null; // 달린 곳
  ago: string; // "10분 전"
  likes: number;
  comments: number;
  thumbnail: string | null; // 목록 오른쪽 작은 사진 (첫 사진, lib/photos.ts의 photoUrl로 보여 줘요)
};

/** 글 상세 */
export type PostDetail = Post & {
  content: string;
  photos: string[]; // 사진 주소들 ("/uploads/…", 올린 순서)
  liked: boolean;
  mine: boolean; // 내가 쓴 글이면 ··· 메뉴에 수정 · 삭제
  crewId: number | null; // 크루 모집 글이면 글쓴이의 크루 번호 (크루가 없거나 해체됐으면 null)
  record: RunSummary | null;
};

export type Comment = {
  id: number;
  parentId: number | null; // 답글이면 원래 댓글 번호
  author: string; // 지운 댓글이면 빈 글자
  authorId: number | null; // 지운 댓글이면 null (프로필 보기에 써요)
  authorPhoto: string | null; // 댓글 쓴 사람 프로필 사진 (없으면 null)
  ago: string;
  text: string;
  deleted: boolean;
  mine: boolean;
};

function toPost(s: ServerSummary): Post {
  return {
    id: s.postId,
    board: s.boardType,
    title: s.title,
    preview: s.preview,
    author: s.author.nickname,
    authorId: s.author.memberId,
    authorPhoto: s.author.profileImageUrl,
    place: s.runLocation,
    ago: timeAgo(s.createdAt),
    likes: s.likeCount,
    comments: s.commentCount,
    thumbnail: s.thumbnailUrl ?? null,
  };
}

/** "방금 · 5분 전 · 3시간 전 · 어제 · 4일 전 · 12월 1일" */
export function timeAgo(iso: string) {
  const then = new Date(iso);
  const minutes = Math.floor((Date.now() - then.getTime()) / 60000);
  if (minutes < 1) return '방금';
  if (minutes < 60) return `${minutes}분 전`;
  if (minutes < 24 * 60) return `${Math.floor(minutes / 60)}시간 전`;
  const days = Math.floor(minutes / (24 * 60));
  if (days === 1) return '어제';
  if (days < 7) return `${days}일 전`;
  return `${then.getMonth() + 1}월 ${then.getDate()}일`;
}

/** 글 목록 한 페이지. path는 "/api/posts?board=FREE&sort=latest"처럼 조건까지 붙인 주소 */
export async function fetchPostPage(path: string, page: number, size: number): Promise<Page<Post>> {
  const sep = path.includes('?') ? '&' : '?';
  const res = await api<Page<ServerSummary>>('GET', `${path}${sep}page=${page}&size=${size}`);
  return { ...res, content: res.content.map(toPost) };
}

export async function fetchPost(id: number): Promise<PostDetail> {
  const d = await api<ServerDetail>('GET', `/api/posts/${id}`);
  return { ...toPost(d), content: d.content, photos: d.imageUrls ?? [], liked: d.liked, mine: d.mine, crewId: d.crewId ?? null, record: d.record };
}

export async function fetchComments(postId: number): Promise<Comment[]> {
  const list = await api<ServerComment[]>('GET', `/api/posts/${postId}/comments`);
  return list.map(toComment);
}

export function toComment(c: ServerComment): Comment {
  return {
    id: c.commentId,
    parentId: c.parentId,
    author: c.author?.nickname ?? '',
    authorId: c.author?.memberId ?? null,
    authorPhoto: c.author?.profileImageUrl ?? null,
    ago: timeAgo(c.createdAt),
    text: c.content,
    deleted: c.deleted,
    mine: c.mine,
  };
}

export async function addComment(postId: number, content: string, parentId: number | null) {
  return toComment(await api<ServerComment>('POST', `/api/posts/${postId}/comments`, { content, parentId }));
}

/** 좋아요 누르기 / 취소. 서버가 바뀐 상태와 개수를 돌려줘요 */
export function toggleLike(postId: number, liked: boolean) {
  return api<{ liked: boolean; likeCount: number }>(liked ? 'DELETE' : 'POST', `/api/posts/${postId}/like`);
}

/** 글쓰기 · 수정에 보내는 값 */
// runLocation(달린 곳)은 아직 입력칸이 없어요. 수정할 때 원래 값이 지워지지 않게 그대로 다시 보내요
// imageUrls: 서버에 올린 사진 주소들 (순서대로). 수정할 때 뺀 사진은 서버가 파일도 지워요
export type PostInput = {
  boardType: BoardKey;
  title: string;
  content: string;
  runLocation: string | null;
  recordId: number | null;
  imageUrls: string[];
};

/** 글쓰기(id 없음) 또는 수정(id 있음). 저장된 글 번호를 돌려줘요 */
export async function savePost(input: PostInput, id?: number) {
  const res = await api<{ postId: number }>(id ? 'PUT' : 'POST', id ? `/api/posts/${id}` : '/api/posts', input);
  return res.postId;
}
