import { Linking, View } from 'react-native';
import { useTheme } from '../lib/store';
import { Button, T } from '../ui/kit';
import { Sheet } from '../ui/sheet';

const STEPS = [
  'Sign in on Activision\'s own page. This app never sees your password.',
  'Ask for a copy of your data.',
  'When it offers, verify your Call of Duty: Mobile account too. Without that step, nothing from this game is included.',
  'Activision tells you when your copy is ready. Keep the file private, because it can include your IP addresses.',
];

export default function ActivisionScreen() {
  const t = useTheme();
  return (
    <Sheet title="Your data from Activision">
      <T color={t.dim}>Activision has no login that shares your characters, guns or stats with other apps. You can ask them for a copy of your own data instead.</T>
      {STEPS.map((s, i) => (
        <View key={s} style={{ flexDirection: 'row', gap: 14 }}><T kind="title" size={24} color={t.accent} style={{ width: 20 }}>{i + 1}</T><T style={{ flex: 1 }}>{s}</T></View>
      ))}
      <Button title="Open Activision's page" onPress={() => Linking.openURL('https://support.activision.com/privacy/request')} />
      <T color={t.dim}>You don't need this for your stats. This app reads those from your screenshots of the game's own pages. It can't open Activision's file yet.</T>
    </Sheet>
  );
}
