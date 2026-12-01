import React, { useState, useEffect, useRef } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  Pressable,
  Animated,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Feather } from '@expo/vector-icons';
import { useRouter, useLocalSearchParams } from 'expo-router';
import MapView, { Polyline, Marker, Circle as MapCircle } from 'react-native-maps';
import * as Location from 'expo-location';
import { addRunRecord, formatPace } from '../utils/runStorage';

const Palette = {
  background: '#F4F5F7',
  ink: '#212124',
  muted: '#767676',
  subText: '#8E9299',
  surface: '#FFFFFF',
  border: '#E5E5E5',
  accent: '#D9FA4B',
};

interface LatLng {
  latitude: number;
  longitude: number;
}

const DEFAULT_COORDS: LatLng = {
  latitude: 37.5283,
  longitude: 126.9327,
};

function getDistanceKmBetweenCoords(
  lat1: number,
  lon1: number,
  lat2: number,
  lon2: number
): number {
  const R = 6371;
  const dLat = ((lat2 - lat1) * Math.PI) / 180;
  const dLon = ((lon2 - lon1) * Math.PI) / 180;
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos((lat1 * Math.PI) / 180) *
      Math.cos((lat2 * Math.PI) / 180) *
      Math.sin(dLon / 2) *
      Math.sin(dLon / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return R * c;
}

export default function RunningScreen() {
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const mapRef = useRef<MapView | null>(null);
  const params = useLocalSearchParams<{
    modeTitle?: string;
    targetLabel?: string;
  }>();

  const modeTitle = params.modeTitle || '바로 러닝';

  const [status, setStatus] = useState<'running' | 'paused' | 'auto-paused'>('running');
  const [isLocked, setIsLocked] = useState(false);
  const [gpsWeak, setGpsWeak] = useState(false);

  // 실제 시간(초), 실제 이동 거리(km), 실제 지도 위 뛴 경로 좌표 배열
  const [elapsedSec, setElapsedSec] = useState(0);
  const [distanceKm, setDistanceKm] = useState(0.0);
  const [currentCoords, setCurrentCoords] = useState<LatLng>(DEFAULT_COORDS);
  const [routeCoords, setRouteCoords] = useState<LatLng[]>([]);

  const [stopProgress, setStopProgress] = useState(0);
  const stopIntervalRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const isFinishingRef = useRef(false);
  const lockScaleAnim = useRef(new Animated.Value(1)).current;
  const lastCoordsRef = useRef<LatLng | null>(null);

  const latestMetricsRef = useRef({ elapsedSec: 0, distanceKm: 0 });
  latestMetricsRef.current = { elapsedSec, distanceKm };

  // 1. 실제 시간 타이머 (1초마다 증가)
  useEffect(() => {
    if (status !== 'running') return;

    const timer = setInterval(() => {
      setElapsedSec((prev) => prev + 1);
    }, 1000);

    return () => clearInterval(timer);
  }, [status]);

  // 2. 실제 GPS 위치 추적 + 지도 경로 그리기 + 카메라 이동
  useEffect(() => {
    let subscription: Location.LocationSubscription | null = null;
    let isMounted = true;

    (async () => {
      const { status: permStatus } = await Location.requestForegroundPermissionsAsync();
      if (!isMounted) return;

      if (permStatus !== 'granted') {
        setGpsWeak(true);
        return;
      }

      // 시작 시점 현재 위치를 먼저 받아 지도 중앙 정렬
      try {
        const initLoc = await Location.getCurrentPositionAsync({
          accuracy: Location.Accuracy.High,
        });
        if (isMounted) {
          const startPoint = {
            latitude: initLoc.coords.latitude,
            longitude: initLoc.coords.longitude,
          };
          setCurrentCoords(startPoint);
          setRouteCoords([startPoint]);
          lastCoordsRef.current = startPoint;
          mapRef.current?.animateToRegion(
            {
              ...startPoint,
              latitudeDelta: 0.004,
              longitudeDelta: 0.004,
            },
            350
          );
        }
      } catch {}

      setGpsWeak(false);
      subscription = await Location.watchPositionAsync(
        {
          accuracy: Location.Accuracy.BestForNavigation,
          timeInterval: 1500,
          distanceInterval: 2,
        },
        (loc) => {
          const { latitude, longitude, accuracy } = loc.coords;
          const nextPoint = { latitude, longitude };

          if (accuracy && accuracy > 35) {
            setGpsWeak(true);
          } else {
            setGpsWeak(false);
          }

          setCurrentCoords(nextPoint);
          mapRef.current?.animateCamera({ center: nextPoint }, { duration: 400 });

          if (status !== 'running') {
            lastCoordsRef.current = nextPoint;
            return;
          }

          if (lastCoordsRef.current) {
            const movedKm = getDistanceKmBetweenCoords(
              lastCoordsRef.current.latitude,
              lastCoordsRef.current.longitude,
              latitude,
              longitude
            );
            if (movedKm >= 0.002 && movedKm < 0.1) {
              setDistanceKm((prev) => Number((prev + movedKm).toFixed(3)));
              setRouteCoords((prev) => [...prev, nextPoint]);
            }
          } else {
            setRouteCoords([nextPoint]);
          }
          lastCoordsRef.current = nextPoint;
        }
      );
    })();

    return () => {
      isMounted = false;
      if (subscription) subscription.remove();
    };
  }, [status]);

  const formatTime = (totalSec: number) => {
    const mins = Math.floor(totalSec / 60);
    const secs = totalSec % 60;
    return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
  };

  const paceSecPerKm =
    distanceKm > 0.01 ? Math.round(elapsedSec / distanceKm) : 0;
  const formattedPace =
    distanceKm > 0.01 ? formatPace(paceSecPerKm) : `--'--"`;
  const calories = Math.round(distanceKm * 60);

  // 실내 테스트용 거리 & 지도 경로 한 칸 이동 버튼
  const handleAddTestDistance = (addKm: number) => {
    setDistanceKm((prev) => Number((prev + addKm).toFixed(2)));
    const nextSimulatedPoint = {
      latitude: currentCoords.latitude + 0.0012,
      longitude: currentCoords.longitude + 0.0014,
    };
    setCurrentCoords(nextSimulatedPoint);
    setRouteCoords((prev) =>
      prev.length === 0 ? [currentCoords, nextSimulatedPoint] : [...prev, nextSimulatedPoint]
    );
    mapRef.current?.animateCamera({ center: nextSimulatedPoint }, { duration: 400 });
  };

  const statusText =
    status === 'running'
      ? '러닝 중'
      : status === 'paused'
      ? '일시정지'
      : '자동 일시정지';

  const statusDotColor = status === 'running' ? Palette.ink : '#9CA3AF';

  const finishAndSaveRun = async () => {
    if (isFinishingRef.current) return;
    isFinishingRef.current = true;

    const finalDist = Number(latestMetricsRef.current.distanceKm.toFixed(2));
    const finalSec = Math.max(1, latestMetricsRef.current.elapsedSec);
    const finalPaceSec = finalDist > 0 ? Math.round(finalSec / finalDist) : 0;
    const finalCal = Math.round(finalDist * 60);

    await addRunRecord({
      title: modeTitle,
      distanceKm: finalDist,
      durationSec: finalSec,
      paceSecPerKm: finalPaceSec,
      calories: finalCal,
      courseName: modeTitle,
    });

    router.replace({
      pathname: '/record-detail' as any,
      params: {
        fullDateTitle: '방금 완료한 러닝',
        subtitle: modeTitle,
        isGoalSuccess: 'true',
        distance: finalDist.toFixed(2),
        duration: formatTime(finalSec),
        pace: finalDist > 0 ? formatPace(finalPaceSec) : `--'--"`,
        calories: String(finalCal),
        bestPace: finalPaceSec > 0 ? formatPace(Math.max(240, finalPaceSec - 15)) : `--'--"`,
        cadence: finalDist > 0 ? '168' : '0',
        elevation: '+4',
      },
    });
  };

  const handlePressInStop = () => {
    let prog = 0;
    setStopProgress(0.15);
    stopIntervalRef.current = setInterval(() => {
      prog += 0.22;
      if (prog >= 1) {
        if (stopIntervalRef.current) clearInterval(stopIntervalRef.current);
        setStopProgress(1);
        finishAndSaveRun();
      } else {
        setStopProgress(prog);
      }
    }, 140);
  };

  const handlePressOutStop = () => {
    if (stopIntervalRef.current) {
      clearInterval(stopIntervalRef.current);
      stopIntervalRef.current = null;
    }
    setStopProgress(0);
  };

  const handleUnlockLongPress = () => {
    setIsLocked(false);
    Animated.sequence([
      Animated.timing(lockScaleAnim, { toValue: 1.15, duration: 100, useNativeDriver: true }),
      Animated.timing(lockScaleAnim, { toValue: 1, duration: 100, useNativeDriver: true }),
    ]).start();
  };

  return (
    <View style={[styles.screen, { paddingTop: insets.top }]}>
      <View style={styles.topHeader}>
        <TouchableOpacity
          style={styles.statusRow}
          activeOpacity={0.7}
          onPress={() =>
            setStatus((prev) =>
              prev === 'auto-paused' ? 'running' : 'auto-paused'
            )
          }
        >
          <View style={[styles.statusDot, { backgroundColor: statusDotColor }]} />
          <Text style={styles.statusLabel}>{statusText}</Text>
        </TouchableOpacity>

        <Text style={styles.modeLabel}>{modeTitle}</Text>
      </View>

      {/* 실제 현재 위치 + 뛴 경로가 그려지는 지도 카드 */}
      <View style={styles.mapCard}>
        <MapView
          ref={mapRef}
          style={StyleSheet.absoluteFill}
          initialRegion={{
            ...currentCoords,
            latitudeDelta: 0.004,
            longitudeDelta: 0.004,
          }}
          showsUserLocation={false}
          showsMyLocationButton={false}
          showsCompass={false}
        >
          {/* 뛴 경로 외곽 검은 선 + 안쪽 형광 라임 선 */}
          {routeCoords.length > 1 && (
            <>
              <Polyline
                coordinates={routeCoords}
                strokeColor={Palette.ink}
                strokeWidth={9}
                lineCap="round"
                lineJoin="round"
              />
              <Polyline
                coordinates={routeCoords}
                strokeColor={Palette.accent}
                strokeWidth={5}
                lineCap="round"
                lineJoin="round"
              />
            </>
          )}

          {/* 출발 지점 마커 */}
          {routeCoords.length > 0 && (
            <Marker coordinate={routeCoords[0]} anchor={{ x: 0.5, y: 0.5 }}>
              <View style={styles.startDot} />
            </Marker>
          )}

          {/* 현재 내 위치 반경 + 파란 점 */}
          <MapCircle
            center={currentCoords}
            radius={28}
            fillColor="rgba(37, 99, 235, 0.16)"
            strokeColor="rgba(37, 99, 235, 0.35)"
            strokeWidth={1}
          />
          <Marker coordinate={currentCoords} anchor={{ x: 0.5, y: 0.5 }}>
            <View style={styles.currentDotOuter}>
              <View style={styles.currentDotInner} />
            </View>
          </Marker>
        </MapView>
      </View>

      <View style={styles.distanceSection}>
        <Text style={styles.bigDistance}>
          {distanceKm.toFixed(2)} <Text style={styles.kmUnit}>km</Text>
        </Text>

        {!isLocked && (
          <TouchableOpacity
            style={styles.testSimBtn}
            activeOpacity={0.75}
            onPress={() => handleAddTestDistance(0.5)}
          >
            <Text style={styles.testSimBtnText}>+0.5km</Text>
          </TouchableOpacity>
        )}
      </View>

      <View style={styles.divider} />

      <View style={styles.metricsRow}>
        <View style={styles.metricCard}>
          <Text style={styles.metricLabel}>시간</Text>
          <Text style={styles.metricVal}>{formatTime(elapsedSec)}</Text>
        </View>

        <View style={styles.metricCard}>
          <Text style={styles.metricLabel}>평균 페이스</Text>
          <Text style={styles.metricVal}>{formattedPace}</Text>
        </View>

        <View style={styles.metricCard}>
          <Text style={styles.metricLabel}>칼로리</Text>
          <Text style={styles.metricVal}>
            {calories} <Text style={styles.kcalUnit}>kcal</Text>
          </Text>
        </View>
      </View>

      {(gpsWeak || status === 'auto-paused') && !isLocked && (
        <View style={styles.alertBanner}>
          {status === 'auto-paused' ? (
            <View style={styles.autoPauseBadge}>
              <Feather name="pause" size={14} color={Palette.ink} />
            </View>
          ) : (
            <Feather name="crosshair" size={20} color="#9CA3AF" />
          )}

          <View style={styles.alertTextCol}>
            <Text style={styles.alertTitle}>
              {status === 'auto-paused'
                ? '멈춰서 기록도 잠시 멈췄어요'
                : 'GPS 신호가 약해요'}
            </Text>
            <Text style={styles.alertSub}>
              {status === 'auto-paused'
                ? '다시 달리면 자동으로 이어서 기록해요'
                : '하늘이 트인 곳으로 가면 거리가 정확해져요'}
            </Text>
          </View>
        </View>
      )}

      <View style={[styles.controlsArea, { paddingBottom: Math.max(insets.bottom, 28) }]}>
        {status === 'paused' ? (
          <View style={styles.pausedButtonsRow}>
            <View style={styles.actionCol}>
              <TouchableOpacity
                style={styles.resumeCircleBtn}
                activeOpacity={0.85}
                onPress={() => setStatus('running')}
              >
                <Feather name="play" size={28} color={Palette.ink} style={{ marginLeft: 3 }} />
              </TouchableOpacity>
              <Text style={styles.actionCaption}>다시 시작</Text>
            </View>

            <View style={styles.actionCol}>
              <Pressable
                style={styles.stopWhiteCircleBtn}
                onPressIn={handlePressInStop}
                onPressOut={handlePressOutStop}
              >
                <View style={styles.stopSquare} />
              </Pressable>
              <Text style={styles.actionCaption}>종료</Text>
            </View>
          </View>
        ) : (
          <View style={styles.runningButtonsRow}>
            <Animated.View style={{ transform: [{ scale: lockScaleAnim }] }}>
              <Pressable
                style={[
                  styles.sideCircleBtn,
                  isLocked && styles.sideCircleBtnLocked,
                ]}
                onPress={() => {
                  if (!isLocked) setIsLocked(true);
                }}
                onLongPress={handleUnlockLongPress}
                delayLongPress={700}
              >
                <Feather name="lock" size={20} color={Palette.ink} />
              </Pressable>
            </Animated.View>

            <TouchableOpacity
              style={styles.pauseMainBtn}
              activeOpacity={0.85}
              disabled={isLocked}
              onPress={() => setStatus('paused')}
            >
              <Feather name="pause" size={30} color={Palette.ink} />
            </TouchableOpacity>

            <Pressable
              style={[
                styles.sideCircleBtn,
                stopProgress > 0 && styles.sideCircleBtnHolding,
              ]}
              disabled={isLocked}
              onPressIn={handlePressInStop}
              onPressOut={handlePressOutStop}
            >
              <View style={styles.stopSquare} />
            </Pressable>
          </View>
        )}
      </View>

      {isLocked && (
        <View style={styles.lockOverlay} pointerEvents="box-none">
          <View style={styles.lockToast}>
            <Text style={styles.lockToastText}>잠금 버튼을 길게 누르면 풀려요</Text>
          </View>
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: Palette.background },
  topHeader: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 22, height: 48 },
  statusRow: { flexDirection: 'row', alignItems: 'center', gap: 7 },
  statusDot: { width: 8, height: 8, borderRadius: 4 },
  statusLabel: { fontSize: 13, fontWeight: '800', color: Palette.ink },
  modeLabel: { fontSize: 13, fontWeight: '600', color: Palette.muted },
  mapCard: { marginHorizontal: 20, height: 220, borderRadius: 24, overflow: 'hidden', backgroundColor: '#E5E7EB', marginTop: 6, borderWidth: 1, borderColor: Palette.border },
  startDot: { width: 12, height: 12, borderRadius: 6, backgroundColor: Palette.surface, borderWidth: 3, borderColor: Palette.ink },
  currentDotOuter: { width: 20, height: 20, borderRadius: 10, backgroundColor: Palette.surface, alignItems: 'center', justifyContent: 'center', shadowColor: '#000', shadowOpacity: 0.2, shadowRadius: 3, elevation: 3 },
  currentDotInner: { width: 13, height: 13, borderRadius: 6.5, backgroundColor: '#2563EB' },
  distanceSection: { paddingHorizontal: 24, paddingTop: 26, paddingBottom: 18, flexDirection: 'row', alignItems: 'baseline', justifyContent: 'space-between' },
  bigDistance: { fontSize: 64, fontWeight: '900', color: Palette.ink, letterSpacing: -1.5 },
  kmUnit: { fontSize: 22, fontWeight: '700', color: Palette.muted },
  testSimBtn: { backgroundColor: Palette.surface, borderWidth: 1, borderColor: Palette.border, paddingHorizontal: 12, paddingVertical: 6, borderRadius: 999 },
  testSimBtnText: { fontSize: 12, fontWeight: '800', color: Palette.muted },
  divider: { height: 1, backgroundColor: Palette.border, marginHorizontal: 22, marginBottom: 18 },
  metricsRow: { flexDirection: 'row', paddingHorizontal: 20, gap: 10 },
  metricCard: { flex: 1, backgroundColor: Palette.surface, borderRadius: 18, paddingVertical: 16, paddingHorizontal: 14, borderWidth: 1, borderColor: Palette.border },
  metricLabel: { fontSize: 12, color: Palette.subText, marginBottom: 8 },
  metricVal: { fontSize: 21, fontWeight: '900', color: Palette.ink },
  kcalUnit: { fontSize: 13, fontWeight: '600', color: Palette.muted },
  alertBanner: { marginHorizontal: 20, marginTop: 22, backgroundColor: Palette.ink, borderRadius: 18, paddingVertical: 15, paddingHorizontal: 18, flexDirection: 'row', alignItems: 'center', gap: 14 },
  autoPauseBadge: { width: 32, height: 32, borderRadius: 16, backgroundColor: Palette.accent, alignItems: 'center', justifyContent: 'center' },
  alertTextCol: { flex: 1 },
  alertTitle: { fontSize: 14, fontWeight: '800', color: Palette.surface, marginBottom: 2 },
  alertSub: { fontSize: 12, color: '#A0A5B1' },
  controlsArea: { marginTop: 'auto', paddingHorizontal: 24, alignItems: 'center' },
  runningButtonsRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 28 },
  sideCircleBtn: { width: 58, height: 58, borderRadius: 29, backgroundColor: Palette.surface, borderWidth: 1, borderColor: Palette.border, alignItems: 'center', justifyContent: 'center', zIndex: 20 },
  sideCircleBtnLocked: { backgroundColor: Palette.accent, borderColor: Palette.ink, borderWidth: 2 },
  sideCircleBtnHolding: { borderColor: Palette.ink, borderWidth: 3.5 },
  pauseMainBtn: { width: 82, height: 82, borderRadius: 41, backgroundColor: Palette.accent, alignItems: 'center', justifyContent: 'center' },
  stopSquare: { width: 15, height: 15, borderRadius: 3, backgroundColor: Palette.ink },
  pausedButtonsRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 36 },
  actionCol: { alignItems: 'center', gap: 10 },
  resumeCircleBtn: { width: 78, height: 78, borderRadius: 39, backgroundColor: Palette.accent, alignItems: 'center', justifyContent: 'center' },
  stopWhiteCircleBtn: { width: 78, height: 78, borderRadius: 39, backgroundColor: Palette.surface, borderWidth: 1, borderColor: Palette.border, alignItems: 'center', justifyContent: 'center' },
  actionCaption: { fontSize: 13, fontWeight: '700', color: Palette.muted },
  lockOverlay: { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, backgroundColor: 'rgba(0, 0, 0, 0.32)', alignItems: 'center', justifyContent: 'center', zIndex: 10 },
  lockToast: { backgroundColor: Palette.ink, paddingHorizontal: 22, paddingVertical: 13, borderRadius: 999, marginBottom: 140 },
  lockToastText: { fontSize: 14, fontWeight: '700', color: Palette.surface },
});