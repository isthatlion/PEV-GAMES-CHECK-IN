/* Shared building blocks so every screen looks the same on phone and web (E-Rider Racing style). */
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
  type TextStyle,
  type ViewStyle,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { roleLabel, type Step } from '@/lib/logic';
import { colors, font, maxWidth, radius, roleColors } from '@/lib/theme';
import type { Role } from '@/lib/types';

/* ---------- Layout ---------- */
export function Screen({ children, scrollEnabled = true }: { children: ReactNode; scrollEnabled?: boolean }) {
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
    <ActivityIndicator color={colors.brandBright} />
  </View>
);

export function Card({ children, style }: { children: ReactNode; style?: StyleProp<ViewStyle> }) {
  return <View style={[s.card, style]}>{children}</View>;
}

/** Big Bebas headline; `accent` is shown in racing red after the main words, like "THE MINI <red>PEV GAMES</red>". */
export const H1 = ({ children, accent }: { children: ReactNode; accent?: string }) => (
  <Text style={s.h1}>
    {children}
    {accent ? <Text style={{ color: colors.brandBright }}> {accent}</Text> : null}
  </Text>
);
export const H2 = ({ children }: { children: ReactNode }) => <Text style={s.h2}>{children}</Text>;
export const H3 = ({ children, style }: { children: ReactNode; style?: StyleProp<TextStyle> }) => (
  <Text style={[s.h3, style]}>{children}</Text>
);
/** Small spaced-out red label above a headline ("TORONTO, CANADA · SINCE 2023"). */
export const Eyebrow = ({ children, style }: { children: ReactNode; style?: StyleProp<TextStyle> }) => (
  <Text style={[s.eyebrow, style]}>{children}</Text>
);
export const P = ({
  children,
  muted,
  small,
  style,
}: {
  children: ReactNode;
  muted?: boolean;
  small?: boolean;
  style?: StyleProp<TextStyle>;
}) => <Text style={[s.p, muted && { color: colors.muted }, small && { fontSize: 13 }, style]}>{children}</Text>;
export const B = ({ children }: { children: ReactNode }) => <Text style={{ fontFamily: font.bold, color: colors.ink }}>{children}</Text>;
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
  const primary = variant === 'primary';
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={title}
      disabled={disabled}
      onPress={() => (href ? router.push(href) : onPress?.())}
      style={({ pressed }) => [
        s.btn,
        small && s.btnSm,
        { backgroundColor: v.bg, borderColor: v.border },
        // The site's signature slanted, glowing red button.
        primary && !disabled && s.glow,
        primary && { transform: [{ skewX: '-8deg' }] },
        disabled && { opacity: 0.4 },
        pressed && { opacity: 0.85 },
        style,
      ]}
    >
      <Text
        style={[
          s.btnText,
          small && { fontSize: 17 },
          { color: v.fg },
          primary && { transform: [{ skewX: '8deg' }] },
        ]}
      >
        {title.toUpperCase()}
      </Text>
    </Pressable>
  );
}
const variants: Record<Variant, { bg: string; fg: string; border: string }> = {
  default: { bg: 'transparent', fg: colors.ink, border: colors.lineStrong },
  primary: { bg: colors.brand, fg: '#fff', border: colors.brand },
  ghost: { bg: colors.todoBg, fg: colors.text2, border: 'transparent' },
  danger: { bg: 'transparent', fg: colors.bad, border: 'rgba(255,90,79,0.45)' },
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
  required,
  ...props
}: TextInputProps & { label: string; invalid?: boolean; half?: boolean; required?: boolean; style?: StyleProp<ViewStyle> }) {
  // `half`: sits side by side with another field on wide screens, stacks on phones.
  return (
    <View style={[{ marginBottom: 12 }, half && { flexGrow: 1, flexBasis: 240 }, style]}>
      <Label required={required}>{label}</Label>
      <TextInput
        placeholderTextColor={colors.placeholder}
        selectionColor={colors.brandBright}
        keyboardAppearance="dark"
        {...props}
        style={[s.input, props.multiline && { minHeight: 70, textAlignVertical: 'top' }, invalid && s.inputInvalid]}
      />
    </View>
  );
}

