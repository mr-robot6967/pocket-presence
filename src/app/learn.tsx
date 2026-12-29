import { useState } from 'react';
import { View } from 'react-native';
import * as ImagePicker from 'expo-image-picker';
import { router } from 'expo-router';
import Playtracker from '../../modules/playtracker';
import { useStore, useTheme } from '../lib/store';
import { shotTime } from '../lib/stats';
import { Button, T } from '../ui/kit';
import { Sheet } from '../ui/sheet';

const PAGES = [
  ['Ranked', 'Your MP or BR rank and XP'],
  ['Ranked, then Data Details', 'Season stats, and Rank Weapon for your guns'],
  ['Your profile, then the arrows under your rank', 'All time stats'],
  ['Your profile, then History', 'Your matches with K/D/A'],
  ['The end of a match', 'Result, score and map'],
];

export default function Learn() {
  const t = useTheme(), refresh = useStore((s) => s.refresh);
  const [busy, setBusy] = useState(''), [found, setFound] = useState<string[] | null>(null), [missed, setMissed] = useState(0);
  const pick = async () => {
    const all = (await ImagePicker.launchImageLibraryAsync({ mediaTypes: ['images'], quality: 1, allowsMultipleSelection: true, selectionLimit: 30 })).assets ?? [];
    if (!all.length) return;
    const got = new Set<string>(); let none = 0;
    // The main menu names the player, which the other pages are checked against, so a second pass picks up what came before it.
    const later: typeof all = [];
    const read = async (a: (typeof all)[number], last: boolean) => {
      const kind = await Playtracker.learn(a.uri, shotTime(a.fileName, Date.now())).catch(() => null);
      if (kind) got.add(kind); else if (last) none++; else later.push(a);
    };
    for (const [i, a] of all.entries()) { setBusy(`Reading ${i + 1} of ${all.length}`); await read(a, false); }
    for (const a of later) await read(a, true);
    refresh(); setBusy(''); setFound([...got]); setMissed(none);
  };
  return (
    <Sheet title={busy || 'Add game screenshots'}>
      {found && <View style={{ gap: 4 }}><T kind="title" size={24}>{found.length ? `Read ${found.join(', ')}` : 'Nothing found'}</T>{missed > 0 && <T color={t.dim}>{missed} {missed === 1 ? 'picture' : 'pictures'} had nothing this app knows. The game has to be in English. For season stats and guns, include the main menu too, so the app knows your name.</T>}</View>}
      <T color={t.dim}>Pick screenshots of these pages. They are read on this phone, never copied or sent.</T>
      <View style={{ gap: 14 }}>{PAGES.map(([a, b]) => <View key={a}><T kind="strong">{a}</T><T color={t.dim} size={15}>{b}</T></View>)}</View>
      <Button title={found ? 'Add more' : 'Choose screenshots'} onPress={pick} disabled={!!busy} />
      {found && <Button quiet title="See my stats" onPress={() => { router.back(); router.navigate('/stats'); }} />}
    </Sheet>
  );
}
