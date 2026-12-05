import AsyncStorage from '@react-native-async-storage/async-storage';
import * as Linking from 'expo-linking';
import * as Location from 'expo-location';
import { router, useFocusEffect } from 'expo-router';
import { useCallback, useEffect, useRef, useState } from 'react';
import { AppState, Pressable, StyleSheet, Text, View } from 'react-native';
import MapView, { Marker, PROVIDER_DEFAULT } from 'react-native-maps';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Svg, { Circle, Line } from 'react-native-svg';

import { BellIcon, LocationOffIcon, ProfileIcon, SunIcon } from '@/components/common/icons';
import { Palette } from '@/constants/theme';
import { fetchMyRuns } from '@/lib/runs';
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

function getTodayLabel() {
  const idx = new Date().getDay();
  return WEEK[idx === 0 ? 6 : idx - 1];
}

export default function HomeScreen() {
  const insets = useSafeAreaInsets();
  const mapRef = useRef<MapView | null>(null);

  // 실시간 누적 데이터 상태 (기본값 0)
  const [weeklyKm, setWeeklyKm] = useState(0);
  const [goalKm, setGoalKm] = useState(15);
  const [bestWeekKm, setBestWeekKm] = useState(0);
  const [runDays, setRunDays] = useState<string[]>([]);
  const [hasUnreadNoti, setHasUnreadNoti] = useState(false);

  // 실제 GPS 위치 및 주소 상태
  const [coords, setCoords] = useState<{ latitude: number; longitude: number } | null>(null);
  const [placeName, setPlaceName] = useState('현재 위치 확인 중...');
  const [placeAddress, setPlaceAddress] = useState('GPS 신호를 수신하고 있습니다');

  const todayLabel = getTodayLabel();
  const leftKm = Math.max(goalKm - weeklyKm, 0);

  const [permission, requestPermission, getPermission] = Location.useForegroundPermissions();
  const locationOff = permission !== null && !permission.granted;

  // 화면 포커스될 때마다 runStorage에서 실제 러닝 기록 불러오기
  const loadDashboardData = useCallback(async () => {
    try {
      const records = await fetchMyRuns(); // 로그인했으면 서버 기록, 계정 없이면 폰 기록
      const [savedGoal, savedBest, unreadRaw] = await Promise.all([
        AsyncStorage.getItem(STORAGE_KEYS.GOAL_KM),
        AsyncStorage.getItem(STORAGE_KEYS.BEST_WEEK_KM),
        AsyncStorage.getItem(STORAGE_KEYS.UNREAD_NOTI),
      ]);

      const currentGoal = savedGoal ? Number(savedGoal) : 15;
      setGoalKm(currentGoal);
      setHasUnreadNoti(unreadRaw === 'true');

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

      const prevBest = savedBest ? Number(savedBest) : 0;
      const updatedBest = Math.max(prevBest, thisWeekTotal);
      setBestWeekKm(updatedBest);
    } catch (e) {
      console.warn('홈 데이터 로드 실패:', e);
    }
  }, []);

  useFocusEffect(
    useCallback(() => {
      loadDashboardData();
    }, [loadDashboardData])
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

  const bestDenominator = Math.max(bestWeekKm, goalKm, 1);

  return (
    <View style={styles.screen}>
      <View style={[styles.header, { paddingTop: insets.top + 16 }]}>
        <Text style={styles.title}>런크크</Text>
        <View style={styles.headerButtons}>
          <Pressable
            style={styles.iconButton}
            onPress={() => router.push('/settings/notifications')}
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

      <View style={styles.content}>
        {/* 이번 주 러닝 요약 -> 누르면 주간 러닝 기록 통계(/record-stats)로 이동 */}
        <Pressable
          style={styles.weekCard}
          onPress={() => router.push('/record-stats' as any)}
          accessibilityRole="button">
          <Text style={styles.weekLabel}>이번 주 러닝</Text>
          <View style={styles.weather}>
            <SunIcon color={Palette.surface} size={28} />
            <Text style={styles.weatherText}>맑음</Text>
          </View>

          <View style={styles.progress}>
            <View style={styles.distanceRow}>
              <View style={styles.distanceValue}>
                <Text style={styles.distance}>
                  {weeklyKm.toFixed(1)} / {goalKm}
                </Text>
                <Text style={styles.distanceUnit}>km</Text>
              </View>
              <Text style={styles.leftText}>{leftKm.toFixed(1)}km 남았어요</Text>
            </View>
            <View style={styles.track}>
              <View
                style={[
                  styles.trackFill,
                  { width: `${Math.min(weeklyKm / Math.max(goalKm, 1), 1) * 100}%` },
                ]}
              />
            </View>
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

        {/* 챌린지: 이번 주 거리를 나의 주간 최고기록과 비교 */}
        <Pressable
          style={styles.challenge}
          onPress={() => router.push('/challenge')}
          accessibilityRole="button">
          <Text style={styles.challengeLabel}>챌린지</Text>
          <View style={styles.challengeTrack}>
            <View
              style={[
                styles.trackFill,
                { width: `${Math.min(weeklyKm / bestDenominator, 1) * 100}%` },
              ]}
            />
          </View>
          <Text style={styles.challengeText}>나의 주간 최고기록 {bestWeekKm.toFixed(1)}km</Text>
        </Pressable>

        {/* 실제 GPS 지도 카드 */}
        <View style={styles.mapCard}>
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
                {coords && (
                  <Marker coordinate={coords} title="내 위치">
                    <View style={styles.myDotOuter}>
                      <View style={styles.myDotInner} />
                    </View>
                  </Marker>
                )}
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
            </>
          )}
        </View>
      </View>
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
    borderWidth: 1,
    borderColor: Palette.border,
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
  myDotOuter: {
    width: 24,
    height: 24,
    borderRadius: 12,
    backgroundColor: 'rgba(0, 143, 255, 0.22)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  myDotInner: {
    width: 12,
    height: 12,
    borderRadius: 6,
    borderWidth: 2,
    borderColor: '#FFFFFF',
    backgroundColor: '#008FFF',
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