/** A field label. `required` adds a red asterisk (explained by <RequiredNote />). */
export function Label({ children, required }: { children: ReactNode; required?: boolean }) {
  return (
    <Text style={s.label}>
      {children}
      {required ? <Text style={{ color: colors.brandBright }}> *</Text> : null}
    </Text>
  );
}

export const RequiredNote = () => (
  <Text style={{ color: colors.muted, fontFamily: font.body, fontSize: 13, marginBottom: 10 }}>
    <Text style={{ color: colors.brandBright, fontFamily: font.bold }}>*</Text> Required
  </Text>
);

/** A dropdown: tap to open a list, tap an option to pick it. */
export function Select({
  value,
  options,
  onChange,
  placeholder = 'Choose…',
  invalid,
}: {
  value: string;
  options: string[];
  onChange: (v: string) => void;
  placeholder?: string;
  invalid?: boolean;
}) {
  const [open, setOpen] = useState(false);
  return (
    <View style={{ marginBottom: 12 }}>
      <Pressable
        accessibilityRole="button"
        accessibilityState={{ expanded: open }}
        onPress={() => setOpen(!open)}
        style={[s.select, open && { borderColor: colors.brandBright }, invalid && s.inputInvalid]}
      >
        <Text style={[s.selectText, !value && { color: colors.placeholder }]} numberOfLines={1}>
          {value || placeholder}
        </Text>
        <Text style={{ color: colors.muted, fontSize: 14 }}>{open ? '▲' : '▼'}</Text>
      </Pressable>
      {open ? (
        <ScrollView style={s.selectList} nestedScrollEnabled keyboardShouldPersistTaps="handled">
          {options.map((o) => (
            <Pressable
              key={o}
              accessibilityRole="menuitem"
              onPress={() => {
                onChange(o);
                setOpen(false);
              }}
              style={({ pressed }) => [s.option, (pressed || o === value) && { backgroundColor: colors.field }]}
            >
              <Text style={[s.selectText, o === value && { color: colors.brandBright }]}>{o}</Text>
            </Pressable>
          ))}
        </ScrollView>
      ) : null}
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
        {checked ? <Text style={{ color: '#fff', fontFamily: font.bold, fontSize: 14 }}>✓</Text> : null}
      </View>
      <Text style={{ flex: 1, fontSize: 15, color: colors.text2, lineHeight: 21, fontFamily: font.medium }}>{label}</Text>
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
            style={[s.seg, on && { backgroundColor: colors.brand, borderColor: colors.brand }]}
          >
            <Text style={[s.segText, { color: on ? '#fff' : colors.text2 }]}>{o.label.toUpperCase()}</Text>
          </Pressable>
        );
      })}
    </View>
  );
}

export function Chip({ label, on, onPress }: { label: string; on: boolean; onPress: () => void }) {
  return (
    <Pressable onPress={onPress} style={[s.chip, on && { backgroundColor: colors.brand, borderColor: colors.brand }]}>
      <Text style={[s.segText, { fontSize: 16, color: on ? '#fff' : colors.text2 }]}>{label.toUpperCase()}</Text>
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
      <Text style={{ color: '#fff', fontFamily: font.semibold, fontSize: 15 }}>{msg}</Text>
    </Animated.View>
  );
}

