import AsyncStorage from '@react-native-async-storage/async-storage';
import * as Linking from 'expo-linking';
import * as Location from 'expo-location';
import { router, useFocusEffect } from 'expo-router';
import { useCallback, useEffect, useRef, useState } from 'react';
import { AppState, Pressable, StyleSheet, Text, View } from 'react-native';
import MapView, { Marker, PROVIDER_DEFAULT } from 'react-native-maps';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Svg, { Circle, Line } from 'react-native-svg';

import {
  BellIcon,
  CloudIcon,
  LocationOffIcon,
  MoonIcon,
  PartlyCloudyIcon,
  ProfileIcon,
  RainIcon,
  SnowIcon,
  SunIcon,
} from '@/components/common/icons';
import { useTabBarSpace } from '@/components/common/tab-bar-space';
import { useLoginGate } from '@/components/common/login-sheet';
import { NoTabSwipe } from '@/components/common/tab-swipe';
import { FriendEdgeMarkers } from '@/components/home/friend-edge-markers';
import { FriendMarkers } from '@/components/home/friend-markers';
import { Palette } from '@/constants/theme';
import { api, hasToken, type WeeklySummary } from '@/lib/api';
import { bestWeekOf, type BestWeek } from '@/lib/best-week';
import { fetchUnreadCount } from '@/lib/notifications';
import { fetchMyRuns } from '@/lib/runs';
import { fetchWeather, WEATHER_LABEL, type Weather } from '@/lib/weather';
import { STORAGE_KEYS } from '@/utils/runStorage';

const DARK_TRACK = '#2E3137';
const DARK_TEXT = '#C9CBD1';
const WEEK = ['월', '화', '수', '목', '금', '토', '일'];

function getCurrentWeekRange() {
  const now = new Date();
  const day = now.getDay(); // 0(일) ~ 6(토)
  const diffToMon = day === 0 ? -6 : 1 - day;
  const monday = new Date(now);
  monday.setHours(0, 0, 0, 0);
  monday.setDate(now.getDate() + diffToMon);

  const sunday = new Date(monday);
  sunday.setDate(monday.getDate() + 6);
  sunday.setHours(23, 59, 59, 999);
  return { monday, sunday };
}

/** 날씨 아이콘: 맑은 밤은 달, 나머지는 날씨 종류대로 */
function WeatherIcon({ weather }: { weather: Weather }) {
  const props = { color: Palette.surface, size: 28 };
  if (weather.kind === 'clear') return weather.isDay ? <SunIcon {...props} /> : <MoonIcon {...props} />;
  if (weather.kind === 'partly') return <PartlyCloudyIcon {...props} />;
  if (weather.kind === 'cloudy') return <CloudIcon {...props} />;
  if (weather.kind === 'snow') return <SnowIcon {...props} />;
  return <RainIcon {...props} />;
}

function getTodayLabel() {
  const idx = new Date().getDay();
  return WEEK[idx === 0 ? 6 : idx - 1];
}

