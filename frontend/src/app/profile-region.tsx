/**
 * 활동 지역 (Figma: 활동 지역 선택)
 * 들어오는 곳: 프로필 수정 → 활동 지역 (주소의 region = 지금 지역, 예: "서울 마포구")
 *
 * - 왼쪽에서 시 · 도, 오른쪽에서 구 · 시 · 군을 골라요 (목록은 constants/regions.ts)
 * - 검색: 구 · 시 · 군 이름으로 찾아요 (예: 마포). 동 이름 목록은 없어서 동으로는 못 찾아요
 * - 현재 위치로 찾기: 폰 위치의 주소로 골라 줘요 (위치 권한이 필요해요)
 * - "서울 마포구로 설정": 프로필 수정 화면으로 돌아가요. 저장은 프로필 수정 화면의 "저장"에서 해요
 */
import * as Location from 'expo-location';
import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { CheckIcon, LocateIcon, SearchIcon } from '@/components/common/icons';
import { ScreenHeader } from '@/components/common/screen-header';
import { Toast } from '@/components/common/toast';
import { matchRegion, REGIONS } from '@/constants/regions';
import { Palette } from '@/constants/theme';
import { setPickedRegion } from '@/lib/me';

const SIDO_BG = '#ECEEF1'; // 왼쪽 시 · 도 칸 바탕 (Figma)

/** 아래 구 · 시 · 군이 없는 시 · 도인지 (세종) */
const noGu = (sido: string) => REGIONS.find((r) => r.sido === sido)?.list.length === 0;

/**
 * 위치 → 주소 글자들 (구를 찾을 재료)
 * 1. 새 주소 기능(expo-location/next)의 "한 줄 주소": "서울특별시 강동구 올림픽로98가길 68-5"처럼 구까지 들어 있어요
 * 2. 안 되면 예전 주소 기능. 아이폰은 여기서 구 칸(subregion)을 비워 줘서 시 · 도까지만 알 때가 많아요.
 *    잠깐 실패할 때가 있어서 1초 뒤 한 번 더 해요
 */
async function addressOf(coords: { latitude: number; longitude: number }) {
  try {
    // 새 기능이 없는 앱(예: 웹)에서는 불러오다 실패해요 → 2번으로
    const { Location: Next } = await import('expo-location/next');
    const [a] = await Next.reverseGeocode(coords);
    if (a?.formattedAddress) return [a.formattedAddress, a.city, a.name];
  } catch {}
  const places = await Location.reverseGeocodeAsync(coords).catch(async () => {
    await new Promise((r) => setTimeout(r, 1000));
    return Location.reverseGeocodeAsync(coords);
  });
  const g = places[0];
  return g ? [g.region, g.subregion, g.city, g.district, g.name, g.street] : [];
}

/** 받침이 있으면 "으로", 없거나 ㄹ 받침이면 "로" (서울 마포구로 · 강원 양구군으로 · 세종으로) */
function withRo(word: string) {
  const code = word.charCodeAt(word.length - 1) - 0xac00;
  const final = code >= 0 && code < 11172 ? code % 28 : 0;
  return `${word}${final === 0 || final === 8 ? '로' : '으로'}`;
}