const s = StyleSheet.create({
  screen: { padding: 14, paddingBottom: 40, flexGrow: 1 },
  inner: { width: '100%', maxWidth, alignSelf: 'center' },
  card: {
    backgroundColor: colors.card,
    borderRadius: radius,
    borderWidth: 1,
    borderColor: colors.line,
    padding: 16,
    marginBottom: 12,
  },
  h1: { fontFamily: font.display, fontSize: 40, lineHeight: 42, letterSpacing: 1, color: colors.ink, marginBottom: 2 },
  h2: { fontFamily: font.display, fontSize: 26, letterSpacing: 1.2, color: colors.ink, marginTop: 22, marginBottom: 10 },
  h3: { fontFamily: font.display, fontSize: 22, letterSpacing: 1.2, color: colors.brandBright, marginBottom: 6 },
  eyebrow: { fontFamily: font.display, fontSize: 16, letterSpacing: 4, color: colors.brandBright, marginBottom: 2 },
  p: { fontFamily: font.body, fontSize: 15, lineHeight: 21, color: colors.text2, marginVertical: 3 },
  error: { color: colors.bad, fontFamily: font.semibold, marginVertical: 6, fontSize: 15 },
  btn: {
    minHeight: 46,
    paddingHorizontal: 20,
    borderRadius: radius,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  btnSm: { minHeight: 36, paddingHorizontal: 14 },
  btnText: { fontFamily: font.display, fontSize: 20, letterSpacing: 2, textAlign: 'center', paddingTop: 2 },
  glow: {
    shadowColor: colors.brand,
    shadowOpacity: 0.7,
    shadowRadius: 14,
    shadowOffset: { width: 0, height: 0 },
    elevation: 6,
  },
  badge: {
    fontFamily: font.display,
    fontSize: 14,
    letterSpacing: 1.5,
    paddingHorizontal: 8,
    paddingTop: 3,
    paddingBottom: 1,
    borderRadius: radius,
    overflow: 'hidden',
  },
  bib: { fontFamily: font.display, fontSize: 22, letterSpacing: 1, color: colors.brandBright },
  pill: {
    fontFamily: font.semibold,
    fontSize: 12,
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: radius,
    overflow: 'hidden',
  },
  select: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
    borderWidth: 1,
    borderColor: colors.lineStrong,
    borderRadius: 2,
    backgroundColor: colors.field,
    paddingHorizontal: 12,
    paddingVertical: 12,
  },
  selectText: { color: colors.ink, fontFamily: font.medium, fontSize: 16, flexShrink: 1 },
  selectList: { borderWidth: 1, borderTopWidth: 0, borderColor: colors.line, backgroundColor: colors.card, maxHeight: 260 },
  option: { paddingHorizontal: 12, paddingVertical: 12, borderTopWidth: 1, borderTopColor: colors.line },
  label: { fontFamily: font.display, fontSize: 16, letterSpacing: 1.5, color: colors.muted, marginBottom: 6 },
  input: {
    borderWidth: 1,
    borderColor: colors.lineStrong,
    borderRadius: radius,
    paddingHorizontal: 12,
    paddingVertical: 11,
    fontSize: 16,
    fontFamily: font.medium,
    color: colors.ink,
    backgroundColor: colors.field,
  },
  inputInvalid: { borderColor: colors.bad, backgroundColor: colors.badBg },
  box: {
    width: 24,
    height: 24,
    borderRadius: radius,
    borderWidth: 2,
    borderColor: colors.muted,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 1,
  },
  seg: {
    flexGrow: 1,
    flexBasis: 70,
    alignItems: 'center',
    paddingVertical: 11,
    paddingHorizontal: 8,
    borderRadius: radius,
    borderWidth: 1,
    borderColor: colors.lineStrong,
    backgroundColor: colors.field,
  },
  segText: { fontFamily: font.display, fontSize: 18, letterSpacing: 1.5, textAlign: 'center', paddingTop: 2 },
  chip: {
    borderWidth: 1,
    borderColor: colors.lineStrong,
    backgroundColor: colors.field,
    borderRadius: radius,
    paddingHorizontal: 14,
    paddingVertical: 7,
  },
  toast: {
    position: 'absolute',
    alignSelf: 'center',
    backgroundColor: colors.brand,
    paddingHorizontal: 18,
    paddingVertical: 12,
    borderRadius: radius,
    maxWidth: '90%',
  },
});
