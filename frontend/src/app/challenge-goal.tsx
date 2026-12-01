import React, { useState, useRef } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  ScrollView,
  NativeSyntheticEvent,
  NativeScrollEvent,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Feather } from '@expo/vector-icons';
import { useRouter, useLocalSearchParams } from 'expo-router';

const Palette = {
  background: '#F4F5F7',
  ink: '#212124',
  muted: '#767676',
  subText: '#8E9299',
  surface: '#FFFFFF',
  border: '#E5E5E5',
  accent: '#D9FA4B',
};

const ITEM_HEIGHT = 44;

const HOURS = [0, 1, 2, 3, 4, 5];
const MINUTES = Array.from({ length: 60 }, (_, i) => i);
const SECONDS = [0, 10, 20, 30, 40, 50];

interface WheelColumnProps {
  items: number[];
  selectedValue: number;
  onSelect: (val: number) => void;
  unitLabel: string;
  padZero?: boolean;
}

function WheelColumn({
  items,
  selectedValue,
  onSelect,
  unitLabel,
  padZero = false,
}: WheelColumnProps) {
  const scrollRef = useRef<any>(null);
  const selectedIndex = Math.max(0, items.indexOf(selectedValue));

  const handleMomentumEnd = (e: NativeSyntheticEvent<NativeScrollEvent>) => {
    const offsetY = e.nativeEvent.contentOffset.y;
    const idx = Math.round(offsetY / ITEM_HEIGHT);
    const clamped = Math.max(0, Math.min(items.length - 1, idx));
    onSelect(items[clamped]);
  };

  const handlePressItem = (idx: number) => {
    scrollRef.current?.scrollTo({ y: idx * ITEM_HEIGHT, animated: true });
    onSelect(items[idx]);
  };

  return (
    <View style={styles.wheelColWrapper}>
      <ScrollView
        ref={scrollRef}
        showsVerticalScrollIndicator={false}
        snapToInterval={ITEM_HEIGHT}
        decelerationRate="fast"
        contentOffset={{ x: 0, y: selectedIndex * ITEM_HEIGHT }}
        onMomentumScrollEnd={handleMomentumEnd}
        contentContainerStyle={{ paddingVertical: ITEM_HEIGHT * 2 }}
        style={styles.wheelScroll}
      >
        {items.map((val, idx) => {
          const distance = Math.abs(idx - selectedIndex);
          const isCenter = distance === 0;
          const isNear = distance === 1;
          const formatted = padZero ? String(val).padStart(2, '0') : String(val);

          return (
            <TouchableOpacity
              key={val}
              style={styles.wheelItem}
              activeOpacity={0.7}
              onPress={() => handlePressItem(idx)}
            >
              <Text
                style={[
                  styles.wheelNum,
                  isCenter && styles.wheelNumCenter,
                  isNear && styles.wheelNumNear,
                ]}
              >
                {formatted}
              </Text>
            </TouchableOpacity>
          );
        })}
      </ScrollView>
      <Text style={styles.wheelUnit}>{unitLabel}</Text>
    </View>
  );
}

