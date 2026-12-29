import { type ReactNode, useEffect, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, type TextProps, View, type ViewStyle, type StyleProp } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Svg, { Circle, Polyline } from 'react-native-svg';
import * as Haptics from 'expo-haptics';
import { useTheme } from '../lib/store';

const FACE = { display: 'BarlowCondensed_700Bold', title: 'BarlowCondensed_600SemiBold', strong: 'Barlow_600SemiBold', body: 'Barlow_500Medium' };
const SIZE = { display: [60, 68], title: [28, 32], strong: [16, 22], body: [16, 23] } as const;

export function T({ kind = 'body', color, size, style, ...rest }: TextProps & { kind?: keyof typeof FACE; color?: string; size?: number }) {
  const t = useTheme(), [s, l] = SIZE[kind];
  return <Text {...rest} maxFontSizeMultiplier={kind === 'display' ? 1.15 : 1.5} style={[{ fontFamily: FACE[kind], fontSize: size ?? s, lineHeight: size ? size * 1.2 : l, color: color ?? t.text }, style]} />;
}

export function Tap({ onPress, children, style, label, selected, disabled }: { onPress: () => void; children: ReactNode; style?: StyleProp<ViewStyle>; label?: string; selected?: boolean; disabled?: boolean }) {
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={label} accessibilityState={{ selected, disabled }} disabled={disabled}
      onPress={() => { Haptics.selectionAsync(); onPress(); }} style={({ pressed }) => [style, pressed && { opacity: 0.65 }, disabled && { opacity: 0.4 }]}>
      {children}
    </Pressable>
  );
}

export function Button({ title, onPress, quiet, disabled, icon }: { title: string; onPress: () => void; quiet?: boolean; disabled?: boolean; icon?: ReactNode }) {
  const t = useTheme();
  return (
    <Tap onPress={onPress} disabled={disabled} style={[s.button, { backgroundColor: quiet ? t.raised : t.accent }]}>
      {icon}<T kind="strong" color={quiet ? t.text : t.onAccent}>{title}</T>
    </Tap>
  );
}

export function Chip({ title, on, onPress }: { title: string; on: boolean; onPress: () => void }) {
  const t = useTheme();
  return <Tap onPress={onPress} selected={on} style={[s.chip, { backgroundColor: on ? t.text : t.raised }]}><T kind="strong" size={15} color={on ? t.bg : t.text}>{title}</T></Tap>;
}

/** The current time, updated each second while something is running. */
export function useNow(running: boolean) {
  const [now, setNow] = useState(Date.now);
  useEffect(() => { setNow(Date.now()); if (!running) return; const id = setInterval(() => setNow(Date.now()), 1000); return () => clearInterval(id); }, [running]);
  return now;
}

export function Bar({ part }: { part: number }) {
  const t = useTheme();
  return <View style={{ height: 6, borderRadius: 3, backgroundColor: t.raised }}><View style={{ height: 6, borderRadius: 3, width: `${Math.max(0, Math.min(1, part)) * 100}%`, backgroundColor: t.accent }} /></View>;
}

/** A scrolling page that never slides under the clock. */
export function Page({ children, gap = 28 }: { children: ReactNode; gap?: number }) {
  const t = useTheme(), { top } = useSafeAreaInsets();
  return <View style={{ flex: 1, paddingTop: top, backgroundColor: t.bg }}><ScrollView contentContainerStyle={{ paddingTop: 16, paddingHorizontal: 20, paddingBottom: 32, gap }}>{children}</ScrollView></View>;
}

export function Figure({ value, label, size = 29 }: { value: string | number; label: string; size?: number }) {
  const t = useTheme();
  return <View style={{ flex: 1 }}><T kind="title" size={size} numberOfLines={1} adjustsFontSizeToFit>{value}</T><T size={14} color={t.dim}>{label}</T></View>;
}

export function Line({ points, label }: { points: number[]; label: string }) {
  const t = useTheme(), lo = Math.min(...points), span = Math.max(...points) - lo || 1;
  const xy = points.map((p, i) => [4 + (i / (points.length - 1)) * 292, 76 - ((p - lo) / span) * 68] as const), end = xy[xy.length - 1]!;
  return (
    <View accessible accessibilityLabel={label}>
      <Svg width="100%" height={80} viewBox="0 0 300 80"><Polyline points={xy.map((p) => p.join(',')).join(' ')} fill="none" stroke={t.accent} strokeWidth={2.5} strokeLinejoin="round" /><Circle cx={end[0]} cy={end[1]} r={4} fill={t.accent} /></Svg>
    </View>
  );
}

export const Row = ({ children, style }: { children: ReactNode; style?: StyleProp<ViewStyle> }) => <View style={[{ flexDirection: 'row', alignItems: 'center', gap: 10 }, style]}>{children}</View>;

const s = StyleSheet.create({
  button: { minHeight: 52, borderRadius: 6, paddingHorizontal: 20, flexDirection: 'row', gap: 10, alignItems: 'center', justifyContent: 'center' },
  chip: { minHeight: 44, borderRadius: 6, paddingHorizontal: 16, justifyContent: 'center' },
});
