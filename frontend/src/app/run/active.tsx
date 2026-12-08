/**
 * 러닝 중 (Figma: 러닝 중, 일시정지, 잠금, 종료 누르는 중, GPS 약함, 자동 일시정지)
 *
 * 아래 버튼
 * - 달리는 중:  [잠금]  [일시정지(노랑)]  [종료]
 *     · 종료는 2초 동안 길게 눌러야 끝나요. 누르는 동안 버튼 둘레에 링이 차올라요.
 *     · 잠금을 누르면 화면이 어두워지고, 일시정지 · 종료 버튼이 사라지고 아무것도 안 눌려요.
 *       아래의 "밀어서 잠금 해제"(아이폰 전화 받기처럼)를 오른쪽에서 왼쪽 끝까지 밀면 풀려요 (slide-to-unlock.tsx).
 * - 일시정지:   [다시 시작(노랑)]  [종료]   ← 여기서도 종료는 2초 동안 길게 눌러야 끝나요 (실수로 끝나지 않게).
 *
 * 위쪽 안내
 * - GPS 약함: 위치 정확도가 나쁘거나 10초 넘게 위치가 안 오면 어두운 안내가 떠요.
 * - 자동 일시정지: 설정에서 켜 두면, 10초 동안 안 움직일 때 기록을 멈추고 안내가 떠요.
 *
 * 목표 러닝 (Figma: 목표 정하고 달리기 - 러닝 중)
 * - 오른쪽 위에 "목표 5.0km · 30분", 큰 숫자 아래에 진행 막대(GoalProgress)가 보여요.
 * - 시간 목표만 있으면 큰 숫자가 시간이에요. 목표를 채우면 알림만 띄우고 러닝은 계속돼요.
 *
 * 코스 러닝 (Figma: 코스 정하기 - 여의도 한바퀴 - 러닝 중, 코스 이탈)
 * - 오른쪽 위에 코스 이름(목표 시간을 정했으면 "· 목표 29:00"), 지도에 코스(달린 만큼 노랑, 남은 만큼 회색)
 * - 진행 막대 아래 "코스 3.2km", 작은 카드 세 번째는 칼로리 대신 "남은 거리"
 * - 코스에서 50m 넘게 벗어나면 아래쪽에 "코스에서 120m 벗어났어요" 안내가 떠요.
 *
 * 안드로이드 뒤로 가기 버튼은 막아 뒀어요 (실수로 러닝이 끊기지 않게).
 *
 * 화면을 끄면 (전원 버튼 · 홈 버튼으로 나가면)
 * - Expo Go에서는 앱이 화면 밖에 있는 동안 GPS가 멈춰요. 시간은 계속 흐르고, 돌아오면 마지막 위치와 지금 위치를
 *   직선으로 이어서 거리를 더해요. 그래서 달리는 중에 나갔다가 5초 넘게 지나 돌아오면 그 사실을 아래에 알려 줘요.
 * - 처음 러닝할 때 한 번 "잠금 버튼을 써 주세요" 안내를 띄워요 (폰에 한 번 띄웠다고 적어 둬요).
 */
