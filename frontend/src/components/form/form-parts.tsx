/**
 * 친구 · 크루 · 코스 추천 화면에서 함께 쓰는 입력 부품
 *
 * - FormSheet: 아래에서 올라오는 입력 시트. 키보드가 올라와도 입력칸이 가려지지 않게 위로 밀어 줘요
 * - Field: 이름표 + 글자 입력칸 + 오류 문구
 * - Choice: 여러 개 중 하나 고르기 (예: 초급 / 중급 / 상급)
 * - WhenPicker: 날짜 · 오전/오후 · 시 · 분을 휠로 고르기
 * - PrimaryButton, TabHeader, SectionHeader, EmptyState: 화면 공통 모양
 */
import type { ReactNode } from 'react';
import {
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  useWindowDimensions,
  View,
  type KeyboardTypeOptions,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { BottomSheet } from '@/components/common/bottom-sheet';
import { WheelPicker } from '@/components/common/wheel-picker';
import { Palette } from '@/constants/theme';
import { startOfDay, WEEK_DAYS } from '@/utils/when';

// ───────────────────────── 탭 화면 맨 위 ─────────────────────────

/** 탭 화면 맨 위 제목 줄. 오른쪽에 버튼 하나를 둘 수 있어요 (예: "친구 추가") */
export function TabHeader({ title, actionLabel, onAction }: { title: string; actionLabel?: string; onAction?: () => void }) {
  const insets = useSafeAreaInsets();
  return (
    <View style={[styles.tabHeader, { paddingTop: insets.top + 16 }]}>
      <Text style={styles.tabTitle} accessibilityRole="header">
        {title}
      </Text>
      {actionLabel && onAction ? (
        <Pressable style={styles.headerAction} onPress={onAction} accessibilityRole="button">
          <Text style={styles.headerActionText}>{actionLabel}</Text>
        </Pressable>
      ) : null}
    </View>
  );
}

/** 목록 위 작은 제목 줄 (예: "친구 3명"). 오른쪽에 글자 버튼을 둘 수 있어요 */
export function SectionHeader({ title, actionLabel, onAction }: { title: string; actionLabel?: string; onAction?: () => void }) {
  return (
    <View style={styles.sectionHeader}>
      <Text style={styles.sectionTitle}>{title}</Text>
      {actionLabel && onAction ? (
        <Pressable onPress={onAction} hitSlop={10} accessibilityRole="button">
          <Text style={styles.sectionAction}>{actionLabel}</Text>
        </Pressable>
      ) : null}
    </View>
  );
}

/** 아직 아무것도 없을 때 보여 주는 안내. 무엇을 하면 채워지는지 알려 주고 버튼으로 바로 시작하게 해요 */
export function EmptyState({
  title,
  text,
  actionLabel,
  onAction,
}: {
  title: string;
  text: string;
  actionLabel?: string;
  onAction?: () => void;
}) {
  return (
    <View style={styles.empty}>
      <Text style={styles.emptyTitle}>{title}</Text>
      <Text style={styles.emptyText}>{text}</Text>
      {actionLabel && onAction ? (
        <PrimaryButton label={actionLabel} onPress={onAction} style={styles.emptyButton} />
      ) : null}
    </View>
  );
}

// ───────────────────────── 버튼 ─────────────────────────

export function PrimaryButton({
  label,
  onPress,
  disabled,
  style,
}: {
  label: string;
  onPress: () => void;
  disabled?: boolean;
  style?: object;
}) {
  return (
    <Pressable
      style={[styles.primary, disabled && styles.primaryDisabled, style]}
      onPress={onPress}
      disabled={disabled}
      accessibilityRole="button"
      accessibilityState={{ disabled }}>
      <Text style={[styles.primaryText, disabled && styles.primaryTextDisabled]}>{label}</Text>
    </Pressable>
  );
}

/** 테두리만 있는 작은 버튼 (예: 목록 줄 오른쪽 "같이 달리기") */
export function SmallButton({ label, onPress, tone = 'plain' }: { label: string; onPress: () => void; tone?: 'plain' | 'danger' }) {
  return (
    <Pressable style={styles.small} onPress={onPress} hitSlop={6} accessibilityRole="button">
      <Text style={[styles.smallText, tone === 'danger' && { color: Palette.alert }]}>{label}</Text>
    </Pressable>
  );
}

// ───────────────────────── 입력 시트 ─────────────────────────

export function FormSheet({
  visible,
  onClose,
  title,
  subtitle,
  children,
  footer,
}: {
  visible: boolean;
  onClose: () => void;
  title: string;
  subtitle?: string;
  children: ReactNode;
  footer?: ReactNode; // 맨 아래 고정 버튼 (스크롤해도 항상 보여요)
}) {
  const { height } = useWindowDimensions();
  return (
    <BottomSheet visible={visible} onClose={onClose}>
      {/* iOS는 키보드가 올라오면 시트를 그만큼 위로 밀어 줘요 (안드로이드는 화면이 알아서 줄어들어요) */}
      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <Text style={styles.sheetTitle}>{title}</Text>
        {subtitle ? <Text style={styles.sheetSubtitle}>{subtitle}</Text> : null}
        <ScrollView
          style={[styles.sheetScroll, { maxHeight: height * 0.62 }]}
          contentContainerStyle={styles.sheetBody}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}>
          {children}
        </ScrollView>
        {footer ? <View style={styles.sheetFooter}>{footer}</View> : null}
      </KeyboardAvoidingView>
    </BottomSheet>
  );
}

