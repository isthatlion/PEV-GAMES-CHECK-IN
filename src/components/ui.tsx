/* Shared building blocks so every screen looks the same on phone and web. */
import { router, type Href } from 'expo-router';
import { useEffect, useState, type ReactNode } from 'react';
import {
  ActivityIndicator,
  Alert,
  Animated,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
  type StyleProp,
  type TextInputProps,
  type ViewStyle,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { roleLabel, type Step } from '@/lib/logic';
import { colors, maxWidth, radius, roleColors } from '@/lib/theme';
import type { Role } from '@/lib/types';

/* ---------- Layout ---------- */
export function Screen({
  children,
  scrollEnabled = true,
}: {
  children: ReactNode;
  scrollEnabled?: boolean;
}) {
  return (
    <ScrollView
      style={{ flex: 1, backgroundColor: colors.bg }}
      contentContainerStyle={s.screen}
      keyboardShouldPersistTaps="handled"
      scrollEnabled={scrollEnabled}
    >
      <View style={s.inner}>{children}</View>
    </ScrollView>
  );
}

export const Loading = () => (
  <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.bg }}>
    <ActivityIndicator color={colors.brand} />
  </View>
);

export function Card({ children, style }: { children: ReactNode; style?: StyleProp<ViewStyle> }) {
  return <View style={[s.card, style]}>{children}</View>;
}

export const H1 = ({ children }: { children: ReactNode }) => <Text style={s.h1}>{children}</Text>;
export const H2 = ({ children }: { children: ReactNode }) => <Text style={s.h2}>{children}</Text>;
export const H3 = ({ children }: { children: ReactNode }) => <Text style={s.h3}>{children}</Text>;
export const P = ({ children, muted, small, style }: { children: ReactNode; muted?: boolean; small?: boolean; style?: object }) => (
  <Text style={[s.p, muted && { color: colors.muted }, small && { fontSize: 13 }, style]}>{children}</Text>
);
export const ErrorText = ({ children }: { children: ReactNode }) =>
  children ? <Text style={s.error}>{children}</Text> : null;
export const Row = ({ children, style }: { children: ReactNode; style?: StyleProp<ViewStyle> }) => (
  <View style={[{ flexDirection: 'row', flexWrap: 'wrap', gap: 8, alignItems: 'center' }, style]}>{children}</View>
);

/** Go back, or (after a page refresh / direct link on web) go to the given screen instead. */
export function goBack(fallback: Href) {
  if (router.canGoBack()) router.back();
  else router.replace(fallback);
}

/* ---------- Buttons ---------- */
type Variant = 'default' | 'primary' | 'ghost' | 'danger';
export function Button({
  title,
  onPress,
  href,
  variant = 'default',
  small,
  disabled,
  style,
}: {
  title: string;
  onPress?: () => void;
  href?: Href;
  variant?: Variant;
  small?: boolean;
  disabled?: boolean;
  style?: StyleProp<ViewStyle>;
}) {
  const v = variants[variant];
  return (
    <Pressable
      accessibilityRole="button"
      disabled={disabled}
      onPress={() => (href ? router.push(href) : onPress?.())}
      style={({ pressed }) => [
        s.btn,
        small && s.btnSm,
        { backgroundColor: v.bg, borderColor: v.border },
        disabled && { opacity: 0.45 },
        pressed && { transform: [{ scale: 0.98 }] },
        style,
      ]}
    >
      <Text style={[s.btnText, small && { fontSize: 14 }, { color: v.fg }]}>{title}</Text>
    </Pressable>
  );
}
const variants: Record<Variant, { bg: string; fg: string; border: string }> = {
  default: { bg: '#fff', fg: colors.ink, border: colors.line },
  primary: { bg: colors.brand, fg: '#fff', border: colors.brand },
  ghost: { bg: colors.todoBg, fg: colors.ink, border: colors.todoBg },
  danger: { bg: '#fff', fg: colors.bad, border: '#FECACA' },
};

