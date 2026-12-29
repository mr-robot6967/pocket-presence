import { useEffect } from 'react';
import { AppState, View } from 'react-native';
import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import * as SplashScreen from 'expo-splash-screen';
import * as SystemUI from 'expo-system-ui';
import { useFonts } from 'expo-font';
import { Barlow_500Medium } from '@expo-google-fonts/barlow/500Medium';
import { Barlow_600SemiBold } from '@expo-google-fonts/barlow/600SemiBold';
import { BarlowCondensed_600SemiBold } from '@expo-google-fonts/barlow-condensed/600SemiBold';
import { BarlowCondensed_700Bold } from '@expo-google-fonts/barlow-condensed/700Bold';
import Playtracker from '../../modules/playtracker';
import { useStore, useTheme } from '../lib/store';

SplashScreen.preventAutoHideAsync();

export default function Root() {
  const t = useTheme();
  const [ready, error] = useFonts({ Barlow_500Medium, Barlow_600SemiBold, BarlowCondensed_600SemiBold, BarlowCondensed_700Bold });
  useEffect(() => { if (ready || error) SplashScreen.hideAsync(); }, [ready, error]);
  useEffect(() => { SystemUI.setBackgroundColorAsync(t.bg); }, [t.bg]);
  useEffect(() => {
    const { refresh, loadGame } = useStore.getState();
    const again = () => { refresh(); loadGame().catch(() => {}); };
    again();
    const a = AppState.addEventListener('change', (s) => { if (s === 'active') again(); });
    const b = Playtracker.addListener('onChange', refresh);
    return () => { a.remove(); b.remove(); };
  }, []);
  if (!ready && !error) return <View style={{ flex: 1, backgroundColor: t.bg }} />;
  return (
    <>
      <StatusBar style="light" />
      <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: t.bg } }}>
        <Stack.Screen name="(tabs)" />
        <Stack.Screen name="item" options={{ animation: 'slide_from_bottom' }} />
        <Stack.Screen name="learn" options={{ animation: 'slide_from_bottom' }} />
        <Stack.Screen name="share" options={{ animation: 'slide_from_bottom' }} />
        <Stack.Screen name="activision" options={{ animation: 'slide_from_bottom' }} />
        <Stack.Screen name="link" options={{ animation: 'slide_from_bottom' }} />
      </Stack>
    </>
  );
}
