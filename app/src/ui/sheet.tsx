import { type ReactNode } from 'react';
import { ScrollView, TextInput, type TextInputProps, View } from 'react-native';
import { router } from 'expo-router';
import { XIcon } from 'phosphor-react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useTheme } from '../lib/store';
import { Row, T, Tap } from './kit';

export function Sheet({ title, children }: { title: string; children: ReactNode }) {
  const t = useTheme(), { top, bottom } = useSafeAreaInsets();
  return (
    <ScrollView keyboardShouldPersistTaps="handled" automaticallyAdjustKeyboardInsets contentContainerStyle={{ paddingTop: top + 12, paddingHorizontal: 20, paddingBottom: bottom + 32, gap: 20 }}>
      <Row style={{ justifyContent: 'space-between' }}>
        <T kind="title" size={34} style={{ flex: 1 }}>{title}</T>
        <Tap label="Close" onPress={() => (router.canGoBack() ? router.back() : router.replace('/'))} style={{ width: 48, height: 48, alignItems: 'center', justifyContent: 'center', marginRight: -12 }}><XIcon size={26} color={t.text} /></Tap>
      </Row>
      {children}
    </ScrollView>
  );
}

export function Input({ label, ...rest }: TextInputProps & { label: string }) {
  const t = useTheme();
  return (
    <View style={{ gap: 6, flex: 1 }}>
      <T kind="strong" size={15} color={t.dim}>{label}</T>
      <TextInput {...rest} accessibilityLabel={label} placeholderTextColor={t.dim} selectionColor={t.accent} style={{ minHeight: 52, borderRadius: 6, paddingHorizontal: 14, backgroundColor: t.raised, color: t.text, fontFamily: 'Barlow_600SemiBold', fontSize: 18 }} />
    </View>
  );
}