export default function ProfileRegionScreen() {
  const insets = useSafeAreaInsets();
  const params = useLocalSearchParams<{ region?: string }>();
  const [initSido, initGu] = (params.region ?? '').split(' ');
  const init = REGIONS.find((r) => r.sido === initSido); // 지금 지역이 목록에 있으면 그걸 고른 채로 시작해요
  const [sido, setSido] = useState(init?.sido ?? REGIONS[0].sido);
  const [gu, setGu] = useState<string | null>(init?.list.includes(initGu) ? initGu : null);
  const [query, setQuery] = useState('');
  const [notice, setNotice] = useState('');
  const [locating, setLocating] = useState(false);

  const list = REGIONS.find((r) => r.sido === sido)?.list ?? [];
  const ready = gu !== null || list.length === 0; // 세종은 아래가 없어서 시 · 도만 골라도 돼요
  const label = gu ? `${sido} ${gu}` : sido;
  const q = query.trim();
  const results = q === '' ? [] : REGIONS.flatMap((r) => r.list.filter((g) => g.includes(q)).map((g) => ({ sido: r.sido, gu: g })));

  const pick = (nextSido: string, nextGu: string | null) => {
    setSido(nextSido);
    setGu(nextGu);
    setQuery('');
  };

  const findHere = async () => {
    if (locating) return;
    setLocating(true);
    // 어느 단계에서 실패했는지 (안내 문구와 터미널 기록을 나눠요): 위치(GPS) → 주소(위치 → 주소 바꾸기)
    let step: '위치' | '주소' = '위치';
    try {
      const { granted } = await Location.requestForegroundPermissionsAsync();
      if (!granted) return setNotice('위치 권한을 허용하면 찾을 수 있어요');
      const pos = await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.Balanced });
      step = '주소';
      const coords = { latitude: pos.coords.latitude, longitude: pos.coords.longitude };
      const fields = await addressOf(coords);
      const found = matchRegion(fields);
      if (found && (found.gu || noGu(found.sido))) pick(found.sido, found.gu);
      else if (found) {
        // 시 · 도까지만 알았으면 그 시 · 도를 골라 두고 구는 사람이 골라요
        console.warn('현재 위치로 찾기: 구를 못 찾았어요', fields); // npx expo start 터미널에 받은 주소가 보여요
        pick(found.sido, null);
        setNotice(`${found.sido}까지 찾았어요. 구를 골라 주세요`);
      } else {
        console.warn('현재 위치로 찾기: 목록에 맞는 지역이 없어요', fields);
        setNotice('지금 위치의 지역을 찾지 못했어요. 목록에서 골라 주세요');
      }
    } catch (e) {
      console.warn(`현재 위치로 찾기 실패 (${step})`, e); // npx expo start 터미널에 실제 오류가 보여요
      setNotice(
        step === '위치'
          ? '지금 위치를 찾지 못했어요. 위치(GPS)가 켜져 있는지 확인해 주세요'
          : '지금 위치의 주소를 찾지 못했어요. 목록에서 골라 주세요',
      );
    } finally {
      setLocating(false);
    }
  };

  const done = () => {
    if (!ready) return;
    setPickedRegion(label);
    router.back();
  };

  return (
    <View style={styles.screen}>
      <ScreenHeader title="활동 지역" />
      <View style={styles.content}>
        <View style={styles.search}>
          <SearchIcon color={Palette.hint} size={20} />
          <TextInput
            style={styles.searchInput}
            value={query}
            onChangeText={setQuery}
            placeholder="구 · 시 · 군 이름으로 검색 (예: 마포구)"
            placeholderTextColor={Palette.hint}
            returnKeyType="search"
          />
        </View>
        <Pressable style={styles.locate} onPress={findHere} accessibilityRole="button" accessibilityState={{ busy: locating }}>
          <LocateIcon color={Palette.ink} size={18} />
          <Text style={styles.locateLabel}>{locating ? '찾는 중…' : '현재 위치로 찾기'}</Text>
        </Pressable>

        <View style={styles.box}>
          {q !== '' ? (
            // 검색 결과
            <ScrollView style={styles.flex} keyboardShouldPersistTaps="handled">
              {results.length === 0 && <Text style={styles.empty}>찾는 지역이 없어요</Text>}
              {results.map((r) => (
                <Pressable key={`${r.sido} ${r.gu}`} style={styles.guRow} onPress={() => pick(r.sido, r.gu)} accessibilityRole="button">
                  <Text style={styles.guText}>
                    {r.sido} {r.gu}
                  </Text>
                </Pressable>
              ))}
            </ScrollView>
          ) : (
            <>
              <ScrollView style={styles.sidoColumn} keyboardShouldPersistTaps="handled">
                {REGIONS.map((r) => {
                  const on = r.sido === sido;
                  return (
                    <Pressable
                      key={r.sido}
                      style={[styles.sidoRow, on && styles.sidoRowOn]}
                      onPress={() => on || pick(r.sido, null)}
                      accessibilityRole="button"
                      accessibilityState={{ selected: on }}>
                      <Text style={[styles.sidoText, on && styles.sidoTextOn]}>{r.sido}</Text>
                    </Pressable>
                  );
                })}
              </ScrollView>
              <ScrollView style={styles.flex} keyboardShouldPersistTaps="handled">
                {list.length === 0 && <Text style={styles.empty}>{sido}은 아래 지역이 없어요</Text>}
                {list.map((g) => {
                  const on = g === gu;
                  return (
                    <Pressable
                      key={g}
                      style={styles.guRow}
                      onPress={() => setGu(g)}
                      accessibilityRole="button"
                      accessibilityState={{ selected: on }}>
                      <Text style={[styles.guText, on && styles.guTextOn]}>{g}</Text>
                      {on && <CheckIcon color={Palette.ink} size={18} />}
                    </Pressable>
                  );
                })}
              </ScrollView>
            </>
          )}
        </View>
      </View>

      <View style={[styles.bottom, { paddingBottom: insets.bottom + 32 }]}>
        <Pressable
          style={[styles.button, !ready && styles.buttonOff]}
          onPress={done}
          disabled={!ready}
          accessibilityRole="button"
          accessibilityState={{ disabled: !ready }}>
          <Text style={[styles.buttonLabel, !ready && styles.buttonLabelOff]}>{ready ? `${withRo(label)} 설정` : '지역을 골라 주세요'}</Text>
        </Pressable>
      </View>
      <Toast message={notice} onHide={() => setNotice('')} bottom={100} />
    </View>
  );
}

