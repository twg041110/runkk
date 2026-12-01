import React, { useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TextInput,
  TouchableOpacity,
  ScrollView,
  Alert,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Feather } from '@expo/vector-icons';
import { useRouter } from 'expo-router';

const Palette = {
  background: '#F4F5F7',
  ink: '#212124',
  muted: '#767676',
  subText: '#8E9299',
  surface: '#FFFFFF',
  border: '#E5E5E5',
  divider: '#F0F0F2',
};

const PROVINCE_DATA: Record<string, string[]> = {
  서울: ['강서구', '관악구', '광진구', '구로구', '노원구', '동작구', '마포구', '서대문구', '성동구', '송파구', '영등포구'],
  경기: ['수원시', '성남시', '용인시', '고양시', '부천시', '안양시', '하남시', '김포시'],
  인천: ['연수구', '남동구', '부평구', '서구', '중구'],
  부산: ['해운대구', '수영구', '부산진구', '동래구'],
  대구: ['수성구', '중구', '달서구'],
  광주: ['서구', '북구', '광산구'],
  대전: ['유성구', '서구', '중구'],
  울산: ['남구', '중구', '울주군'],
  세종: ['세종시 전체'],
  강원: ['춘천시', '원주시', '강릉시', '속초시'],
  충북: ['청주시', '충주시', '제천시'],
  충남: ['천안시', '아산시', '서산시'],
};

const DONG_DATABASE = [
  { dong: '망원동', parent: '서울 마포구' },
  { dong: '망원1동', parent: '서울 마포구' },
  { dong: '망원2동', parent: '서울 마포구' },
  { dong: '연남동', parent: '서울 마포구' },
  { dong: '합정동', parent: '서울 마포구' },
  { dong: '서교동', parent: '서울 마포구' },
  { dong: '여의도동', parent: '서울 영등포구' },
  { dong: '성수동1가', parent: '서울 성동구' },
  { dong: '잠실동', parent: '서울 송파구' },
  { dong: '신갈동', parent: '경기 용인시' },
];

