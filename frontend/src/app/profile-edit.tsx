import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TextInput,
  TouchableOpacity,
  ScrollView,
  Modal,
  Pressable,
  Alert,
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

export default function ProfileEditScreen() {
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const params = useLocalSearchParams<{
    selectedRegion?: string;
    currentNickname?: string;
    currentBio?: string;
  }>();

  const [nickname, setNickname] = useState(params.currentNickname || '진환');
  const [bio, setBio] = useState(params.currentBio || '주 3회 달리는 러너');
  const [region, setRegion] = useState('서울 마포구');
  const [height, setHeight] = useState('170');
  const [weight, setWeight] = useState('60');
  const [isPhotoModalVisible, setIsPhotoModalVisible] = useState(false);

  useEffect(() => {
    if (params.selectedRegion) {
      setRegion(params.selectedRegion);
    }
  }, [params.selectedRegion]);

  const handlePhotoOption = (label: string) => {
    setIsPhotoModalVisible(false);
    Alert.alert('프로필 사진', `${label} 기능을 실행합니다.`);
  };

  // 저장 누르면 스택 꼬임 없이 정확히 내 정보(/profile) 화면으로 복귀
  const handleSave = () => {
    const finalNickname = nickname.trim() || '진환';
    const finalBio = bio.trim() || '주 3회 달리는 러너';

    if (router.canDismiss()) {
      router.dismissAll();
    }
    router.replace({
      pathname: '/profile' as any,
      params: {
        saved: 'true',
        updatedNickname: finalNickname,
        updatedBio: finalBio,
      },
    });
  };

  return (
    <View style={[styles.screen, { paddingTop: insets.top }]}>
      {/* 상단 네비게이션 */}
      <View style={styles.header}>
        <TouchableOpacity style={styles.sideBtn} onPress={() => router.back()}>
          <Feather name="chevron-left" size={28} color={Palette.ink} />
        </TouchableOpacity>
        <Text style={styles.headerTitle}>프로필 수정</Text>
        <TouchableOpacity style={styles.saveBtn} onPress={handleSave}>
          <Text style={styles.saveBtnText}>저장</Text>
        </TouchableOpacity>
      </View>

      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.content}>
        {/* 프로필 사진 및 변경 버튼 */}
        <View style={styles.avatarSection}>
          <TouchableOpacity
            style={styles.avatarWrapper}
            activeOpacity={0.85}
            onPress={() => setIsPhotoModalVisible(true)}
          >
            <View style={styles.avatarCircle}>
              <Text style={styles.avatarInitial}>{nickname.trim().charAt(0) || '진'}</Text>
            </View>
            <View style={styles.cameraBadge}>
              <Feather name="camera" size={15} color={Palette.ink} />
            </View>
          </TouchableOpacity>

          <TouchableOpacity onPress={() => setIsPhotoModalVisible(true)}>
            <Text style={styles.changePhotoText}>사진 변경</Text>
          </TouchableOpacity>
        </View>

        {/* 닉네임 */}
        <View style={styles.fieldBlock}>
          <Text style={styles.fieldLabel}>닉네임</Text>
          <View style={styles.inputBox}>
            <TextInput
              style={styles.textInput}
              value={nickname}
              onChangeText={setNickname}
              maxLength={10}
              placeholder="닉네임을 입력하세요"
              placeholderTextColor={Palette.subText}
            />
            <Text style={styles.charCount}>{nickname.length}/10</Text>
          </View>
        </View>

        {/* 한 줄 소개 */}
        <View style={styles.fieldBlock}>
          <Text style={styles.fieldLabel}>한 줄 소개</Text>
          <View style={styles.inputBox}>
            <TextInput
              style={styles.textInput}
              value={bio}
              onChangeText={setBio}
              maxLength={30}
              placeholder="한 줄 소개를 입력하세요"
              placeholderTextColor={Palette.subText}
            />
            <Text style={styles.charCount}>{bio.length}/30</Text>
          </View>
        </View>

        {/* 활동 지역 */}
        <View style={styles.fieldBlock}>
          <Text style={styles.fieldLabel}>활동 지역</Text>
          <TouchableOpacity
            style={styles.selectBox}
            activeOpacity={0.75}
            onPress={() =>
              router.push({
                pathname: '/region-select' as any,
                params: { currentRegion: region },
              })
            }
          >
            <Text style={styles.selectValue}>{region}</Text>
            <Feather name="chevron-right" size={20} color="#A0A5B1" />
          </TouchableOpacity>
        </View>

        {/* 키 & 몸무게 */}
        <View style={styles.bodyRow}>
          <View style={styles.bodyCol}>
            <Text style={styles.fieldLabel}>키</Text>
            <View style={styles.inputBox}>
              <TextInput
                style={styles.textInput}
                value={height}
                onChangeText={setHeight}
                keyboardType="numeric"
                maxLength={3}
              />
              <Text style={styles.unitText}>cm</Text>
            </View>
          </View>

          <View style={styles.bodyCol}>
            <Text style={styles.fieldLabel}>몸무게</Text>
            <View style={styles.inputBox}>
              <TextInput
                style={styles.textInput}
                value={weight}
                onChangeText={setWeight}
                keyboardType="numeric"
                maxLength={3}
              />
              <Text style={styles.unitText}>kg</Text>
            </View>
          </View>
        </View>

        <Text style={styles.helperNote}>
          키와 몸무게는 칼로리 계산에만 쓰이고 다른 사람에게 보이지 않아요.
        </Text>
      </ScrollView>

      {/* 사진 변경 바텀시트 모달 */}
      <Modal
        visible={isPhotoModalVisible}
        transparent
        animationType="slide"
        onRequestClose={() => setIsPhotoModalVisible(false)}
      >
        <Pressable style={styles.modalBackdrop} onPress={() => setIsPhotoModalVisible(false)}>
          <Pressable
            style={[styles.sheetContainer, { paddingBottom: Math.max(insets.bottom, 28) }]}
            onPress={(e) => e.stopPropagation()}
          >
            <View style={styles.sheetHandle} />
            <Text style={styles.sheetTitle}>프로필 사진</Text>

            <TouchableOpacity
              style={styles.photoOptionRow}
              activeOpacity={0.7}
              onPress={() => handlePhotoOption('앨범에서 선택')}
            >
              <View style={styles.optionIconBox}>
                <Feather name="image" size={20} color={Palette.ink} />
              </View>
              <Text style={styles.optionLabel}>앨범에서 선택</Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={styles.photoOptionRow}
              activeOpacity={0.7}
              onPress={() => handlePhotoOption('사진 찍기')}
            >
              <View style={styles.optionIconBox}>
                <Feather name="camera" size={20} color={Palette.ink} />
              </View>
              <Text style={styles.optionLabel}>사진 찍기</Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={styles.photoOptionRow}
              activeOpacity={0.7}
              onPress={() => handlePhotoOption('기본 이미지로 변경')}
            >
              <View style={styles.optionIconBox}>
                <Feather name="user" size={20} color={Palette.ink} />
              </View>
              <Text style={styles.optionLabel}>기본 이미지로 변경</Text>
            </TouchableOpacity>
          </Pressable>
        </Pressable>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: Palette.background },
  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 16, height: 52 },
  sideBtn: { width: 52, height: 40, justifyContent: 'center' },
  headerTitle: { fontSize: 18, fontWeight: 'bold', color: Palette.ink },
  saveBtn: { width: 52, height: 40, justifyContent: 'center', alignItems: 'flex-end' },
  saveBtnText: { fontSize: 16, fontWeight: '700', color: Palette.ink },
  content: { paddingHorizontal: 20, paddingTop: 18 },
  avatarSection: { alignItems: 'center', marginBottom: 28, gap: 12 },
  avatarWrapper: { position: 'relative' },
  avatarCircle: { width: 96, height: 96, borderRadius: 48, backgroundColor: Palette.ink, alignItems: 'center', justifyContent: 'center' },
  avatarInitial: { fontSize: 38, fontWeight: '900', color: Palette.accent },
  cameraBadge: {
    position: 'absolute',
    right: 0,
    bottom: 0,
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: Palette.surface,
    borderWidth: 1,
    borderColor: Palette.border,
    alignItems: 'center',
    justifyContent: 'center',
  },
  changePhotoText: { fontSize: 14, fontWeight: '600', color: Palette.muted },
  fieldBlock: { marginBottom: 20 },
  fieldLabel: { fontSize: 13, fontWeight: '600', color: Palette.muted, marginBottom: 8, marginLeft: 2 },
  inputBox: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: Palette.surface,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: Palette.border,
    paddingHorizontal: 16,
    height: 54,
  },
  textInput: { flex: 1, fontSize: 16, fontWeight: '700', color: Palette.ink },
  charCount: { fontSize: 13, color: Palette.subText, marginLeft: 8 },
  selectBox: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: Palette.surface,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: Palette.border,
    paddingHorizontal: 16,
    height: 54,
  },
  selectValue: { fontSize: 16, fontWeight: '700', color: Palette.ink },
  bodyRow: { flexDirection: 'row', gap: 12, marginBottom: 12 },
  bodyCol: { flex: 1 },
  unitText: { fontSize: 15, fontWeight: '600', color: Palette.subText },
  helperNote: { fontSize: 12, color: Palette.subText, marginLeft: 2 },
  modalBackdrop: { flex: 1, backgroundColor: 'rgba(0,0,0,0.45)', justifyContent: 'flex-end' },
  sheetContainer: { backgroundColor: Palette.surface, borderTopLeftRadius: 28, borderTopRightRadius: 28, paddingHorizontal: 24, paddingTop: 12 },
  sheetHandle: { width: 44, height: 4, borderRadius: 2, backgroundColor: '#D1D5DB', alignSelf: 'center', marginBottom: 20 },
  sheetTitle: { fontSize: 20, fontWeight: '900', color: Palette.ink, marginBottom: 20 },
  photoOptionRow: { flexDirection: 'row', alignItems: 'center', gap: 16, paddingVertical: 12 },
  optionIconBox: { width: 44, height: 44, borderRadius: 14, backgroundColor: '#F3F4F6', alignItems: 'center', justifyContent: 'center' },
  optionLabel: { fontSize: 16, fontWeight: '700', color: Palette.ink },
});