/**
 * 러닝 음성 안내 (설정 → 음성 안내 "1km마다 거리와 페이스를 알려줘요")
 *
 * 러닝 중 화면이 설정이 켜져 있을 때만 그려요: {settings.voiceGuide && <VoiceGuide />}
 * 1km(거리 단위가 마일이면 1마일)를 새로 넘을 때마다 폰 음성(expo-speech)으로 한국어로 말해요:
 *   "5킬로미터 통과. 시간 31분 10초, 평균 페이스 6분 14초." (문장 만들기는 utils/voice-guide.ts)
 * - 이 화면이 처음 그려질 때 이미 지난 km는 말하지 않아요 (같은 km를 두 번 말하지 않게)
 * - 폰에 한국어 목소리가 없으면 말하지 않아요 (영어 목소리로 한국어를 읽으면 알아들을 수 없어서)
 * - 아이폰: 음악을 듣는 중이면 음악 소리를 잠깐 줄이고 말해요 (useApplicationAudioSession: false)
 * - 소리 크기는 최대(1.0)예요. 그래도 작으면 폰의 "미디어" 볼륨을 올려야 해요 (앱에서 1.0보다 크게는 못 해요)
 * - 달리면서 알아듣기 쉽게 보통보다 조금 느리게(0.85배) 말해요
 * Expo Go에서 화면이 꺼져 있으면 앱이 멈춰서 말하지 않아요 (GPS도 같이 멈춤). 달릴 때 화면을 켜 두세요.
 */
import * as Speech from 'expo-speech';
import { useEffect, useRef } from 'react';

import { useRunSession } from '@/hooks/use-run-session';
import { useSettings } from '@/hooks/use-settings';
import { unitsDone, voiceMessage } from '@/utils/voice-guide';

const VOICE_RATE = 0.85; // 말하는 속도 (1.0이 보통, 작을수록 느림)
const VOICE_VOLUME = 1; // 소리 크기 (0 ~ 1, 1이 최대)

export function VoiceGuide() {
  const { settings } = useSettings();
  const { distanceM, elapsedSec } = useRunSession();
  const unit = settings.distanceUnit;
  const said = useRef(unitsDone(distanceM, unit)); // 지금까지 말한(또는 이미 지난) km 수
  const korean = useRef(true); // 폰에 한국어 목소리가 있는지 (확인 전에는 있다고 봐요)

  // 한국어 목소리 확인. 목록을 못 받거나 비어 있으면(안드로이드에서 가끔) 그냥 말해 봐요
  useEffect(() => {
    Speech.getAvailableVoicesAsync()
      .then((voices) => {
        korean.current = voices.length === 0 || voices.some((v) => v.language?.toLowerCase().startsWith('ko'));
      })
      .catch(() => {});
  }, []);

  // 새로 1km를 넘었을 때만 말해요
  useEffect(() => {
    const done = unitsDone(distanceM, unit);
    if (done <= said.current) return;
    said.current = done;
    if (!korean.current) return;
    Speech.speak(voiceMessage(done, elapsedSec, distanceM, unit), {
      language: 'ko-KR',
      rate: VOICE_RATE,
      volume: VOICE_VOLUME,
      useApplicationAudioSession: false,
    });
  }, [distanceM, elapsedSec, unit]);

  return null;
}