/* ---------- Badges & status ---------- */
export function RoleBadge({ role }: { role: Role }) {
  const c = roleColors[role] ?? roleColors.spectator;
  return <Text style={[s.badge, { backgroundColor: c.bg, color: c.fg }]}>{roleLabel(role).toUpperCase()}</Text>;
}
export const Badge = ({ label, bg, fg }: { label: string; bg: string; fg: string }) => (
  <Text style={[s.badge, { backgroundColor: bg, color: fg }]}>{label}</Text>
);
export const Bib = ({ bib }: { bib?: string }) => (bib ? <Text style={s.bib}>#{bib}</Text> : null);

export const stateColors = {
  done: { bg: colors.okBg, fg: colors.ok },
  todo: { bg: colors.todoBg, fg: colors.muted },
  fail: { bg: colors.badBg, fg: colors.bad },
};
export function StepPills({ steps }: { steps: Step[] }) {
  return (
    <Row style={{ gap: 4 }}>
      {steps.map((st) => (
        <Text
          key={st.key}
          accessibilityLabel={`${st.label}: ${st.state}`}
          style={[s.pill, { backgroundColor: stateColors[st.state].bg, color: stateColors[st.state].fg }]}
        >
          {st.state === 'done' ? '✓' : st.state === 'fail' ? '✕' : '○'} {st.short}
        </Text>
      ))}
    </Row>
  );
}

/* ---------- Form fields ---------- */
export function Field({
  label,
  invalid,
  half,
  style,
  ...props
}: TextInputProps & { label: string; invalid?: boolean; half?: boolean; style?: StyleProp<ViewStyle> }) {
  // `half`: sits side by side with another field on wide screens, stacks on phones.
  return (
    <View style={[{ marginBottom: 12 }, half && { flexGrow: 1, flexBasis: 240 }, style]}>
      <Text style={s.label}>{label}</Text>
      <TextInput
        placeholderTextColor="#9CA3AF"
        {...props}
        style={[s.input, props.multiline && { minHeight: 70, textAlignVertical: 'top' }, invalid && s.inputInvalid]}
      />
    </View>
  );
}

export function Checkbox({ checked, onChange, label }: { checked: boolean; onChange: (v: boolean) => void; label: string }) {
  return (
    <Pressable
      accessibilityRole="checkbox"
      accessibilityState={{ checked }}
      onPress={() => onChange(!checked)}
      style={{ flexDirection: 'row', gap: 10, alignItems: 'flex-start', marginBottom: 12 }}
    >
      <View style={[s.box, checked && { backgroundColor: colors.brand, borderColor: colors.brand }]}>
        {checked ? <Text style={{ color: '#fff', fontWeight: '800', fontSize: 14 }}>✓</Text> : null}
      </View>
      <Text style={{ flex: 1, fontSize: 15, color: colors.ink, lineHeight: 21 }}>{label}</Text>
    </Pressable>
  );
}

/** A row of choices where exactly one is selected (like radio buttons). */
export function Segmented<T extends string>({
  options,
  value,
  onChange,
}: {
  options: { value: T; label: string }[];
  value: T;
  onChange: (v: T) => void;
}) {
  return (
    <View style={{ flexDirection: 'row', gap: 6, marginBottom: 14, flexWrap: 'wrap' }}>
      {options.map((o) => {
        const on = o.value === value;
        return (
          <Pressable
            key={o.value}
            accessibilityRole="radio"
            accessibilityState={{ selected: on }}
            onPress={() => onChange(o.value)}
            style={[s.seg, on && { backgroundColor: colors.ink, borderColor: colors.ink }]}
          >
            <Text style={{ fontWeight: '600', fontSize: 14, color: on ? '#fff' : colors.ink }}>{o.label}</Text>
          </Pressable>
        );
      })}
    </View>
  );
}

export function Chip({ label, on, onPress }: { label: string; on: boolean; onPress: () => void }) {
  return (
    <Pressable onPress={onPress} style={[s.chip, on && { backgroundColor: colors.ink, borderColor: colors.ink }]}>
      <Text style={{ fontWeight: '600', fontSize: 14, color: on ? '#fff' : colors.ink }}>{label}</Text>
    </Pressable>
  );
}

/* ---------- Dialogs ---------- */
export function confirmAsync(title: string, message = '', okLabel = 'OK'): Promise<boolean> {
  if (Platform.OS === 'web') return Promise.resolve(window.confirm(message ? `${title}\n\n${message}` : title));
  return new Promise((resolve) =>
    Alert.alert(title, message, [
      { text: 'Cancel', style: 'cancel', onPress: () => resolve(false) },
      { text: okLabel, style: 'destructive', onPress: () => resolve(true) },
    ])
  );
}
export function notify(title: string, message = '') {
  if (Platform.OS === 'web') window.alert(message ? `${title}\n\n${message}` : title);
  else Alert.alert(title, message);
}

/* ---------- Toast ---------- */
let showToast: (msg: string) => void = () => {};
export const toast = (msg: string) => showToast(msg);

export function ToastHost() {
  const [msg, setMsg] = useState('');
  const [fade] = useState(() => new Animated.Value(0));
  const insets = useSafeAreaInsets();
  useEffect(() => {
    let timer: ReturnType<typeof setTimeout>;
    showToast = (m) => {
      setMsg(m);
      clearTimeout(timer);
      Animated.timing(fade, { toValue: 1, duration: 180, useNativeDriver: Platform.OS !== 'web' }).start();
      timer = setTimeout(
        () => Animated.timing(fade, { toValue: 0, duration: 250, useNativeDriver: Platform.OS !== 'web' }).start(),
        2600
      );
    };
    return () => clearTimeout(timer);
  }, [fade]);
  return (
    <Animated.View pointerEvents="none" style={[s.toast, { opacity: fade, bottom: insets.bottom + 90 }]}>
      <Text style={{ color: '#fff', fontWeight: '600', fontSize: 15 }}>{msg}</Text>
    </Animated.View>
  );
}

const s = StyleSheet.create({
  screen: { padding: 14, paddingBottom: 40, flexGrow: 1 },
  inner: { width: '100%', maxWidth, alignSelf: 'center' },
  card: {
    backgroundColor: colors.card,
    borderRadius: radius,
    padding: 16,
    marginBottom: 12,
    shadowColor: '#000',
    shadowOpacity: 0.06,
    shadowRadius: 3,
    shadowOffset: { width: 0, height: 1 },
    elevation: 1,
  },
  h1: { fontSize: 24, fontWeight: '800', color: colors.ink, marginBottom: 4 },
  h2: { fontSize: 17, fontWeight: '700', color: colors.ink, marginTop: 22, marginBottom: 10 },
  h3: { fontSize: 16, fontWeight: '700', color: colors.ink, marginBottom: 6 },
  p: { fontSize: 15, lineHeight: 21, color: colors.ink, marginVertical: 3 },
  error: { color: colors.bad, fontWeight: '600', marginVertical: 6, fontSize: 15 },
  btn: {
    minHeight: 46,
    paddingHorizontal: 18,
    borderRadius: 12,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  btnSm: { minHeight: 36, paddingHorizontal: 12, borderRadius: 10 },
  btnText: { fontSize: 16, fontWeight: '600', textAlign: 'center' },
  badge: {
    fontSize: 11,
    fontWeight: '700',
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 6,
    overflow: 'hidden',
    letterSpacing: 0.4,
  },
  bib: { fontWeight: '800', color: colors.brandInk, fontSize: 16 },
  pill: { fontSize: 12, fontWeight: '700', paddingHorizontal: 8, paddingVertical: 4, borderRadius: 999, overflow: 'hidden' },
  label: { fontWeight: '600', fontSize: 14, color: colors.ink, marginBottom: 6 },
  input: {
    borderWidth: 1,
    borderColor: '#D1D5DB',
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 11,
    fontSize: 16,
    color: colors.ink,
    backgroundColor: '#fff',
  },
  inputInvalid: { borderColor: colors.bad, backgroundColor: colors.badBg },
  box: {
    width: 24,
    height: 24,
    borderRadius: 6,
    borderWidth: 2,
    borderColor: '#9CA3AF',
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 1,
  },
  seg: {
    flexGrow: 1,
    flexBasis: 70,
    alignItems: 'center',
    paddingVertical: 12,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: colors.line,
    backgroundColor: '#fff',
  },
  chip: {
    borderWidth: 1,
    borderColor: colors.line,
    backgroundColor: '#fff',
    borderRadius: 999,
    paddingHorizontal: 14,
    paddingVertical: 8,
  },
  toast: {
    position: 'absolute',
    alignSelf: 'center',
    backgroundColor: colors.ink,
    paddingHorizontal: 18,
    paddingVertical: 12,
    borderRadius: 12,
    maxWidth: '90%',
  },
});
