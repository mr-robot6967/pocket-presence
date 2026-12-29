import { useState } from 'react';
import { PermissionsAndroid, Platform, Switch, View } from 'react-native';
import { router } from 'expo-router';
import Playtracker from '../../../modules/playtracker';
import { useStore, useTheme } from '../../lib/store';
import { Button, Page, Row, T } from '../../ui/kit';

const ask = async (p: Parameters<typeof PermissionsAndroid.request>[0]) => Number(Platform.Version) < 33 || (await PermissionsAndroid.request(p)) === 'granted';

function Step({ title, text, done, action, onPress }: { title: string; text: string; done: boolean; action: string; onPress: () => void }) {
  const t = useTheme();
  return (
    <View style={{ gap: 12, padding: 18, borderRadius: 6, backgroundColor: t.panel }}>
      <T kind="title" size={24}>{title}</T><T color={t.dim}>{text}</T>
      <Button quiet={done} title={done ? 'Done. Change it' : action} onPress={onPress} />
    </View>
  );
}

function Toggle({ title, text, on, set }: { title: string; text: string; on: boolean; set: (v: boolean) => void }) {
  const t = useTheme();
  return (
    <Row style={{ gap: 16, paddingVertical: 6 }}>
      <View style={{ flex: 1, gap: 2 }}><T kind="strong" size={18}>{title}</T><T color={t.dim} size={15}>{text}</T></View>
      <Switch accessibilityLabel={title} value={on} onValueChange={set} trackColor={{ true: t.accent, false: t.line }} thumbColor={t.text} />
    </Row>
  );
}

export default function Setup() {
  const t = useTheme();
  const { native: n, game, refresh } = useStore();
  const [note, setNote] = useState('');
  const setEnabled = async (on: boolean) => { if (on) await ask('android.permission.POST_NOTIFICATIONS'); Playtracker.setEnabled(on); refresh(); };
  const setShots = async (on: boolean) => {
    if (on && !(await ask('android.permission.READ_MEDIA_IMAGES'))) return setNote('To read new screenshots, allow access to all photos in Android settings.');
    setNote(''); Playtracker.setReadShots(on); refresh();
  };
  return (
    <Page gap={16}>
      <T kind="display" size={48} style={{ marginBottom: 4 }}>Setup</T>
      <Step title="Notice the game" text="Lets this app see which app is open, so your status starts and stops by itself." done={n.canSeeUsage} action="Allow usage access" onPress={() => Playtracker.openUsageSettings()} />
      <Step title="Link Discord" text="Uses the code from your computer. The computer has to be on, with Discord open." done={n.linked} action="Enter the link" onPress={() => router.push('/link')} />
      <View style={{ gap: 14, marginTop: 12 }}>
        <Toggle title="Show when I play" text="Runs quietly in the background and shows a small notification." on={n.enabled} set={setEnabled} />
        <Toggle title="Read my game screenshots" text="Only new screenshots you take while CODM is open. They are read on this phone, never copied or sent." on={n.readShots} set={setShots} />
        {!!note && <T color={t.bad}>{note}</T>}
      </View>
      {game && <T color={t.dim} size={14} style={{ marginTop: 12 }}>Colours come from the icon of Call of Duty: Mobile {game.version}. When the game gets a new icon, this app follows.</T>}
    </Page>
  );
}