export default function HomeScreen() {
  const tabSpace = useTabBarSpace(); // 떠 있는 하단 탭 바에 가려지지 않게 아래에 비워 둘 높이
  const insets = useSafeAreaInsets();
  const gate = useLoginGate(); // 계정 없이 들어왔으면 알림 버튼에서 로그인 시트
  const mapRef = useRef<MapView | null>(null);

  // 실시간 누적 데이터 상태 (기본값 0)
  const [weeklyKm, setWeeklyKm] = useState(0);
  const [goalKm, setGoalKm] = useState<number | null>(null); // 주간 목표 (목표가 없거나 아직 못 받았으면 null)
  const [best, setBest] = useState<BestWeek | null>(null); // 주간 최고기록 (lib/best-week.ts, 받기 전에는 null)
  const [runDays, setRunDays] = useState<string[]>([]);
  const [hasUnreadNoti, setHasUnreadNoti] = useState(false);

  // 실제 GPS 위치 및 주소 상태
  const [coords, setCoords] = useState<{ latitude: number; longitude: number } | null>(null);
  // 지도가 알려 주는 지금 내 위치 (움직이면 계속 바뀌어요). 파란 점 둘레의 옅은 원을 여기에 그려요
  const [livePos, setLivePos] = useState<{ latitude: number; longitude: number } | null>(null);
  const [placeName, setPlaceName] = useState('현재 위치 확인 중...');
  const [placeAddress, setPlaceAddress] = useState('GPS 신호를 수신하고 있습니다');
  // 지금 날씨 (lib/weather.ts). 위치를 모르거나 못 받았으면 null → 카드에서 날씨 칸을 숨겨요
  const [weather, setWeather] = useState<Weather | null>(null);

  const todayLabel = getTodayLabel();
  const leftKm = Math.max((goalKm ?? 0) - weeklyKm, 0);

  const [permission, requestPermission, getPermission] = Location.useForegroundPermissions();
  const locationOff = permission !== null && !permission.granted;

  // 화면이 보일 때마다 이번 주 러닝을 불러와요
  // - 로그인했으면: 서버 이번 주 요약 (GET /api/runs/weekly) — 이번 주 거리 · 회원가입 때 정한 주간 목표 · 요일별 거리
  // - 계정 없이 들어왔으면: 폰에 저장된 기록으로 계산하고, 목표는 폰에 저장된 값(없으면 15km)
  const loadDashboardData = useCallback(async () => {
    try {
      const savedGoal = await AsyncStorage.getItem(STORAGE_KEYS.GOAL_KM);

      if (hasToken()) {
        // 알림 버튼 빨간 점: 서버의 안 읽은 알림 수 (못 받으면 점 없이)
        fetchUnreadCount()
          .then((count) => setHasUnreadNoti(count > 0))
          .catch(() => {});
        // 챌린지 바: 지난 기록까지 모두 받아서 주간 최고기록을 계산해요 (못 받아도 이번 주 카드는 그려요)
        fetchMyRuns()
          .then((runs) => setBest(bestWeekOf(runs)))
          .catch(() => {});
        const week = await api<WeeklySummary>('GET', '/api/runs/weekly');
        const total = Number(week.totalKm) || 0;
        setWeeklyKm(total);
        setGoalKm(week.weeklyGoalKm ? Number(week.weeklyGoalKm) : null);
        // days는 월요일부터 7개. 1m라도 달린 날만 노란 동그라미
        setRunDays(WEEK.filter((_, i) => Number(week.days[i]?.distanceKm) > 0));
        return;
      }

      const records = await fetchMyRuns(); // 계정 없이: 폰에 저장된 기록
      setBest(bestWeekOf(records));
      setGoalKm(savedGoal ? Number(savedGoal) : 15);

      const { monday, sunday } = getCurrentWeekRange();
      let thisWeekTotal = 0;
      const activeDaySet = new Set<string>();

      for (const rec of records) {
        const d = new Date(rec.date);
        if (d >= monday && d <= sunday) {
          thisWeekTotal += Number(rec.distanceKm) || 0;
          const dayIdx = d.getDay();
          activeDaySet.add(WEEK[dayIdx === 0 ? 6 : dayIdx - 1]);
        }
      }

      setWeeklyKm(thisWeekTotal);
      setRunDays(Array.from(activeDaySet));
    } catch (e) {
      console.warn('홈 데이터 로드 실패:', e);
    }
  }, []);

  useFocusEffect(
    useCallback(() => {
      loadDashboardData();
    }, [loadDashboardData])
  );

  // 화면이 보일 때마다 지금 위치의 날씨를 받아요 (30분 안이면 받아 둔 값을 써서 서버에 다시 묻지 않아요)
  useFocusEffect(
    useCallback(() => {
      if (!coords) return;
      let cancelled = false;
      fetchWeather(coords.latitude, coords.longitude)
        .then((w) => !cancelled && setWeather(w))
        .catch(() => !cancelled && setWeather(null)); // 인터넷이 안 되면 날씨 칸을 숨겨요
      return () => {
        cancelled = true;
      };
    }, [coords])
  );

  // 앱 복귀 시 위치 권한 재확인
  useEffect(() => {
    const sub = AppState.addEventListener('change', (state) => {
      if (state === 'active') getPermission();
    });
    return () => sub.remove();
  }, [getPermission]);

  // 위치 권한 허용 시 실제 GPS 좌표 및 도로명/동 주소 조회
  useEffect(() => {
    if (!permission?.granted) return;

    let isMounted = true;
    (async () => {
      try {
        const current = await Location.getCurrentPositionAsync({
          accuracy: Location.Accuracy.Balanced,
        });
        if (!isMounted) return;

        const nextCoords = {
          latitude: current.coords.latitude,
          longitude: current.coords.longitude,
        };
        setCoords(nextCoords);

        const geocoded = await Location.reverseGeocodeAsync(nextCoords);
        if (!isMounted) return;

        if (geocoded.length > 0) {
          const g = geocoded[0];
          const district = g.district || g.subregion || g.city || '';
          const street = g.street || g.name || '주변 러닝 코스';
          const fullAddr = [g.region, g.city, g.district, g.street]
            .filter(Boolean)
            .join(' ');
          setPlaceName(street);
          setPlaceAddress(fullAddr || district || '현재 GPS 위치');
        }
      } catch {
        if (isMounted) {
          setPlaceName('현재 위치');
          setPlaceAddress('GPS 위치 정보를 가져왔습니다');
        }
      }
    })();

    return () => {
      isMounted = false;
    };
  }, [permission?.granted]);

  const turnOnLocation = () => {
    if (permission?.canAskAgain) requestPermission();
    else Linking.openSettings();
  };

  const centerToMyLocation = () => {
    if (!coords || !mapRef.current) return;
    mapRef.current.animateToRegion(
      {
        latitude: coords.latitude,
        longitude: coords.longitude,
        latitudeDelta: 0.008,
        longitudeDelta: 0.008,
      },
      450
    );
  };

  // 챌린지 바: 이번 주 거리 / 지난주까지의 최고기록. 지난 기록이 없으면(첫 주) 이번 주가 곧 최고기록이라 달렸으면 꽉 채워요
  const challengeKm = best?.prevBestKm ?? best?.best?.km ?? 0;
  const challengeRate = !best ? 0 : best.prevBestKm === null ? (best.thisWeekKm > 0 ? 1 : 0) : Math.min(best.thisWeekKm / best.prevBestKm, 1);

  return (
    <View style={styles.screen}>
      <View style={[styles.header, { paddingTop: insets.top + 16 }]}>
        <Text style={styles.title}>런크크</Text>
        <View style={styles.headerButtons}>
          <Pressable
            style={styles.iconButton}
            onPress={() => gate.check() && router.push('/notifications')}
            accessibilityRole="button"
            accessibilityLabel="알림">
            <BellIcon color={Palette.ink} size={24} />
            {hasUnreadNoti && <View style={styles.badge} />}
          </Pressable>
          <Pressable
            style={styles.iconButton}
            onPress={() => router.push('/profile')}
            accessibilityRole="button"
            accessibilityLabel="내 정보">
            <ProfileIcon color={Palette.ink} size={24} />
          </Pressable>
        </View>
      </View>

      <View style={[styles.content, { paddingBottom: 12 + tabSpace }]}>
        {/* 이번 주 러닝 요약 -> 누르면 주간 러닝(weekly-run.tsx). 기록 통계는 내 정보 메뉴에서 들어가요 */}
        <Pressable
          style={styles.weekCard}
          onPress={() => router.push('/weekly-run')}
          accessibilityRole="button">
          <Text style={styles.weekLabel}>이번 주 러닝</Text>
          {/* 지금 날씨: 위치 권한이 없거나 날씨를 못 받았으면 숨겨요 */}
          {!locationOff && weather && (
            <View style={styles.weather} accessibilityLabel={`지금 날씨 ${WEATHER_LABEL[weather.kind]} ${weather.tempC}도`}>
              <WeatherIcon weather={weather} />
              <Text style={styles.weatherText}>{weather.tempC}°C</Text>
            </View>
          )}

          <View style={styles.progress}>
            <View style={styles.distanceRow}>
              <View style={styles.distanceValue}>
                <Text style={styles.distance}>
                  {/* 주간 목표를 안 정했으면 이번 주 거리만 보여요 (러닝 시작 화면 카드와 같아요) */}
                  {weeklyKm.toFixed(1)}
                  {goalKm !== null && ` / ${goalKm}`}
                </Text>
                <Text style={styles.distanceUnit}>km</Text>
              </View>
              {/* 목표를 채웠으면 "0.0km 남았어요" 대신 "목표 달성!" (주간 러닝 화면과 같은 문구) */}
              {goalKm !== null && <Text style={styles.leftText}>{weeklyKm >= goalKm ? '목표 달성!' : `${leftKm.toFixed(1)}km 남았어요`}</Text>}
            </View>
            {goalKm !== null && (
              <View style={styles.track}>
                <View
                  style={[
                    styles.trackFill,
                    { width: `${Math.min(weeklyKm / Math.max(goalKm, 1), 1) * 100}%` },
                  ]}
                />
              </View>
            )}
          </View>

          <View style={styles.week}>
            {WEEK.map((day) => (
              <View key={day} style={styles.day}>
                <View
                  style={[
                    styles.dayDot,
                    runDays.includes(day) && styles.dayDotDone,
                    day === todayLabel && styles.dayDotToday,
                  ]}
                />
                <Text style={[styles.dayLabel, day === todayLabel && styles.dayLabelToday]}>
                  {day}
                </Text>
              </View>
            ))}
          </View>
        </Pressable>

        {/* 챌린지: 이번 주 거리를 나의 주간 최고기록과 비교 (Figma 챌린지 바: 기본 · 최고기록 갱신) */}
        <Pressable
          style={styles.challenge}
          onPress={() => router.push('/challenge')}
          accessibilityRole="button">
          <Text style={styles.challengeLabel}>챌린지</Text>
          <View style={styles.challengeTrack}>
            <View
              style={[
                styles.trackFill,
                { width: `${challengeRate * 100}%` },
              ]}
            />
          </View>
          {best?.renewed ? (
            <View style={styles.renewedBadge}>
              <Text style={styles.renewedLabel}>최고기록 갱신</Text>
            </View>
          ) : (
            <Text style={styles.challengeText}>나의 주간 최고기록 {challengeKm.toFixed(1)}km</Text>
          )}
        </Pressable>

        {/* 실제 GPS 지도 카드 */}
        {/* 지도 안에서 좌우로 움직여도 탭이 넘어가지 않게 해요 (components/common/tab-swipe.tsx) */}
        <NoTabSwipe style={styles.mapCard}>
          {locationOff ? (
            <View style={styles.permissionCover}>
              <View style={styles.permissionIcon}>
                <LocationOffIcon color={Palette.muted} size={26} />
              </View>
              <Text style={styles.permissionTitle}>위치 권한이 꺼져 있어요</Text>
              <Text style={styles.permissionText}>
                {'권한을 켜면 내 위치와 주변 코스를\n지도에서 볼 수 있어요'}
              </Text>
              <Pressable
                style={styles.permissionButton}
                onPress={turnOnLocation}
                accessibilityRole="button">
                <Text style={styles.permissionButtonText}>설정에서 켜기</Text>
              </Pressable>
            </View>
          ) : (
            <>
              <MapView
                ref={mapRef}
                style={StyleSheet.absoluteFill}
                provider={PROVIDER_DEFAULT}
                showsUserLocation
                showsMyLocationButton={false}
                onUserLocationChange={(e) => {
                  const c = e.nativeEvent.coordinate;
                  if (c) setLivePos({ latitude: c.latitude, longitude: c.longitude });
                }}
                region={
                  coords
                    ? {
                        latitude: coords.latitude,
                        longitude: coords.longitude,
                        latitudeDelta: 0.008,
                        longitudeDelta: 0.008,
                      }
                    : {
                        latitude: 37.5665,
                        longitude: 126.978,
                        latitudeDelta: 0.02,
                        longitudeDelta: 0.02,
                      }
                }>
                {/* 내 위치 점은 지도 기본 파란 점(showsUserLocation) 하나만 써요.
                    여기서는 그 둘레의 옅은 원만 그리고, 지도가 알려 주는 위치를 따라가게 해요
                    (예전엔 점까지 따로 그렸는데 처음 위치에 멈춰 있어서 점이 두 개로 보였어요) */}
                {(livePos ?? coords) && (
                  <Marker coordinate={(livePos ?? coords)!} anchor={{ x: 0.5, y: 0.5 }} tappable={false} zIndex={0}>
                    <View style={styles.myHalo} />
                  </Marker>
                )}
                {/* 달리는 중이고 위치 공개를 켠 친구 (components/home/friend-markers.tsx) */}
                <FriendMarkers />
              </MapView>

              <View style={styles.locationChip}>
                <Text style={styles.locationChipText}>내 위치</Text>
              </View>

              <Pressable
                style={styles.recenterButton}
                onPress={centerToMyLocation}
                accessibilityRole="button"
                accessibilityLabel="내 위치로 지도 이동">
                <CrosshairIcon />
              </Pressable>

              <View style={styles.placeCard}>
                <Text style={styles.placeName}>{placeName}</Text>
                <Text style={styles.placeAddress}>{placeAddress}</Text>
              </View>

              {/* 화면 밖 친구를 가장자리에 표시, 누르면 그 친구 위치로 이동 (components/home/friend-edge-markers.tsx) */}
              <FriendEdgeMarkers mapRef={mapRef} />
            </>
          )}
        </NoTabSwipe>
      </View>
      {gate.sheet}
    </View>
  );
}