// ───────────────────────── 입력칸 ─────────────────────────

type FieldProps = {
  label: string;
  value: string;
  onChangeText: (text: string) => void;
  placeholder?: string;
  error?: string; // 있으면 빨간 글자로 칸 아래에 보여요
  hint?: string; // 오류가 없을 때 칸 아래에 보이는 회색 설명
  optional?: boolean; // 이름표 옆에 "(선택)"을 붙여요
  multiline?: boolean;
  maxLength?: number;
  keyboardType?: KeyboardTypeOptions;
  autoCapitalize?: 'none' | 'characters' | 'sentences' | 'words';
};

export function Field({ label, error, hint, optional, multiline, maxLength, value, ...input }: FieldProps) {
  return (
    <View style={styles.field}>
      <View style={styles.labelRow}>
        <Text style={styles.label}>
          {label}
          {optional ? <Text style={styles.optional}> (선택)</Text> : null}
        </Text>
        {/* 글자 수 제한이 있으면 오른쪽에 지금 몇 자인지 보여 줘요 */}
        {maxLength ? (
          <Text style={styles.counter}>
            {value.length}/{maxLength}
          </Text>
        ) : null}
      </View>
      <TextInput
        {...input}
        value={value}
        maxLength={maxLength}
        multiline={multiline}
        placeholderTextColor={Palette.hint}
        accessibilityLabel={label}
        style={[styles.input, multiline && styles.inputMultiline, !!error && styles.inputError]}
      />
      {error ? (
        <Text style={styles.error}>{error}</Text>
      ) : hint ? (
        <Text style={styles.hint}>{hint}</Text>
      ) : null}
    </View>
  );
}