export default function ChallengeGoalScreen() {
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const params = useLocalSearchParams<{
    courseTitle?: string;
    courseDistance?: string;
    challengerName?: string;
    targetSeconds?: string;
  }>();

  const courseTitle = params.courseTitle || '여의도 한바퀴';
  const distanceKm = parseFloat(params.courseDistance || '4.8') || 4.8;

  const [hour, setHour] = useState(0);
  const [minute, setMinute] = useState(29);
  const [second, setSecond] = useState(0);

  const totalSeconds = Math.max(60, hour * 3600 + minute * 60 + second);
  const pacePerKmSec = Math.round(totalSeconds / distanceKm);
  const paceMin = Math.floor(pacePerKmSec / 60);
  const paceSec = String(pacePerKmSec % 60).padStart(2, '0');
  const formattedPace = `${paceMin}'${paceSec}"`;

  const totalMinRounded = Math.round(totalSeconds / 60);
  const summaryTimeLabel =
    hour > 0
      ? `${hour}시간 ${minute}분`
      : second > 0
      ? `${minute}분 ${second}초`
      : `${totalMinRounded}분`;

  // '이 목표로 시작하기' 클릭 시 3 -> 2 -> 1 카운트다운 화면으로 이동
  const handleStartRun = () => {
    router.push({
      pathname: '/countdown' as any,
      params: {
        modeTitle: `${courseTitle} · 목표 ${summaryTimeLabel}`,
        targetLabel: summaryTimeLabel,
      },
    });
  };

  return (
    <View style={[styles.screen, { paddingTop: insets.top }]}>
      <View style={styles.header}>
        <TouchableOpacity style={styles.iconBtn} onPress={() => router.back()}>
          <Feather name="chevron-left" size={26} color={Palette.ink} />
        </TouchableOpacity>
        <TouchableOpacity style={styles.iconBtn} onPress={() => router.back()}>
          <Feather name="x" size={24} color={Palette.ink} />
        </TouchableOpacity>
      </View>

      <View style={styles.body}>
        <Text style={styles.mainTitle}>목표 시간 정하기</Text>
        <Text style={styles.subCourse}>
          {courseTitle} · {distanceKm}km
        </Text>

        <View style={styles.pickerCard}>
          <Text style={styles.pickerLabel}>목표 시간</Text>

          <View style={styles.wheelArea}>
            <View style={styles.centerHighlight} pointerEvents="none" />

            <WheelColumn
              items={HOURS}
              selectedValue={hour}
              onSelect={setHour}
              unitLabel="시간"
            />
            <WheelColumn
              items={MINUTES}
              selectedValue={minute}
              onSelect={setMinute}
              unitLabel="분"
              padZero
            />
            <WheelColumn
              items={SECONDS}
              selectedValue={second}
              onSelect={setSecond}
              unitLabel="초"
              padZero
            />
          </View>
        </View>

        <View style={styles.paceCard}>
          <View>
            <Text style={styles.paceLabel}>목표 페이스</Text>
            <Text style={styles.paceValue}>
              {formattedPace} <Text style={styles.paceUnit}>/km</Text>
            </Text>
          </View>

          <View style={styles.autoBadge}>
            <Text style={styles.autoBadgeText}>자동 계산</Text>
          </View>
        </View>

        <Text style={styles.helperDesc}>
          1km를 {paceMin}분 {Number(paceSec)}초 페이스로 달리면 약 {summaryTimeLabel}에 완주해요
        </Text>
      </View>

      <View style={[styles.footer, { paddingBottom: Math.max(insets.bottom, 22) }]}>
        <TouchableOpacity
          style={styles.startGoalBtn}
          activeOpacity={0.85}
          onPress={handleStartRun}
        >
          <View>
            <Text style={styles.startBtnTitle}>이 목표로 시작하기</Text>
            <Text style={styles.startBtnSub}>
              {summaryTimeLabel} · 페이스 {formattedPace}/km
            </Text>
          </View>

          <View style={styles.playCircle}>
            <Feather name="play" size={16} color={Palette.accent} />
          </View>
        </TouchableOpacity>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: Palette.background,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    height: 52,
  },
  iconBtn: {
    width: 44,
    height: 44,
    alignItems: 'center',
    justifyContent: 'center',
  },
  body: {
    flex: 1,
    paddingHorizontal: 22,
    paddingTop: 8,
  },
  mainTitle: {
    fontSize: 28,
    fontWeight: '900',
    color: Palette.ink,
    marginBottom: 8,
  },
  subCourse: {
    fontSize: 15,
    color: Palette.muted,
    marginBottom: 22,
  },
  pickerCard: {
    backgroundColor: Palette.surface,
    borderRadius: 24,
    paddingVertical: 20,
    paddingHorizontal: 18,
    borderWidth: 1,
    borderColor: Palette.border,
    alignItems: 'center',
    marginBottom: 16,
  },
  pickerLabel: {
    fontSize: 13,
    fontWeight: '600',
    color: Palette.subText,
    marginBottom: 10,
  },
  wheelArea: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    height: ITEM_HEIGHT * 5,
    width: '100%',
    position: 'relative',
  },
  centerHighlight: {
    position: 'absolute',
    left: 6,
    right: 6,
    height: ITEM_HEIGHT + 6,
    borderRadius: 14,
    backgroundColor: '#F3F4F6',
  },
  wheelColWrapper: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    height: ITEM_HEIGHT * 5,
  },
  wheelScroll: {
    height: ITEM_HEIGHT * 5,
    flexGrow: 0,
  },
  wheelItem: {
    height: ITEM_HEIGHT,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 6,
  },
  wheelNum: {
    fontSize: 17,
    fontWeight: '600',
    color: '#D1D5DB',
  },
  wheelNumNear: {
    fontSize: 21,
    fontWeight: '700',
    color: Palette.muted,
  },
  wheelNumCenter: {
    fontSize: 30,
    fontWeight: '900',
    color: Palette.ink,
  },
  wheelUnit: {
    fontSize: 14,
    fontWeight: '600',
    color: Palette.muted,
    marginLeft: 4,
  },
  paceCard: {
    backgroundColor: Palette.surface,
    borderRadius: 22,
    paddingVertical: 20,
    paddingHorizontal: 22,
    borderWidth: 1,
    borderColor: Palette.border,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 14,
  },
  paceLabel: {
    fontSize: 13,
    color: Palette.subText,
    marginBottom: 6,
  },
  paceValue: {
    fontSize: 28,
    fontWeight: '900',
    color: Palette.ink,
  },
  paceUnit: {
    fontSize: 15,
    fontWeight: '600',
    color: Palette.muted,
  },
  autoBadge: {
    backgroundColor: '#EDEEF2',
    paddingHorizontal: 14,
    paddingVertical: 7,
    borderRadius: 999,
  },
  autoBadgeText: {
    fontSize: 13,
    fontWeight: '700',
    color: Palette.muted,
  },
  helperDesc: {
    fontSize: 13,
    color: Palette.subText,
    marginLeft: 4,
  },
  footer: {
    paddingHorizontal: 22,
    paddingTop: 10,
  },
  startGoalBtn: {
    backgroundColor: Palette.accent,
    borderRadius: 20,
    paddingVertical: 18,
    paddingHorizontal: 24,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  startBtnTitle: {
    fontSize: 18,
    fontWeight: '900',
    color: Palette.ink,
    marginBottom: 3,
  },
  startBtnSub: {
    fontSize: 13,
    fontWeight: '600',
    color: '#4B5563',
  },
  playCircle: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: Palette.ink,
    alignItems: 'center',
    justifyContent: 'center',
  },
});