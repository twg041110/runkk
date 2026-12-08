/**
 * 서버에서 코스를 받아 오는 훅 (lib/courses.ts)
 *
 * - useCourses(): 코스 목록 (코스 정하기 화면)
 * - useCourse(id): 지도 경로가 있는 코스 하나 (러닝 코스 상세 · 목표 시간 화면)
 * - useCourseInfo(id): 코스 하나, 경로 없이 등록한 코스도 (코스 상세 · 코스 후기 화면)
 * 돌려주는 값: data(받은 코스), loading(받는 중), error(못 받았을 때 안내), retry(다시 시도)
 */
import { useEffect, useState } from 'react';

import { errorMessage } from '@/lib/api';
import { fetchCourse, fetchCourseInfo, fetchCourses } from '@/lib/courses';

function useLoad<T>(load: () => Promise<T>, key: string) {
  // 결과에 key를 같이 적어 둬요. 주소(id)가 바뀌면 옛 결과는 안 쓰고 다시 받아요
  const [result, setResult] = useState<{ key: string; data?: T; error?: string } | null>(null);
  const [tries, setTries] = useState(0); // 다시 시도를 누를 때마다 1씩 늘어서 다시 받아요

  useEffect(() => {
    let cancelled = false; // 받는 사이 화면을 떠나면 결과를 버려요
    load()
      .then((data) => !cancelled && setResult({ key, data }))
      .catch((e) => !cancelled && setResult({ key, error: errorMessage(e) }));
    return () => {
      cancelled = true;
    };
  }, [key, tries]); // key가 같으면 같은 것을 받아요 (load는 매번 새로 만들어져서 넣지 않아요)

  const current = result?.key === key ? result : null;
  return {
    data: current?.data,
    loading: current === null,
    error: current?.error ?? '',
    retry: () => {
      setResult(null);
      setTries((t) => t + 1);
    },
  };
}

export const useCourses = () => useLoad(fetchCourses, 'list');

export const useCourse = (id: string | undefined) => useLoad(() => fetchCourse(Number(id)), `course-${id}`);

export const useCourseInfo = (id: string | undefined) => useLoad(() => fetchCourseInfo(Number(id)), `course-info-${id}`);