export default function RegionSelectScreen() {
  const insets = useSafeAreaInsets();
  const router = useRouter();

  const [searchQuery, setSearchQuery] = useState('');
  const [selectedProvince, setSelectedProvince] = useState('서울');
  const [selectedDistrict, setSelectedDistrict] = useState('마포구');
  const [selectedDongIndex, setSelectedDongIndex] = useState(0);

  const provinces = Object.keys(PROVINCE_DATA);
  const districts = PROVINCE_DATA[selectedProvince] || [];

  const trimmedQuery = searchQuery.trim();
  const searchResults = trimmedQuery
    ? DONG_DATABASE.filter(
        (item) => item.dong.includes(trimmedQuery) || item.parent.includes(trimmedQuery)
      )
    : [];

  const handleFindCurrentLocation = () => {
    setSearchQuery('');
    setSelectedProvince('서울');
    setSelectedDistrict('마포구');
    Alert.alert('현재 위치 확인', '현재 위치인 서울 마포구로 설정되었습니다.');
  };

  const handleConfirmRegion = () => {
    let finalRegion = `${selectedProvince} ${selectedDistrict}`;
    if (trimmedQuery && searchResults.length > 0) {
      const picked = searchResults[selectedDongIndex] || searchResults[0];
      finalRegion = picked.parent;
    }
    router.replace({
      pathname: '/profile-edit' as any,
      params: { selectedRegion: finalRegion },
    });
  };

  const renderHighlightedDong = (fullText: string, keyword: string) => {
    const idx = fullText.indexOf(keyword);
    if (idx === -1) return <Text style={styles.dongNormal}>{fullText}</Text>;

    const before = fullText.slice(0, idx);
    const match = fullText.slice(idx, idx + keyword.length);
    const after = fullText.slice(idx + keyword.length);

    return (
      <Text style={styles.dongNormal}>
        {before}
        <Text style={styles.dongBold}>{match}</Text>
        {after}
      </Text>
    );
  };

  const buttonLabel =
    trimmedQuery && searchResults.length > 0
      ? `${(searchResults[selectedDongIndex] || searchResults[0]).parent}로 설정`
      : `${selectedProvince} ${selectedDistrict}로 설정`;

  return (
    <View style={[styles.screen, { paddingTop: insets.top }]}>
      <View style={styles.header}>
        <TouchableOpacity style={styles.backBtn} onPress={() => router.back()}>
          <Feather name="chevron-left" size={28} color={Palette.ink} />
        </TouchableOpacity>
        <Text style={styles.headerTitle}>활동 지역</Text>
        <View style={styles.backBtn} />
      </View>

      <View style={styles.body}>
        <View style={styles.searchBar}>
          <Feather name="search" size={18} color={Palette.subText} />
          <TextInput
            style={styles.searchInput}
            value={searchQuery}
            onChangeText={(text) => {
              setSearchQuery(text);
              setSelectedDongIndex(0);
            }}
            placeholder="동네 이름으로 검색 (예: 망원동)"
            placeholderTextColor={Palette.subText}
          />
          {searchQuery.length > 0 && (
            <TouchableOpacity onPress={() => setSearchQuery('')} hitSlop={8}>
              <View style={styles.clearCircle}>
                <Feather name="x" size={12} color={Palette.surface} />
              </View>
            </TouchableOpacity>
          )}
        </View>

        <TouchableOpacity
          style={styles.gpsBtn}
          activeOpacity={0.8}
          onPress={handleFindCurrentLocation}
        >
          <Feather name="crosshair" size={18} color={Palette.ink} />
          <Text style={styles.gpsBtnText}>현재 위치로 찾기</Text>
        </TouchableOpacity>

        {trimmedQuery.length > 0 ? (
          <View style={styles.searchResultWrapper}>
            <Text style={styles.resultCountText}>검색 결과 {searchResults.length}개</Text>

            {searchResults.length > 0 ? (
              <View style={styles.resultCard}>
                {searchResults.map((item, idx) => {
                  const isSelected = idx === selectedDongIndex;
                  const isLast = idx === searchResults.length - 1;
                  return (
                    <TouchableOpacity
                      key={`${item.dong}-${idx}`}
                      style={[styles.resultRow, !isLast && styles.resultRowBorder]}
                      activeOpacity={0.7}
                      onPress={() => setSelectedDongIndex(idx)}
                    >
                      <View>
                        {renderHighlightedDong(item.dong, trimmedQuery)}
                        <Text style={styles.parentRegionText}>{item.parent}</Text>
                      </View>
                      {isSelected && <Feather name="check" size={20} color={Palette.ink} />}
                    </TouchableOpacity>
                  );
                })}
              </View>
            ) : (
              <View style={styles.emptySearch}>
                <Text style={styles.emptySearchText}>일치하는 동네가 없어요</Text>
              </View>
            )}
          </View>
        ) : (
          <View style={styles.splitCard}>
            <ScrollView style={styles.leftCol} showsVerticalScrollIndicator={false}>
              {provinces.map((prov) => {
                const isActive = prov === selectedProvince;
                return (
                  <TouchableOpacity
                    key={prov}
                    style={[styles.provItem, isActive && styles.provItemActive]}
                    onPress={() => {
                      setSelectedProvince(prov);
                      setSelectedDistrict(PROVINCE_DATA[prov][0]);
                    }}
                  >
                    <Text style={[styles.provText, isActive && styles.provTextActive]}>{prov}</Text>
                  </TouchableOpacity>
                );
              })}
            </ScrollView>

            <ScrollView style={styles.rightCol} showsVerticalScrollIndicator={false}>
              {districts.map((dist) => {
                const isSelected = dist === selectedDistrict;
                return (
                  <TouchableOpacity
                    key={dist}
                    style={styles.distItem}
                    onPress={() => setSelectedDistrict(dist)}
                  >
                    <Text style={[styles.distText, isSelected && styles.distTextActive]}>
                      {dist}
                    </Text>
                    {isSelected && <Feather name="check" size={18} color={Palette.ink} />}
                  </TouchableOpacity>
                );
              })}
            </ScrollView>
          </View>
        )}
      </View>

      <View style={[styles.footer, { paddingBottom: Math.max(insets.bottom, 20) }]}>
        <TouchableOpacity style={styles.confirmBtn} activeOpacity={0.85} onPress={handleConfirmRegion}>
          <Text style={styles.confirmBtnText}>{buttonLabel}</Text>
        </TouchableOpacity>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: Palette.background },
  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 16, height: 52 },
  backBtn: { width: 44, height: 40, justifyContent: 'center' },
  headerTitle: { fontSize: 18, fontWeight: 'bold', color: Palette.ink },
  body: { flex: 1, paddingHorizontal: 20, paddingTop: 10 },
  searchBar: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: Palette.surface,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: Palette.border,
    paddingHorizontal: 14,
    height: 48,
    gap: 10,
    marginBottom: 12,
  },
  searchInput: { flex: 1, fontSize: 15, fontWeight: '600', color: Palette.ink },
  clearCircle: { width: 18, height: 18, borderRadius: 9, backgroundColor: '#C5C8CE', alignItems: 'center', justifyContent: 'center' },
  gpsBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    backgroundColor: Palette.surface,
    borderRadius: 14,
    borderWidth: 1.5,
    borderColor: Palette.ink,
    height: 48,
    marginBottom: 16,
  },
  gpsBtnText: { fontSize: 15, fontWeight: '700', color: Palette.ink },
  splitCard: {
    flex: 1,
    flexDirection: 'row',
    backgroundColor: Palette.surface,
    borderRadius: 20,
    borderWidth: 1,
    borderColor: Palette.border,
    overflow: 'hidden',
    marginBottom: 12,
  },
  leftCol: { width: '34%', backgroundColor: '#F3F4F6' },
  provItem: { paddingVertical: 15, alignItems: 'center', justifyContent: 'center' },
  provItemActive: { backgroundColor: Palette.surface },
  provText: { fontSize: 15, fontWeight: '500', color: Palette.muted },
  provTextActive: { fontWeight: '800', color: Palette.ink },
  rightCol: { flex: 1, backgroundColor: Palette.surface, paddingHorizontal: 20 },
  distItem: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingVertical: 15 },
  distText: { fontSize: 15, fontWeight: '500', color: Palette.ink },
  distTextActive: { fontWeight: '800', color: Palette.ink },
  searchResultWrapper: { flex: 1 },
  resultCountText: { fontSize: 13, fontWeight: '600', color: Palette.subText, marginBottom: 10, marginLeft: 2 },
  resultCard: {
    backgroundColor: Palette.surface,
    borderRadius: 18,
    borderWidth: 1,
    borderColor: Palette.border,
    overflow: 'hidden',
  },
  resultRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 16,
    paddingHorizontal: 18,
  },
  resultRowBorder: { borderBottomWidth: 1, borderBottomColor: Palette.divider },
  dongNormal: { fontSize: 16, fontWeight: '500', color: Palette.ink, marginBottom: 3 },
  dongBold: { fontWeight: '900', color: Palette.ink },
  parentRegionText: { fontSize: 12, color: Palette.subText },
  emptySearch: { paddingVertical: 50, alignItems: 'center' },
  emptySearchText: { fontSize: 14, color: Palette.subText },
  footer: { paddingHorizontal: 20, paddingTop: 10 },
  confirmBtn: { backgroundColor: Palette.ink, borderRadius: 16, height: 56, alignItems: 'center', justifyContent: 'center' },
  confirmBtnText: { fontSize: 16, fontWeight: '700', color: Palette.surface },
});