/**
 * 서버에서 글 목록을 20개씩 받아 오는 훅 (게시판 · HOT · 내가 쓴 글 · 검색 결과)
 *
 * 쓰는 법: const list = usePostPages('/api/posts?board=FREE&sort=latest');
 * - path(조건)가 바뀌면 처음부터 다시 받아요 (예: 최신순 → 인기순)
 * - 화면에 다시 돌아올 때마다(글을 쓰거나 지우고 돌아왔을 때 등) 지금까지 본 만큼 새로 받아요
 * - loadMore(): 다음 20개를 아래에 붙여요 ("더 보기" 버튼)
 * 돌려주는 값: posts(받은 글, 처음 받는 중이면 undefined), hasNext(더 있는지), total(전체 개수), error(못 받았을 때 안내),
 *   loadingMore(더 받는 중), loadMore, retry(다시 시도)
 * path가 null이면 아무것도 받지 않아요 (검색어를 넣기 전 등)
 */
import { useFocusEffect } from 'expo-router';
import { useCallback, useEffect, useRef, useState } from 'react';

import { errorMessage } from '@/lib/api';
import { fetchPostPage, type Post } from '@/lib/posts';

const SIZE = 20;

export function usePostPages(path: string | null, size = SIZE) {
  // 결과에 path를 같이 적어 둬요. 조건이 바뀌면 옛 결과는 안 쓰고 다시 받아요
  const [result, setResult] = useState<{ path: string; posts: Post[]; pages: number; hasNext: boolean; total: number; error: string } | null>(null);
  const [loadingMore, setLoadingMore] = useState(false);
  const current = result?.path === path ? result : null;
  // 받는 사이 조건이 바뀌면 늦게 온 옛 결과를 버리려고 지금 조건과 본 페이지 수를 적어 둬요
  // (이 useEffect가 아래 useFocusEffect보다 먼저 돌아서, 조건이 바뀌면 본 페이지 수가 1로 돌아가 있어요)
  const latest = useRef(path);
  const pagesRef = useRef(1);
  useEffect(() => {
    latest.current = path;
    pagesRef.current = current?.pages ?? 1;
  });

  // 0 ~ count-1 페이지를 한꺼번에 다시 받아요
  const load = useCallback(
    (count: number) => {
      if (!path) return;
      Promise.all(Array.from({ length: count }, (_, i) => fetchPostPage(path, i, size)))
        .then((list) => {
          if (latest.current !== path) return;
          setResult({ path, posts: list.flatMap((p) => p.content), pages: count, hasNext: list[list.length - 1].hasNext, total: list[0].totalElements, error: '' });
        })
        .catch((e) => {
          if (latest.current !== path) return;
          setResult((old) => ({ path, posts: old?.path === path ? old.posts : [], pages: count, hasNext: false, total: old?.path === path ? old.total : 0, error: errorMessage(e) }));
        });
    },
    [path, size],
  );

  // 화면이 보일 때마다 (처음 열 때 + 다른 화면에서 돌아올 때 + 조건이 바뀔 때)
  // (본 페이지 수는 ref로 읽어요. "더 보기"로 늘어날 때마다 다시 받지 않게요)
  useFocusEffect(useCallback(() => load(pagesRef.current), [load]));

  const loadMore = () => {
    if (!path || !current?.hasNext || loadingMore) return;
    setLoadingMore(true);
    fetchPostPage(path, current.pages, size)
      .then((next) => {
        if (latest.current !== path) return;
        setResult({ path, posts: [...current.posts, ...next.content], pages: current.pages + 1, hasNext: next.hasNext, total: next.totalElements, error: '' });
      })
      .catch((e) => latest.current === path && setResult({ ...current, error: errorMessage(e) }))
      .finally(() => setLoadingMore(false));
  };

  return {
    // 오류가 났고 보여 줄 글도 없으면 undefined (가운데 "다시 시도")
    posts: current && !(current.error && current.posts.length === 0) ? current.posts : undefined,
    hasNext: current?.hasNext ?? false,
    total: current?.total ?? 0, // 조건에 맞는 글 전체 개수 (검색 결과 "N개")
    error: current?.error ?? '',
    loadingMore,
    loadMore,
    retry: () => {
      setResult(null);
      load(1);
    },
  };
}
