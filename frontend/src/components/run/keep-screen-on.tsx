/**
 * 화면 켜짐 유지 (설정 → 러닝 중 화면 켜짐 유지)
 *
 * 이 부품이 화면에 그려져 있는 동안 폰 화면이 저절로 꺼지지 않아요 (expo-keep-awake).
 * 화면을 떠나 이 부품이 사라지면 원래대로 돌아가요.
 * 카운트다운 · 러닝 중 화면이 설정이 켜져 있을 때만 그려요: {settings.keepScreenOn && <KeepScreenOn />}
 * (그래서 결과 화면부터는 원래대로 꺼져요)
 *
 * 전원 버튼으로 끄는 것까지 막지는 않아요.
 */
import { useKeepAwake } from 'expo-keep-awake';

export function KeepScreenOn() {
  // suppressDeactivateWarnings: 켜기가 끝나기 전에 화면을 떠나면(아주 빨리 넘어갈 때) 나는 경고를 꺼요. 동작은 같아요
  useKeepAwake(undefined, { suppressDeactivateWarnings: true });
  return null;
}
