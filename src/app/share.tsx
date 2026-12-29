import { type ComponentRef, useRef, useState } from 'react';
import { View } from 'react-native';
import * as Sharing from 'expo-sharing';
import { captureRef } from 'react-native-view-shot';
import { useCareer, useTheme } from '../lib/store';
import { lastSession, sum } from '../lib/stats';
import { Button, Figure, Row, T } from '../ui/kit';
import { Sheet } from '../ui/sheet';

export default function ShareScreen() {
  const t = useTheme(), career = useCareer(), card = useRef<ComponentRef<typeof View>>(null), [error, setError] = useState('');
  const list = lastSession(career.matches ?? []), s = sum(list), side = list[0]?.side === 'br' ? 'br' : 'mp', rank = career[side]?.rank;
  const share = async () => {
    try { setError(''); await Sharing.shareAsync(await captureRef(card, { format: 'png', quality: 1 }), { mimeType: 'image/png', dialogTitle: 'Share this session' }); }
    catch { setError('The picture could not be made. Try again.'); }
  };
  return (
    <Sheet title="Share your session">
      <View ref={card} collapsable={false} style={{ padding: 24, gap: 24, borderRadius: 6, backgroundColor: t.panel }}>
        <View><T kind="display" size={44} numberOfLines={1} adjustsFontSizeToFit>{career.player ?? 'My session'}</T>{rank && <T kind="title" color={t.accent}>{rank.tier}</T>}</View>
        <Row style={{ alignItems: 'flex-start' }}><Figure size={38} value={`${s.won} / ${s.lost}`} label="Won / lost" /><Figure size={38} value={s.kd ?? '-'} label="K/D" /><Figure size={38} value={s.kills} label="Kills" /></Row>
        {s.best && <T>Best game: {s.best.kda} in {[s.best.name, s.best.map && `on ${s.best.map}`].filter(Boolean).join(' ')}</T>}
        <T size={14} color={t.dim}>{new Date(list[0]?.time ?? Date.now()).toLocaleDateString(undefined, { day: 'numeric', month: 'long' })}, Call of Duty: Mobile. Made with Loadout.</T>
      </View>
      {!!error && <T color={t.bad}>{error}</T>}
      <Button title="Share picture" onPress={share} disabled={!list.length} />
    </Sheet>
  );
}
