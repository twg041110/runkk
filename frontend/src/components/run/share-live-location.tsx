/**
 * 달리는 중 내 위치 올리기 (설정 → 달리는 중 친구에게 내 위치 보이기)
 *
 * 이 부품이 화면에 그려져 있는 동안 SEND_EVERY_MS마다 지금 위치를 서버에 올려요.
 * 친구의 홈 지도에 내 위치가 보여요 (components/home/friend-markers.tsx).
 * 러닝 중 화면이 설정이 켜져 있고 로그인했을 때만 그려요:
 *   {settings.shareRunLocation && hasToken() && <ShareLiveLocation point={here} distanceM={distanceM} elapsedSec={elapsedSec} />}
 * 화면을 떠나 이 부품이 사라지면(러닝 종료) 서버에서 내 위치를 지워요.
 *
 * 멈춰 서 있어도 같은 위치를 계속 올려요. 서버가 2분 동안 소식이 없으면 지도에서 빼기 때문이에요.
 * Expo Go에서는 화면을 끄면 앱이 멈춰서 위치도 안 올라가요. 그때는 2분 뒤 친구 지도에서 사라져요.
 */
import { useEffect, useRef } from 'react';

import { clearMyLocation, sendMyLocation } from '@/lib/live-location';

const SEND_EVERY_MS = 10_000;

type Props = {
  point: { lat: number; lng: number } | undefined;
  /** 지금까지 달린 거리(m) · 시간(초). 친구가 내 마커를 누르면 보여요 */
  distanceM: number;
  elapsedSec: number;
};

export function ShareLiveLocation({ point, distanceM, elapsedSec }: Props) {
  // 타이머가 항상 가장 최근 값을 읽도록 ref에 넣어 둬요 (값이 바뀔 때마다 타이머를 다시 만들지 않으려고)
  const latest = useRef({ point, distanceM, elapsedSec });
  latest.current = { point, distanceM, elapsedSec };

  useEffect(() => {
    const send = () => {
      // 아직 GPS를 못 잡았으면 건너뛰어요. 실패해도 러닝은 계속돼야 해서 오류는 무시해요
      const now = latest.current;
      if (now.point) sendMyLocation(now.point, { distanceM: now.distanceM, elapsedSec: now.elapsedSec }).catch(() => {});
    };
    send();
    const timer = setInterval(send, SEND_EVERY_MS);
    return () => {
      clearInterval(timer);
      clearMyLocation().catch(() => {});
    };
  }, []);

  return null;
}
