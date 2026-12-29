import { useState } from 'react';
import { router, useLocalSearchParams } from 'expo-router';
import Playtracker from '../../modules/playtracker';
import { useStore, useTheme } from '../lib/store';
import { Button, T } from '../ui/kit';
import { Input, Sheet } from '../ui/sheet';

/** Also opened by loadout://link?to=...&key=... (the router drops anything after a #), but nothing changes until the player presses the button. */
export default function LinkScreen() {
  const { to, key } = useLocalSearchParams<{ to?: string; key?: string }>(), t = useTheme(), refresh = useStore((s) => s.refresh);
  const [link, setLink] = useState(to ? to + (key ? `#${key}` : '') : ''), [error, setError] = useState('');
  const save = () => {
    if (!/^https?:\/\/[^\s/#]+\/?#\S{16,}$/.test(link.trim())) return setError('That is not a full link. It starts with http:// and has a long code after the # sign.');
    Playtracker.setLink(link.trim()); refresh(); router.canGoBack() ? router.back() : router.replace('/setup');
  };
  return (
    <Sheet title="Link Discord">
      <T color={t.dim}>Paste the link from the code on your computer. It connects this phone to Discord there, and only you should have it.</T>
      <Input label="Link" value={link} onChangeText={(v) => { setLink(v); setError(''); }} placeholder="http://192.168.1.20:39393/#..." autoCapitalize="none" autoCorrect={false} inputMode="url" />
      {!!error && <T color={t.bad} accessibilityLiveRegion="polite">{error}</T>}
      <Button title="Link this phone" onPress={save} />
    </Sheet>
  );
}
