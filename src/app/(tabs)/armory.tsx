import { useState } from 'react';
import { useWindowDimensions, View } from 'react-native';
import { Image } from 'expo-image';
import { router } from 'expo-router';
import { PlusIcon, StarIcon } from 'phosphor-react-native';
import { imageOf, type Item, type Kind, useStore, useTheme } from '../../lib/store';
import { Button, Chip, Page, Row, T, Tap } from '../../ui/kit';

const TITLES: Record<Kind, string> = { character: 'Characters', gun: 'Guns', skin: 'Skins' };
const EMPTY: Record<Kind, string> = {
  character: 'Open a character in the game, take a screenshot, then add it here.',
  gun: 'Take a screenshot of a gun in Gunsmith, then add it here.',
  skin: 'Take a screenshot of a skin or blueprint you own, then add it here.',
};

export default function Armory() {
  const t = useTheme(), { width } = useWindowDimensions();
  const items = useStore((s) => s.items);
  const [kind, setKind] = useState<Kind>('character');
  const shown = items.filter((i) => i.kind === kind).sort((a, b) => Number(b.main) - Number(a.main));
  const full = width - 40, half = (full - 10) / 2;
  const add = () => router.push({ pathname: '/item', params: { kind } });
  // Guns are wide, characters are tall.
  const size = (i: Item, n: number) => kind === 'character' ? (n === 0 && i.main ? { width: full, height: full * 1.1 } : { width: half, height: half * 1.35 }) : { width: full, height: full * 0.5 };

  return (
    <Page gap={20}>
      <Row style={{ justifyContent: 'space-between' }}>
        <T kind="display" size={48}>Armory</T>
        <Tap onPress={add} label={`Add to ${TITLES[kind].toLowerCase()}`} style={{ width: 52, height: 52, borderRadius: 6, backgroundColor: t.accent, alignItems: 'center', justifyContent: 'center' }}><PlusIcon size={26} color={t.onAccent} weight="bold" /></Tap>
      </Row>
      <Row style={{ gap: 8 }}>{(Object.keys(TITLES) as Kind[]).map((k) => <Chip key={k} title={TITLES[k]} on={k === kind} onPress={() => setKind(k)} />)}</Row>
      {!shown.length ? (
        <View style={{ paddingVertical: 48, gap: 20 }}>
          <T kind="title">No {TITLES[kind].toLowerCase()} yet</T><T color={t.dim}>{EMPTY[kind]}</T>
          <Button title="Add screenshots" onPress={add} />
        </View>
      ) : (
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 10 }}>
          {shown.map((i, n) => (
            <Tap key={i.id} label={`${i.name}${i.main ? ', main' : ''}`} onPress={() => router.push({ pathname: '/item', params: { id: i.id } })} style={[size(i, n), { borderRadius: 6, overflow: 'hidden', backgroundColor: t.panel }]}>
              <Image source={imageOf(i)} style={{ flex: 1 }} contentFit="cover" recyclingKey={i.id} transition={200} />
              <Row style={{ minHeight: 46, paddingHorizontal: 12, backgroundColor: t.panel, gap: 8 }}>
                <T kind="strong" numberOfLines={1} style={{ flex: 1 }}>{i.name}</T>{i.main && <StarIcon size={18} color={t.accent} weight="fill" />}
              </Row>
            </Tap>
          ))}
        </View>
      )}
    </Page>
  );
}