/** 여러 개 중 하나 고르기. 고른 칸은 검정으로 채워져요 */
export function Choice<T extends string | number>({
  label,
  options,
  value,
  onChange,
}: {
  label?: string;
  options: { value: T; label: string }[];
  value: T;
  onChange: (value: T) => void;
}) {
  return (
    <View style={styles.field}>
      {label ? <Text style={styles.label}>{label}</Text> : null}
      <View style={styles.choiceRow} accessibilityRole="radiogroup">
        {options.map((option) => {
          const selected = option.value === value;
          return (
            <Pressable
              key={String(option.value)}
              style={[styles.choice, selected && styles.choiceSelected]}
              onPress={() => onChange(option.value)}
              accessibilityRole="radio"
              accessibilityState={{ selected }}>
              <Text style={[styles.choiceText, selected && styles.choiceTextSelected]}>{option.label}</Text>
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}

// ───────────────────────── 날짜 · 시각 휠 ─────────────────────────

const DAYS_AHEAD = 30; // 오늘부터 며칠 뒤까지 고를 수 있는지
const HOURS = ['1', '2', '3', '4', '5', '6', '7', '8', '9', '10', '11', '12'];
const MINUTES = ['00', '10', '20', '30', '40', '50'];

/** 날짜 · 오전/오후 · 시 · 분을 휠로 골라요. value와 onChange는 밀리초 숫자예요 */
export function WhenPicker({ label, value, onChange }: { label: string; value: number; onChange: (time: number) => void }) {
  const today = startOfDay(Date.now());
  // 고를 수 있는 날짜: 오늘부터 30일. 화면 글자 → 그날 0시 값으로 찾아요
  const days = Array.from({ length: DAYS_AHEAD }, (_, i) => {
    const d = new Date(today);
    d.setDate(d.getDate() + i);
    // 휠 칸이 좁아서 "12/5 토"처럼 짧게 써요
    const short = `${d.getMonth() + 1}/${d.getDate()} ${WEEK_DAYS[d.getDay()]}`;
    return { label: i === 0 ? '오늘' : i === 1 ? '내일' : short, time: d.getTime() };
  });

  const current = new Date(value);
  const hour = current.getHours();
  const dayLabel = days.find((d) => d.time === startOfDay(value))?.label ?? days[0].label;
  const minute = String(Math.floor(current.getMinutes() / 10) * 10).padStart(2, '0');

  // 바뀐 칸만 새 값으로 바꿔서 다시 밀리초로 만들어요
  const build = (next: { day?: string; pm?: boolean; h12?: number; minute?: string }) => {
    const dayTime = days.find((d) => d.label === (next.day ?? dayLabel))?.time ?? today;
    const pm = next.pm ?? hour >= 12;
    const h12 = next.h12 ?? (hour % 12 === 0 ? 12 : hour % 12);
    const d = new Date(dayTime);
    d.setHours((h12 % 12) + (pm ? 12 : 0), Number(next.minute ?? minute), 0, 0);
    onChange(d.getTime());
  };

  return (
    <View style={styles.field}>
      <Text style={styles.label}>{label}</Text>
      <WheelPicker
        columns={[
          { items: days.map((d) => d.label), selected: dayLabel, onSelect: (v) => build({ day: v }) },
          { items: ['오전', '오후'], selected: hour >= 12 ? '오후' : '오전', onSelect: (v) => build({ pm: v === '오후' }) },
          {
            items: HOURS,
            selected: String(hour % 12 === 0 ? 12 : hour % 12),
            onSelect: (v) => build({ h12: Number(v) }),
          },
          { items: MINUTES, selected: minute, onSelect: (v) => build({ minute: v }) },
        ]}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  tabHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 20,
    paddingBottom: 12,
  },
  tabTitle: {
    paddingLeft: 3,
    fontSize: 28,
    fontWeight: '900',
    color: Palette.ink,
  },
  headerAction: {
    paddingVertical: 10,
    paddingHorizontal: 14,
    borderRadius: 14,
    backgroundColor: Palette.ink,
  },
  headerActionText: {
    fontSize: 14,
    fontWeight: '700',
    color: Palette.surface,
  },
  sectionHeader: {
    flexDirection: 'row',
    alignItems: 'baseline',
    justifyContent: 'space-between',
    marginTop: 8,
  },
  sectionTitle: {
    fontSize: 17,
    fontWeight: '800',
    color: Palette.ink,
  },
  sectionAction: {
    fontSize: 14,
    fontWeight: '700',
    color: Palette.muted,
    textDecorationLine: 'underline',
  },
  empty: {
    alignItems: 'flex-start',
    gap: 8,
    paddingVertical: 28,
    paddingHorizontal: 4,
  },
  emptyTitle: {
    fontSize: 22,
    fontWeight: '800',
    color: Palette.ink,
  },
  emptyText: {
    fontSize: 15,
    lineHeight: 22,
    color: Palette.muted,
  },
  emptyButton: {
    marginTop: 12,
    alignSelf: 'stretch',
  },
  primary: {
    alignItems: 'center',
    justifyContent: 'center',
    minHeight: 54,
    borderRadius: 16,
    backgroundColor: Palette.ink,
  },
  primaryDisabled: {
    backgroundColor: Palette.border,
  },
  primaryText: {
    fontSize: 16,
    fontWeight: '700',
    color: Palette.surface,
  },
  primaryTextDisabled: {
    color: Palette.hint,
  },
  small: {
    paddingVertical: 8,
    paddingHorizontal: 12,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: Palette.border,
    backgroundColor: '#FFFFFF',
  },
  smallText: {
    fontSize: 13,
    fontWeight: '700',
    color: Palette.ink,
  },
  sheetTitle: {
    fontSize: 20,
    fontWeight: '800',
    color: Palette.ink,
  },
  sheetSubtitle: {
    marginTop: 4,
    fontSize: 14,
    lineHeight: 20,
    color: Palette.muted,
  },
  // 스크롤되는 내용이 제목 바로 밑에서 잘려 보이지 않게, 위에 얇은 선을 두고 그 아래부터 스크롤해요
  sheetScroll: {
    marginTop: 14,
    borderTopWidth: 1,
    borderTopColor: Palette.border,
  },
  sheetBody: {
    gap: 18,
    paddingTop: 16,
    paddingBottom: 8,
  },
  sheetFooter: {
    paddingTop: 12,
  },
  field: {
    gap: 8,
  },
  labelRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
  label: {
    fontSize: 14,
    fontWeight: '700',
    color: Palette.ink,
  },
  optional: {
    fontWeight: '500',
    color: Palette.hint,
  },
  counter: {
    fontSize: 12,
    color: Palette.hint,
  },
  input: {
    minHeight: 50,
    paddingHorizontal: 14,
    paddingVertical: 12,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: Palette.border,
    backgroundColor: '#FFFFFF',
    fontSize: 16,
    color: Palette.ink,
  },
  inputMultiline: {
    minHeight: 96,
    textAlignVertical: 'top',
  },
  inputError: {
    borderColor: Palette.alert,
  },
  error: {
    fontSize: 13,
    color: Palette.alert,
  },
  hint: {
    fontSize: 13,
    color: Palette.hint,
  },
  choiceRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  choice: {
    flexGrow: 1,
    alignItems: 'center',
    paddingVertical: 12,
    paddingHorizontal: 12,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: Palette.border,
    backgroundColor: '#FFFFFF',
  },
  choiceSelected: {
    borderColor: Palette.ink,
    backgroundColor: Palette.ink,
  },
  choiceText: {
    fontSize: 14,
    fontWeight: '600',
    color: Palette.muted,
  },
  choiceTextSelected: {
    fontWeight: '700',
    color: Palette.surface,
  },
});
