/**
 * 화면에 들어올 때마다 서버에서 값을 받아 오는 훅 (친구 · 크루 · 코스 추천 탭이 써요)
 *
 * 쓰는 법: const { data, loading, error, reload } = useServerData(() => fetchFriendsScreen(), 로그인했는지);
 * - data: 받은 값 (아직 못 받았으면 null)
 * - loading: 처음 받는 중인지 (다시 받을 때는 화면이 깜빡이지 않게 false 그대로예요)
 * - error: 못 받았을 때 화면에 보여 줄 문장
 * - reload(): 다시 받기 (친구 추가 · 삭제처럼 무언가 바꾼 뒤에 불러요)
 *
 * 탭을 옮겼다가 돌아올 때도 다시 받아서, 다른 사람이 보낸 요청이 바로 보여요.
 * enabled가 false면(계정 없이 들어온 경우) 서버를 부르지 않아요.
 */
import { useFocusEffect } from 'expo-router';
import { useCallback, useEffect, useRef, useState } from 'react';

import { errorMessage } from '@/lib/api';

export function useServerData<T>(load: () => Promise<T>, enabled = true) {
  const [data, setData] = useState<T | null>(null);
  const [loading, setLoading] = useState(enabled);
  const [error, setError] = useState('');

  // load는 화면이 그려질 때마다 새로 만들어져요. 가장 최근 것을 적어 두고 써요
  const loadRef = useRef(load);
  useEffect(() => {
    loadRef.current = load;
  });

  const reload = useCallback(async () => {
    try {
      setData(await loadRef.current());
      setError('');
    } catch (e) {
      setError(errorMessage(e));
    } finally {
      setLoading(false);
    }
  }, []);

  useFocusEffect(
    useCallback(() => {
      if (enabled) reload();
    }, [enabled, reload]),
  );

  return { data, loading, error, reload };
}