function CrosshairIcon() {
  return (
    <Svg width={20} height={20} viewBox="0 0 24 24" fill="none">
      <Circle cx={12} cy={12} r={7} stroke={Palette.ink} strokeWidth={2} />
      <Circle cx={12} cy={12} r={2} fill={Palette.ink} />
      <Line x1={12} y1={2} x2={12} y2={5} stroke={Palette.ink} strokeWidth={2} strokeLinecap="round" />
      <Line x1={12} y1={19} x2={12} y2={22} stroke={Palette.ink} strokeWidth={2} strokeLinecap="round" />
      <Line x1={2} y1={12} x2={5} y2={12} stroke={Palette.ink} strokeWidth={2} strokeLinecap="round" />
      <Line x1={19} y1={12} x2={22} y2={12} stroke={Palette.ink} strokeWidth={2} strokeLinecap="round" />
    </Svg>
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
    paddingHorizontal: 20,
  },
  title: {
    paddingLeft: 3,
    fontSize: 28,
    fontWeight: '900',
    color: Palette.ink,
  },
  headerButtons: {
    flexDirection: 'row',
    gap: 8,
  },
  iconButton: {
    width: 44,
    height: 44,
    borderRadius: 14,
    backgroundColor: Palette.surface,
    alignItems: 'center',
    justifyContent: 'center',
  },
  badge: {
    position: 'absolute',
    top: 9,
    left: 21,
    width: 11,
    height: 11,
    borderRadius: 5.5,
    borderWidth: 2,
    borderColor: Palette.surface,
    backgroundColor: Palette.alert,
  },
  content: {
    flex: 1,
    gap: 10,
    paddingTop: 16,
    paddingHorizontal: 20,
    paddingBottom: 20,
  },
  weekCard: {
    gap: 16,
    paddingTop: 18,
    paddingBottom: 16,
    paddingHorizontal: 18,
    borderRadius: 16,
    backgroundColor: Palette.ink,
  },
  weekLabel: {
    fontSize: 14,
    fontWeight: '700',
    color: Palette.surface,
  },
  weather: {
    position: 'absolute',
    top: 18,
    right: 18,
    alignItems: 'center',
    gap: 2,
  },
  weatherText: {
    fontSize: 12,
    fontWeight: '700',
    color: Palette.surface,
  },
  progress: {
    gap: 10,
  },
  distanceRow: {
    flexDirection: 'row',
    alignItems: 'baseline',
    justifyContent: 'space-between',
  },
  distanceValue: {
    flexDirection: 'row',
    alignItems: 'baseline',
    gap: 4,
  },
  distance: {
    fontSize: 32,
    fontWeight: '700',
    color: Palette.surface,
  },
  distanceUnit: {
    fontSize: 15,
    fontWeight: '700',
    color: Palette.surface,
  },
  leftText: {
    fontSize: 13,
    fontWeight: '500',
    color: DARK_TEXT,
  },
  track: {
    height: 10,
    borderRadius: 999,
    backgroundColor: DARK_TRACK,
    overflow: 'hidden',
  },
  trackFill: {
    height: '100%',
    borderRadius: 999,
    backgroundColor: Palette.accent,
  },
  week: {
    flexDirection: 'row',
    gap: 4,
  },
  day: {
    flex: 1,
    alignItems: 'center',
    gap: 6,
  },
  dayDot: {
    width: 34,
    height: 34,
    borderRadius: 17,
    backgroundColor: DARK_TRACK,
  },
  dayDotDone: {
    backgroundColor: Palette.accent,
  },
  dayDotToday: {
    backgroundColor: Palette.surface,
  },
  dayLabel: {
    fontSize: 12,
    fontWeight: '500',
    color: DARK_TEXT,
  },
  dayLabelToday: {
    fontWeight: '700',
    color: Palette.surface,
  },
  challenge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingVertical: 10,
    paddingHorizontal: 18,
    borderRadius: 16,
    backgroundColor: Palette.ink,
  },
  challengeLabel: {
    fontSize: 14,
    fontWeight: '700',
    color: Palette.surface,
  },
  challengeTrack: {
    flex: 1,
    height: 8,
    borderRadius: 4,
    backgroundColor: DARK_TRACK,
    overflow: 'hidden',
  },
  challengeText: {
    fontSize: 12,
    fontWeight: '500',
    color: DARK_TEXT,
  },
  renewedBadge: {
    paddingVertical: 3,
    paddingHorizontal: 8,
    borderRadius: 999,
    backgroundColor: Palette.accent,
  },
  renewedLabel: {
    fontSize: 11,
    fontWeight: '900',
    color: Palette.ink,
  },
  mapCard: {
    flex: 1,
    borderRadius: 22,
    borderWidth: 1,
    borderColor: Palette.border,
    backgroundColor: '#ECEEF1',
    overflow: 'hidden',
  },
  locationChip: {
    position: 'absolute',
    top: 13,
    left: 13,
    paddingVertical: 6,
    paddingHorizontal: 12,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: Palette.border,
    backgroundColor: Palette.surface,
  },
  locationChipText: {
    fontSize: 12,
    fontWeight: '700',
    color: Palette.ink,
  },
  recenterButton: {
    position: 'absolute',
    top: 13,
    right: 13,
    width: 38,
    height: 38,
    borderRadius: 19,
    borderWidth: 1,
    borderColor: Palette.border,
    backgroundColor: Palette.surface,
    alignItems: 'center',
    justifyContent: 'center',
  },
  myHalo: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: 'rgba(0, 143, 255, 0.18)',
  },
  placeCard: {
    position: 'absolute',
    left: 11,
    right: 11,
    bottom: 11,
    gap: 2,
    paddingVertical: 10,
    paddingLeft: 16,
    paddingRight: 10,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: Palette.border,
    backgroundColor: Palette.surface,
  },
  placeName: {
    fontSize: 15,
    fontWeight: '700',
    color: Palette.ink,
  },
  placeAddress: {
    fontSize: 12,
    color: Palette.muted,
  },
  permissionCover: {
    ...StyleSheet.absoluteFill,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    backgroundColor: 'rgba(236, 238, 241, 0.92)',
  },
  permissionIcon: {
    width: 56,
    height: 56,
    marginBottom: 2,
    borderRadius: 28,
    backgroundColor: '#FFFFFF',
    alignItems: 'center',
    justifyContent: 'center',
  },
  permissionTitle: {
    fontSize: 16,
    fontWeight: '700',
    color: Palette.ink,
  },
  permissionText: {
    fontSize: 13,
    lineHeight: 19,
    textAlign: 'center',
    color: Palette.muted,
  },
  permissionButton: {
    marginTop: 4,
    paddingVertical: 11,
    paddingHorizontal: 20,
    borderRadius: 999,
    backgroundColor: Palette.ink,
  },
  permissionButtonText: {
    fontSize: 14,
    fontWeight: '700',
    color: Palette.surface,
  },
});