import AsyncStorage from '@react-native-async-storage/async-storage';
import { router } from 'expo-router';
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { AppState, BackHandler, Pressable, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Svg, { Circle } from 'react-native-svg';

import { LockIcon, PauseIcon, PlayIcon, StopIcon } from '@/components/common/icons';
import { Toast } from '@/components/common/toast';
import { GoalProgress } from '@/components/run/goal-progress';
import { KeepScreenOn } from '@/components/run/keep-screen-on';
import { ShareLiveLocation } from '@/components/run/share-live-location';
import { hasToken } from '@/lib/api';
import { RunMap } from '@/components/run/run-map';
import { RunStats } from '@/components/run/run-stats';
import { SlideToUnlock } from '@/components/run/slide-to-unlock';
import { VoiceGuide } from '@/components/run/voice-guide';
import { Palette } from '@/constants/theme';
import { useRunSession } from '@/hooks/use-run-session';
import { useSettings } from '@/hooks/use-settings';
import { distanceToRoute } from '@/utils/geo';
import { formatDuration, formatGoalLabel } from '@/utils/run-format';
import { isGoalReached } from '@/utils/run-goal';

// 달리는 중 버튼 줄의 너비: 잠금(64) + 간격(28) + 일시정지(92) + 간격(28) + 종료(64).
// 밀어서 잠금 해제 막대를 잠금 버튼 왼쪽 끝 ~ 종료 버튼 오른쪽 끝까지만 그려요
const CONTROLS_WIDTH = 64 + 28 + 92 + 28 + 64;
const HOLD_TO_STOP_MS = 2000; // 종료 버튼을 이만큼 눌러야 끝나요 (달리는 중 · 일시정지 둘 다)
const OFF_COURSE_M = 50; // 코스에서 이보다 멀어지면 "코스에서 벗어났어요" 안내
const AWAY_NOTICE_SEC = 5; // 화면 밖에 이보다 오래 있다 돌아오면 "직선으로 계산해요" 안내
const LOCK_HINT_KEY = 'run.lockHintShown'; // "잠금 버튼을 써 주세요"를 이 폰에서 띄웠는지 (폰에 저장)

/** 초 → "40초", "3분" */
function awayLabel(sec: number) {
  return sec < 60 ? `${sec}초` : `${Math.round(sec / 60)}분`;
}
const STATUS_LABEL = {
  running: '러닝 중',
  paused: '일시정지',
  autoPaused: '자동 일시정지',
} as const;

export default function RunActiveScreen() {
  const insets = useSafeAreaInsets();
  const { status, elapsedSec, distanceM, points, gpsWeak, goal, goalReachedSec, course, courseDoneM, pause, resume, finish } = useRunSession();
  const { settings } = useSettings();
  const [locked, setLocked] = useState(false);
  const [notice, setNotice] = useState('');

  // 화면에 보여 줄 상태. 종료를 누르면 상태가 'finished'가 되는데, 결과 화면으로 넘어가는 동안
  // 이 화면이 '러닝 중' 모양으로 잠깐 바뀌어 보이지 않게 마지막 상태(예: 일시정지)를 그대로 보여 줘요.
  // (렌더링 중에 상태를 맞추는 React 권장 방식: 값이 다를 때만 바꿔서 무한 반복되지 않아요)
  const [shown, setShown] = useState(status);
  if (status !== 'finished' && status !== shown) setShown(status);

  // 화면 밖으로 나갔다 돌아오면: 달리는 중이었으면 그동안은 직선으로 계산된다고 알려 줘요
  const statusRef = useRef(status); // 아래 이벤트 안에서 지금 상태를 읽으려고 적어 둬요
  useEffect(() => {
    statusRef.current = status;
  }, [status]);
  useEffect(() => {
    let leftAt: number | null = null; // 달리는 중에 화면 밖으로 나간 시각
    const sub = AppState.addEventListener('change', (state) => {
      if (state === 'background') {
        // 직접 일시정지한 동안은 거리를 더하지 않으니까, 달리는 중(자동 일시정지 포함)일 때만 기억해요
        const s = statusRef.current;
        leftAt = s === 'running' || s === 'autoPaused' ? Date.now() : null;
      } else if (state === 'active' && leftAt !== null) {
        const sec = Math.round((Date.now() - leftAt) / 1000);
        leftAt = null;
        if (sec >= AWAY_NOTICE_SEC) setNotice(`화면이 꺼진 ${awayLabel(sec)} 동안은 거리를 직선으로 계산해요`);
      }
    });
    return () => sub.remove();
  }, []);

  // 처음 러닝할 때 한 번만: 전원 버튼 대신 잠금 버튼을 쓰라고 알려 줘요
  useEffect(() => {
    AsyncStorage.getItem(LOCK_HINT_KEY)
      .then((shownBefore) => {
        if (shownBefore) return;
        setNotice('화면을 끄면 거리가 부정확해요. 잠금 버튼을 써 주세요');
        return AsyncStorage.setItem(LOCK_HINT_KEY, 'true');
      })
      .catch(() => {}); // 폰 저장소를 못 쓰면 안내 없이 넘어가요
  }, []);

  // 안드로이드 뒤로 가기 막기 (true를 돌려주면 "내가 처리했어요"라는 뜻이라 화면이 안 닫혀요)
  useEffect(() => {
    const sub = BackHandler.addEventListener('hardwareBackPress', () => true);
    return () => sub.remove();
  }, []);

  // 목표 러닝: 목표를 처음 채운 순간 한 번 알려 줘요 (러닝은 멈추지 않고 계속돼요)
  const reached = goal !== null && isGoalReached(goal, { distanceM, elapsedSec, goalReachedSec });
  useEffect(() => {
    if (reached) setNotice(course ? '코스 완주! 계속 달려도 되고, 종료해도 돼요' : '목표 달성! 계속 달려도 되고, 종료해도 돼요');
  }, [reached, course]);

  // 코스 러닝: 지금 위치가 코스에서 얼마나 떨어졌는지 (달리는 중일 때만 안내)
  const here = points[points.length - 1];
  const offM = course && here && shown === 'running' ? distanceToRoute(here, course.route) : 0;

  const end = () => {
    finish();
    router.replace('/run/result');
  };

  const label = shown === 'paused' || shown === 'autoPaused' ? STATUS_LABEL[shown] : STATUS_LABEL.running;
  const paused = shown === 'paused';

  return (
    <View style={[styles.screen, { paddingTop: insets.top + 12, paddingBottom: insets.bottom + 24 }]}>
      {/* 설정이 켜져 있으면 러닝 중(일시정지 · 잠금 포함)에는 화면이 저절로 꺼지지 않아요 */}
      {settings.keepScreenOn && <KeepScreenOn />}
      {/* 설정이 켜져 있고 로그인했으면 달리는 동안 친구의 홈 지도에 내 위치가 보여요 */}
      {settings.shareRunLocation && hasToken() && <ShareLiveLocation point={here} distanceM={distanceM} elapsedSec={elapsedSec} />}
      {settings.voiceGuide && <VoiceGuide />}
      <View style={styles.header}>
        <View style={styles.statusRow}>
          <View style={[styles.statusDot, shown !== 'running' && styles.statusDotPaused]} />
          <Text style={styles.statusText}>{label}</Text>
        </View>
        <Text style={styles.mode}>
          {course
            ? `${course.name}${goal?.timeSec ? ` · 목표 ${formatDuration(goal.timeSec)}` : ''}`
            : goal
              ? formatGoalLabel(goal)
              : '바로 러닝'}
        </Text>
      </View>

      <View style={styles.body}>
        <View>
          <RunMap points={points} live showFriends course={course ? { route: course.route, doneM: courseDoneM } : undefined} />
          {/* 지도 위에 겹쳐 뜨는 안내. 자동 일시정지가 GPS 약함보다 먼저 보여요 */}
          {shown === 'autoPaused' ? (
            <Banner title="멈춰서 기록도 잠시 멈췄어요" description="다시 달리면 자동으로 이어서 기록해요" />
          ) : gpsWeak ? (
            <Banner title="GPS 신호가 약해요" description="하늘이 트인 곳으로 가면 거리가 정확해져요" />
          ) : null}
        </View>
        {/* 시간 목표만 있으면 큰 숫자를 시간으로 보여 줘요 */}
        <RunStats
          distanceM={distanceM}
          elapsedSec={elapsedSec}
          primary={goal && !goal.distanceM && goal.timeSec ? 'time' : 'distance'}
          remainingM={course ? Math.max(course.distanceM - courseDoneM, 0) : undefined}>
          {goal && (
            <GoalProgress
              goal={goal}
              distanceM={course ? courseDoneM : distanceM} // 코스 러닝은 코스를 따라 달린 만큼
              elapsedSec={elapsedSec}
              goalReachedSec={goalReachedSec}
              caption={course ? `코스 ${(course.distanceM / 1000).toFixed(1)}km` : undefined}
            />
          )}
        </RunStats>

        {offM > OFF_COURSE_M && (
          <View style={styles.offCourse} accessibilityLiveRegion="polite">
            <View style={styles.offIcon}>
              <Text style={styles.offIconText}>!</Text>
            </View>
            <View style={styles.offText}>
              <Text style={styles.bannerTitle}>코스에서 {Math.round(offM / 10) * 10}m 벗어났어요</Text>
              <Text style={styles.bannerDescription}>지도의 코스 길로 돌아가면 이어서 안내해요</Text>
            </View>
          </View>
        )}
      </View>

      {paused ? (
        <View style={styles.controls}>
          <LabeledButton label="다시 시작" onPress={resume} primary>
            <PlayIcon color={Palette.ink} size={34} />
          </LabeledButton>
          <HoldToStopButton big onDone={end} onTap={() => setNotice('종료하려면 길게 눌러 주세요')} />
        </View>
      ) : (
        // 잠겼을 때는 아래 버튼들을 안 보이게 하고 화면 낭독기에서도 숨겨요 (자리는 그대로 둬서 위 내용이 움직이지 않게)
        <View
          style={[styles.controls, locked && styles.hidden]}
          accessibilityElementsHidden={locked}
          importantForAccessibility={locked ? 'no-hide-descendants' : 'auto'}>
          <LockButton
            onLock={() => {
              setLocked(true);
              setNotice('왼쪽으로 밀면 잠금이 풀려요');
            }}
          />
          <Pressable style={[styles.bigButton, styles.primary]} onPress={pause} accessibilityRole="button" accessibilityLabel="일시정지">
            <PauseIcon color={Palette.ink} size={40} />
          </Pressable>
          <HoldToStopButton onDone={end} onTap={() => setNotice('종료하려면 길게 눌러 주세요')} />
        </View>
      )}

      {/* 잠금: 화면 전체를 어둡게 덮어서 아무것도 안 눌리게 하고, 버튼 줄 자리에 "밀어서 잠금 해제"를 띄워요 */}
      {locked && (
        <Pressable style={styles.lockOverlay} onPress={() => setNotice('왼쪽으로 밀면 잠금이 풀려요')}>
          <View style={[styles.lockOnly, { bottom: insets.bottom + 24 }]}>
            <View style={styles.unlockBar}>
              <SlideToUnlock onUnlock={() => setLocked(false)} />
            </View>
          </View>
        </Pressable>
      )}

      {/* 아래 버튼(92) + 버튼 글자 위로 띄워서 버튼을 가리지 않게 해요 */}
      <Toast message={notice} onHide={() => setNotice('')} bottom={24 + 92 + 50} />
    </View>
  );
}

/** 지도 아래쪽에 겹쳐 뜨는 어두운 안내 */
function Banner({ title, description }: { title: string; description: string }) {
  return (
    <View style={styles.banner} accessibilityLiveRegion="polite">
      <Text style={styles.bannerTitle}>{title}</Text>
      <Text style={styles.bannerDescription}>{description}</Text>
    </View>
  );
}

/** 잠금 버튼: 한 번 누르면 잠겨요 (풀기는 SlideToUnlock) */
function LockButton({ onLock }: { onLock: () => void }) {
  return (
    <Pressable style={styles.smallButton} onPress={onLock} accessibilityRole="button" accessibilityLabel="화면 잠금">
      <LockIcon color={Palette.ink} size={24} />
    </Pressable>
  );
}

/**
 * 길게 눌러 종료하는 버튼
 * 누르기 시작하면 0.03초마다 진행률(0~1)을 올려서 둘레 링을 채우고, 1이 되면 onDone을 불러요.
 * 중간에 손을 떼면 진행률을 0으로 되돌려요.
 * big: 일시정지 화면의 큰 버튼(92) + 아래 "종료" 글자. 없으면 달리는 중의 작은 버튼(64)
 */
function HoldToStopButton({ big, onDone, onTap }: { big?: boolean; onDone: () => void; onTap: () => void }) {
  const [progress, setProgress] = useState(0);
  const timerRef = useRef<ReturnType<typeof setInterval> | null>(null);

  const stopTimer = () => {
    if (timerRef.current) clearInterval(timerRef.current);
    timerRef.current = null;
  };

  const onPressIn = () => {
    const startAt = Date.now();
    stopTimer();
    timerRef.current = setInterval(() => {
      const p = Math.min((Date.now() - startAt) / HOLD_TO_STOP_MS, 1);
      setProgress(p);
      if (p >= 1) {
        stopTimer();
        onDone();
      }
    }, 30);
  };

  const onPressOut = () => {
    stopTimer();
    setProgress(0);
  };

  // 화면을 떠날 때 타이머 정리
  useEffect(() => stopTimer, []);

  const size = big ? 92 : 64;
  const ring = 4;
  const r = (size + ring * 2 + 4) / 2 - ring / 2; // 버튼 바깥쪽에 링을 그려요
  const box = size + ring * 2 + 4;
  const length = 2 * Math.PI * r;
  const holding = progress > 0;

  const button = (
    <View style={[styles.holdWrap, big && styles.holdWrapBig]}>
      {holding && (
        <Svg width={box} height={box} style={styles.ring} pointerEvents="none">
          <Circle cx={box / 2} cy={box / 2} r={r} stroke={Palette.border} strokeWidth={ring} fill="none" />
          <Circle
            cx={box / 2}
            cy={box / 2}
            r={r}
            stroke={Palette.ink}
            strokeWidth={ring}
            fill="none"
            strokeLinecap="round"
            strokeDasharray={`${length} ${length}`}
            strokeDashoffset={length * (1 - progress)}
            transform={`rotate(-90 ${box / 2} ${box / 2})`} // 12시 방향부터 시계 방향으로 채워요
          />
        </Svg>
      )}
      <Pressable
        style={[big ? [styles.bigButton, styles.white] : styles.smallButton, holding && styles.holding]}
        onPressIn={onPressIn}
        onPressOut={onPressOut}
        onPress={onTap} // 끝까지 누르기 전에 손을 떼면 "길게 눌러 주세요" 안내
        accessibilityRole="button"
        accessibilityLabel="종료 (길게 누르기)">
        <StopIcon color={holding ? Palette.surface : Palette.ink} size={big ? 30 : 26} />
      </Pressable>
    </View>
  );
  if (!big) return button;
  // 일시정지 화면: 다시 시작 버튼처럼 아래에 "종료" 글자를 붙여요
  return (
    <View style={styles.labeled}>
      {button}
      <Text style={styles.labeledText}>종료</Text>
    </View>
  );
}

/** 일시정지 화면의 큰 버튼 + 아래 글자 */
function LabeledButton({
  label,
  primary,
  onPress,
  children,
}: {
  label: string;
  primary?: boolean;
  onPress: () => void;
  children: ReactNode;
}) {
  return (
    // 동그라미와 아래 글자를 한 버튼으로 묶어서, 글자를 눌러도 동작해요
    <Pressable style={styles.labeled} onPress={onPress} accessibilityRole="button" accessibilityLabel={label}>
      <View style={[styles.bigButton, primary ? styles.primary : styles.white]}>{children}</View>
      <Text style={styles.labeledText}>{label}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    paddingHorizontal: 20,
    backgroundColor: Palette.background,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 16,
  },
  statusRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  statusDot: {
    width: 10,
    height: 10,
    borderRadius: 5,
    backgroundColor: Palette.alert,
  },
  statusDotPaused: {
    backgroundColor: Palette.hint,
  },
  statusText: {
    fontSize: 18,
    fontWeight: '700',
    color: Palette.ink,
  },
  mode: {
    fontSize: 14,
    fontWeight: '500',
    color: Palette.muted,
  },
  body: {
    flex: 1,
    gap: 20,
  },
  banner: {
    position: 'absolute',
    left: 12,
    right: 12,
    bottom: 12,
    gap: 2,
    paddingVertical: 12,
    paddingHorizontal: 16,
    borderRadius: 14,
    backgroundColor: 'rgba(28, 30, 34, 0.92)',
  },
  // 코스 이탈 안내: 아래 버튼 바로 위에 붙어요
  offCourse: {
    marginTop: 'auto',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingVertical: 12,
    paddingHorizontal: 14,
    borderRadius: 16,
    backgroundColor: 'rgba(28, 30, 34, 0.92)',
  },
  offIcon: {
    width: 30,
    height: 30,
    borderRadius: 15,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: Palette.alert,
  },
  offIconText: {
    fontSize: 17,
    fontWeight: '700',
    color: Palette.surface,
  },
  offText: {
    flex: 1,
    gap: 2,
  },
  bannerTitle: {
    fontSize: 14,
    fontWeight: '700',
    color: Palette.surface,
  },
  bannerDescription: {
    fontSize: 12,
    color: '#C9CBD1',
  },
  controls: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 28,
  },
  smallButton: {
    width: 64,
    height: 64,
    borderRadius: 32,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: Palette.border,
    backgroundColor: Palette.surface,
  },
  bigButton: {
    width: 92,
    height: 92,
    borderRadius: 46,
    alignItems: 'center',
    justifyContent: 'center',
  },
  primary: {
    borderColor: Palette.accent,
    backgroundColor: Palette.accent,
  },
  white: {
    borderWidth: 1,
    borderColor: Palette.border,
    backgroundColor: Palette.surface,
  },
  holding: {
    borderColor: Palette.ink,
    backgroundColor: Palette.ink,
  },
  holdWrap: {
    width: 64,
    height: 64,
    alignItems: 'center',
    justifyContent: 'center',
  },
  holdWrapBig: {
    width: 92,
    height: 92,
  },
  ring: {
    position: 'absolute',
  },
  labeled: {
    alignItems: 'center',
    gap: 10,
  },
  labeledText: {
    fontSize: 14,
    fontWeight: '700',
    color: Palette.ink,
  },
  lockOverlay: {
    ...StyleSheet.absoluteFill,
    backgroundColor: 'rgba(0, 0, 0, 0.45)',
  },
  // 버튼 줄(높이 92)과 같은 자리 · 높이에 밀어서 잠금 해제 막대를 가운데로
  lockOnly: {
    position: 'absolute',
    left: 0,
    right: 0,
    height: 92,
    alignItems: 'center',
    justifyContent: 'center',
  },
  unlockBar: {
    width: CONTROLS_WIDTH,
  },
  hidden: {
    opacity: 0,
  },
});