// Figma 크기 · 색 그대로
const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: Palette.background,
  },
  flex: {
    flex: 1,
  },
  content: {
    flex: 1,
    gap: 12,
    paddingTop: 8,
    paddingHorizontal: 20,
  },
  search: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingHorizontal: 16,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: Palette.border,
    backgroundColor: Palette.surface,
  },
  searchInput: {
    flex: 1,
    paddingVertical: 14,
    fontSize: 15,
    color: Palette.ink,
  },
  locate: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    paddingVertical: 13,
    borderRadius: 14,
    borderWidth: 1.5,
    borderColor: Palette.ink,
  },
  locateLabel: {
    fontSize: 15,
    fontWeight: '700',
    color: Palette.ink,
  },
  box: {
    flex: 1,
    flexDirection: 'row',
    overflow: 'hidden',
    borderRadius: 16,
    borderWidth: 1,
    borderColor: Palette.border,
    backgroundColor: Palette.surface,
  },
  sidoColumn: {
    flexGrow: 0,
    width: 112,
    backgroundColor: SIDO_BG,
  },
  sidoRow: {
    paddingLeft: 18,
    paddingVertical: 13,
  },
  sidoRowOn: {
    backgroundColor: Palette.surface,
  },
  sidoText: {
    fontSize: 15,
    fontWeight: '500',
    color: Palette.muted,
  },
  sidoTextOn: {
    fontWeight: '700',
    color: Palette.ink,
  },
  guRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingLeft: 18,
    paddingRight: 16,
    paddingVertical: 13,
  },
  guText: {
    fontSize: 15,
    color: Palette.ink,
  },
  guTextOn: {
    fontWeight: '700',
  },
  empty: {
    padding: 18,
    fontSize: 14,
    color: Palette.hint,
  },
  bottom: {
    paddingTop: 8,
    paddingHorizontal: 20,
  },
  button: {
    alignItems: 'center',
    justifyContent: 'center',
    height: 56,
    borderRadius: 14,
    backgroundColor: Palette.ink,
  },
  buttonOff: {
    backgroundColor: Palette.border,
  },
  buttonLabel: {
    fontSize: 17,
    fontWeight: '700',
    color: Palette.background,
  },
  buttonLabelOff: {
    color: Palette.hint,
  },
});
