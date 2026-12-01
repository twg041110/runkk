import React, { useState, useCallback, useMemo, useEffect, useRef } from 'react';
import { StyleSheet, Text, View, ScrollView, TouchableOpacity, Alert } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Feather, Ionicons } from '@expo/vector-icons';
import { useRouter, useFocusEffect } from 'expo-router';
import MapView, { Marker, Circle as MapCircle } from 'react-native-maps';
import * as Location from 'expo-location';
import { getRunRecords, getWeeklyGoal, RunRecord } from '../utils/runStorage';
import { getNotifications } from '../utils/notificationStorage';

const Palette = {
  background: '#F4F5F7',
  ink: '#212124',
  muted: '#767676',
  surface: '#FFFFFF',
  border: '#E5E5E5',
  alert: '#FF3B30',
  accent: '#D9FA4B',
};

const WEEK = ['월', '화', '수', '목', '금', '토', '일'];

// GPS 로딩 전 기본 좌표 (여의도한강공원)
const DEFAULT_COORDS = {
  latitude: 37.5283,
  longitude: 126.9327,
};

export default function HomeScreen() {
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const mapRef = useRef<MapView | null>(null);

  const [hasUnreadNoti, setHasUnreadNoti] = useState(false);
  const [records, setRecords] = useState<RunRecord[]>([]);
  const [goalKm, setGoalKm] = useState(15);

  // 실제 현재 위치 및 주소 상태
  const [currentCoords, setCurrentCoords] = useState(DEFAULT_COORDS);
  const [placeTitle, setPlaceTitle] = useState('현재 위치 확인 중...');
  const [placeAddress, setPlaceAddress] = useState('GPS 위치를 불러오고 있어요');

  const fetchCurrentLocation = async (animateCamera = false) => {
    try {
      const { status } = await Location.requestForegroundPermissionsAsync();
      if (status !== 'granted') {
        setPlaceTitle('위치 권한 필요');
        setPlaceAddress('설정에서 위치 권한을 허용해 주세요');
        return;
      }

      const loc = await Location.getCurrentPositionAsync({
        accuracy: Location.Accuracy.Balanced,
      });

      const nextCoords = {
        latitude: loc.coords.latitude,
        longitude: loc.coords.longitude,
      };
      setCurrentCoords(nextCoords);

      if (animateCamera && mapRef.current) {
        mapRef.current.animateToRegion(
          {
            ...nextCoords,
            latitudeDelta: 0.008,
            longitudeDelta: 0.008,
          },
          500
        );
      }

      // 좌표를 실제 한글 주소로 변환
      const geocoded = await Location.reverseGeocodeAsync(nextCoords);
      if (geocoded && geocoded.length > 0) {
        const g = geocoded[0];
        const district = g.district || g.subregion || '';
        const street = g.street || g.name || '';
        const city = g.city || g.region || '';

        setPlaceTitle(street || district || '내 현재 위치');
        setPlaceAddress([city, district, street].filter(Boolean).join(' ') || '현재 GPS 위치');
      } else {
        setPlaceTitle('내 현재 위치');
        setPlaceAddress(`${nextCoords.latitude.toFixed(4)}, ${nextCoords.longitude.toFixed(4)}`);
      }
    } catch {
      setPlaceTitle('내 현재 위치');
      setPlaceAddress('위치 정보를 가져올 수 없어요');
    }
  };

  useEffect(() => {
    fetchCurrentLocation(true);
  }, []);

  useFocusEffect(
    useCallback(() => {
      getRunRecords().then(setRecords);
      getWeeklyGoal().then(setGoalKm);
      getNotifications().then((list) => {
        setHasUnreadNoti(list.some((n) => !n.isRead));
      });
    }, [])
  );

  const weeklySummary = useMemo(() => {
    const now = new Date();
    const dayIdx = now.getDay();
    const todayLabel = WEEK[dayIdx === 0 ? 6 : dayIdx - 1];

    const diffToMon = dayIdx === 0 ? -6 : 1 - dayIdx;
    const monday = new Date(now);
    monday.setDate(now.getDate() + diffToMon);
    monday.setHours(0, 0, 0, 0);

    const sunday = new Date(monday);
    sunday.setDate(monday.getDate() + 6);
    sunday.setHours(23, 59, 59, 999);

    const thisWeekRuns = records.filter((r) => {
      const d = new Date(r.isoDate);
      return d >= monday && d <= sunday;
    });

    const weeklyKm = thisWeekRuns.reduce((sum, r) => sum + r.distanceKm, 0);

    const runDaysSet = new Set<string>();
    thisWeekRuns.forEach((r) => {
      const d = new Date(r.isoDate);
      const idx = d.getDay() === 0 ? 6 : d.getDay() - 1;
      runDaysSet.add(WEEK[idx]);
    });

    const weeklyTotalsByWeek = new Map<string, number>();
    records.forEach((r) => {
      const d = new Date(r.isoDate);
      const dIdx = d.getDay();
      const mon = new Date(d);
      mon.setDate(d.getDate() + (dIdx === 0 ? -6 : 1 - dIdx));
      const key = `${mon.getFullYear()}-${mon.getMonth()}-${mon.getDate()}`;
      weeklyTotalsByWeek.set(key, (weeklyTotalsByWeek.get(key) || 0) + r.distanceKm);
    });

    const bestWeeklyKm =
      weeklyTotalsByWeek.size > 0
        ? Math.max(...Array.from(weeklyTotalsByWeek.values()))
        : 0;

    return {
      weeklyKm: Number(weeklyKm.toFixed(1)),
      runDays: Array.from(runDaysSet),
      todayLabel,
      bestWeeklyKm: Number(bestWeeklyKm.toFixed(1)),
    };
  }, [records]);

  const progressPercent = Math.min(100, (weeklySummary.weeklyKm / goalKm) * 100);
  const challengePercent =
    weeklySummary.bestWeeklyKm > 0
      ? Math.min(100, (weeklySummary.weeklyKm / weeklySummary.bestWeeklyKm) * 100)
      : 0;

  const handleLocateMe = () => {
    fetchCurrentLocation(true);
  };

  const handlePressBell = () => {
    setHasUnreadNoti(false);
    router.push('/notifications' as any);
  };

  return (
    <View style={styles.screen}>
      {/* 상단 헤더 */}
      <View style={[styles.header, { paddingTop: insets.top + 16 }]}>
        <View style={styles.titleBox}>
          <Text style={styles.title}>런크크</Text>
          <Text style={styles.subtitle}>오늘도 좋은 페이스로 달려볼까요?</Text>
        </View>

        <View style={styles.headerActions}>
          <TouchableOpacity style={styles.iconButton} activeOpacity={0.7} onPress={handlePressBell}>
            <Feather name="bell" color={Palette.ink} size={20} />
            {hasUnreadNoti && <View style={styles.badge} />}
          </TouchableOpacity>

          <TouchableOpacity
            style={styles.iconButton}
            activeOpacity={0.7}
            onPress={() => router.push('/profile' as any)}
          >
            <Feather name="user" color={Palette.ink} size={20} />
          </TouchableOpacity>
        </View>
      </View>

      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.content}>
        {/* 주간 러닝 기록 카드 */}
        <TouchableOpacity
          style={styles.weekCard}
          activeOpacity={0.9}
          onPress={() => router.push('/weekly-record' as any)}
        >
          <View style={styles.rowBetween}>
            <Text style={styles.weekLabel}>이번 주 러닝</Text>
            <View style={styles.goalChip}>
              <Text style={styles.goalText}>목표 {goalKm} km</Text>
            </View>
          </View>

          <View style={styles.distanceRow}>
            <Text style={styles.distance}>{weeklySummary.weeklyKm.toFixed(1)}</Text>
            <Text style={styles.distanceGoal}>/ {goalKm} km</Text>
          </View>

          <View style={styles.track}>
            <View style={[styles.trackFill, { width: `${progressPercent}%` }]} />
          </View>

          <View style={styles.week}>
            {WEEK.map((day) => {
              const isDone = weeklySummary.runDays.includes(day);
              const isToday = day === weeklySummary.todayLabel;

              return (
                <View key={day} style={styles.day}>
                  <View
                    style={[
                      styles.dayDot,
                      isDone && styles.dayDotDone,
                      isToday && !isDone && styles.dayDotToday,
                    ]}
                  />
                  <Text style={[styles.dayLabel, isToday && styles.dayLabelToday]}>{day}</Text>
                </View>
              );
            })}
          </View>
        </TouchableOpacity>

        {/* 챌린지 띠 배너 */}
        <TouchableOpacity
          style={styles.challengeBanner}
          activeOpacity={0.85}
          onPress={() => router.push('/weekly-record' as any)}
        >
          <Text style={styles.challengeTitle}>챌린지</Text>
          <View style={styles.challengeProgressBg}>
            <View style={[styles.challengeProgressFill, { width: `${challengePercent}%` }]} />
          </View>
          <Text style={styles.challengeDesc}>
            나의 주간 최고기록 {weeklySummary.bestWeeklyKm.toFixed(1)}km
          </Text>
        </TouchableOpacity>

        {/* 실제 내 현재 위치 지도 카드 */}
        <View style={styles.mapCard}>
          <MapView
            ref={mapRef}
            style={StyleSheet.absoluteFill}
            initialRegion={{
              ...currentCoords,
              latitudeDelta: 0.008,
              longitudeDelta: 0.008,
            }}
            showsUserLocation={false}
            showsMyLocationButton={false}
            showsCompass={false}
          >
            <MapCircle
              center={currentCoords}
              radius={65}
              fillColor="rgba(0, 143, 255, 0.14)"
              strokeColor="rgba(0, 143, 255, 0.35)"
              strokeWidth={1}
            />
            <Marker coordinate={currentCoords} anchor={{ x: 0.5, y: 0.5 }}>
              <View style={styles.myLocationOuter}>
                <View style={styles.myLocationInner} />
              </View>
            </Marker>
          </MapView>

          <View style={styles.locationChip}>
            <Text style={styles.locationChipText}>내 위치</Text>
          </View>

          <View style={styles.placeCard}>
            <View style={styles.placeText}>
              <Text style={styles.placeName} numberOfLines={1}>
                {placeTitle}
              </Text>
              <Text style={styles.placeAddress} numberOfLines={1}>
                {placeAddress}
              </Text>
            </View>
            <TouchableOpacity style={styles.locateButton} activeOpacity={0.8} onPress={handleLocateMe}>
              <Feather name="crosshair" color={Palette.surface} size={20} />
            </TouchableOpacity>
          </View>
        </View>

        <View style={{ height: 100 }} />
      </ScrollView>

      {/* 하단 탭 바 */}
      <View style={styles.bottomBar}>
        <TouchableOpacity
          style={styles.tabItem}
          activeOpacity={0.7}
          onPress={() => router.push('/community' as any)}
        >
          <Ionicons name="chatbubble-outline" size={24} color="#767676" />
          <Text style={styles.tabText}>커뮤니티</Text>
        </TouchableOpacity>

        <TouchableOpacity
          style={styles.tabItem}
          activeOpacity={0.7}
          onPress={() => router.push('/course' as any)}
        >
          <Feather name="map" size={24} color="#767676" />
          <Text style={styles.tabText}>코스 추천</Text>
        </TouchableOpacity>

        <View style={styles.tabItemEmpty} pointerEvents="none" />

        <TouchableOpacity
          style={styles.tabItem}
          activeOpacity={0.7}
          onPress={() => router.push('/friends' as any)}
        >
          <Feather name="users" size={24} color="#767676" />
          <Text style={styles.tabText}>친구와 러닝</Text>
        </TouchableOpacity>

        <TouchableOpacity
          style={styles.tabItem}
          activeOpacity={0.7}
          onPress={() => router.push('/crew' as any)}
        >
          <Feather name="flag" size={24} color="#767676" />
          <Text style={styles.tabText}>크루</Text>
        </TouchableOpacity>
      </View>

      {/* 중앙 러닝 시작 버튼 */}
      <View style={styles.fabContainer}>
        <TouchableOpacity
          style={styles.fabButton}
          activeOpacity={0.8}
          onPress={() => router.push('/countdown' as any)}
        >
          <Ionicons name="play" size={24} color="white" />
          <Text style={styles.fabText}>러닝 시작</Text>
        </TouchableOpacity>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: Palette.background },
  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 24, paddingBottom: 10 },
  titleBox: { gap: 2 },
  title: { fontSize: 24, fontWeight: '900', letterSpacing: -0.48, color: Palette.ink },
  subtitle: { fontSize: 14, color: Palette.muted },
  headerActions: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  iconButton: { width: 44, height: 44, borderRadius: 14, borderWidth: 1, borderColor: Palette.border, backgroundColor: Palette.surface, alignItems: 'center', justifyContent: 'center' },
  badge: { position: 'absolute', top: 9, right: 10, width: 11, height: 11, borderRadius: 5.5, borderWidth: 2, borderColor: Palette.surface, backgroundColor: Palette.alert },
  content: { paddingHorizontal: 24, paddingBottom: 44 },
  weekCard: { gap: 14, paddingTop: 20, paddingBottom: 18, paddingHorizontal: 20, borderRadius: 24, backgroundColor: Palette.ink, marginBottom: 14 },
  rowBetween: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  weekLabel: { fontSize: 13, fontWeight: '500', color: '#B8BDC6' },
  goalChip: { paddingVertical: 4, paddingHorizontal: 10, borderRadius: 999, backgroundColor: Palette.accent },
  goalText: { fontSize: 12, fontWeight: '700', color: Palette.ink },
  distanceRow: { flexDirection: 'row', alignItems: 'baseline', gap: 8 },
  distance: { fontSize: 42, lineHeight: 42, fontWeight: '700', letterSpacing: -1.26, color: Palette.background },
  distanceGoal: { fontSize: 15, fontWeight: '500', color: '#9AA0AA' },
  track: { height: 8, borderRadius: 999, backgroundColor: '#2E3137', overflow: 'hidden' },
  trackFill: { height: '100%', borderRadius: 999, backgroundColor: Palette.accent },
  week: { flexDirection: 'row', gap: 6 },
  day: { flex: 1, alignItems: 'center', gap: 6 },
  dayDot: { width: 22, height: 22, borderRadius: 11, backgroundColor: '#2E3137' },
  dayDotDone: { backgroundColor: Palette.accent },
  dayDotToday: { backgroundColor: 'transparent', borderWidth: 2, borderColor: Palette.accent },
  dayLabel: { fontSize: 11, color: '#B8BDC6' },
  dayLabelToday: { fontWeight: '700', color: Palette.background },
  challengeBanner: { backgroundColor: Palette.ink, borderRadius: 16, flexDirection: 'row', alignItems: 'center', paddingHorizontal: 16, paddingVertical: 14, marginBottom: 14 },
  challengeTitle: { color: Palette.surface, fontSize: 13, fontWeight: 'bold', marginRight: 12 },
  challengeProgressBg: { flex: 1, height: 6, backgroundColor: '#333333', borderRadius: 3, marginRight: 12, overflow: 'hidden' },
  challengeProgressFill: { height: '100%', backgroundColor: Palette.accent, borderRadius: 3 },
  challengeDesc: { color: Palette.surface, fontSize: 12 },
  mapCard: { height: 300, borderRadius: 24, borderWidth: 1, borderColor: Palette.border, backgroundColor: '#ECEEF1', overflow: 'hidden' },
  myLocationOuter: { width: 22, height: 22, borderRadius: 11, backgroundColor: Palette.surface, alignItems: 'center', justifyContent: 'center', shadowColor: '#000', shadowOpacity: 0.2, shadowRadius: 3, elevation: 3 },
  myLocationInner: { width: 14, height: 14, borderRadius: 7, backgroundColor: '#008FFF' },
  locationChip: { position: 'absolute', top: 13, left: 13, paddingVertical: 6, paddingHorizontal: 12, borderRadius: 999, borderWidth: 1, borderColor: Palette.border, backgroundColor: Palette.surface },
  locationChipText: { fontSize: 12, fontWeight: '600', color: Palette.ink },
  placeCard: { position: 'absolute', left: 11, right: 11, bottom: 11, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingVertical: 10, paddingLeft: 16, paddingRight: 10, borderRadius: 16, borderWidth: 1, borderColor: Palette.border, backgroundColor: Palette.surface },
  placeText: { flex: 1, gap: 2, marginRight: 8 },
  placeName: { fontSize: 15, fontWeight: '700', color: Palette.ink },
  placeAddress: { fontSize: 12, color: Palette.muted },
  locateButton: { width: 44, height: 44, borderRadius: 12, backgroundColor: Palette.ink, alignItems: 'center', justifyContent: 'center' },
  bottomBar: {
    position: 'absolute',
    bottom: 0,
    left: 0,
    right: 0,
    height: 85,
    backgroundColor: Palette.surface,
    flexDirection: 'row',
    justifyContent: 'space-around',
    alignItems: 'center',
    paddingBottom: 20,
    borderTopWidth: 1,
    borderColor: Palette.border,
    zIndex: 1,
  },
  tabItem: { alignItems: 'center', justifyContent: 'center', flex: 1 },
  tabItemEmpty: { flex: 1 },
  tabText: { fontSize: 10, color: Palette.muted, marginTop: 4 },
  fabContainer: {
    position: 'absolute',
    bottom: 40,
    alignSelf: 'center',
    zIndex: 20,
    elevation: 20,
  },
  fabButton: { width: 80, height: 80, borderRadius: 40, backgroundColor: Palette.ink, justifyContent: 'center', alignItems: 'center', borderWidth: 4, borderColor: Palette.surface },
  fabText: { color: Palette.surface, fontSize: 11, fontWeight: 'bold', marginTop: 2 },
});