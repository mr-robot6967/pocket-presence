import { useState } from 'react';
import { Alert, View } from 'react-native';
import { Image } from 'expo-image';
import * as ImagePicker from 'expo-image-picker';
import { router, useLocalSearchParams } from 'expo-router';
import Playtracker from '../../modules/playtracker';
import { imageOf, keepImage, type Kind, KINDS, useStore, useTheme } from '../lib/store';
import { nameIdeas } from '../lib/stats';
import { Button, Chip, Row, T } from '../ui/kit';
import { Input, Sheet } from '../ui/sheet';

const NAMES: Record<Kind, string> = { character: 'Character', gun: 'Gun', skin: 'Skin' };

export default function ItemScreen() {
  const p = useLocalSearchParams<{ id?: string; kind?: Kind }>(), t = useTheme();
  const { items, saveItem, removeItem } = useStore();
  const old = items.find((i) => i.id === p.id);
  const [kind, setKind] = useState<Kind>(old?.kind ?? p.kind ?? 'character');
  const [name, setName] = useState(old?.name ?? '');
  const [main, setMain] = useState(old?.main ?? !items.some((i) => i.kind === (p.kind ?? 'character') && i.main));
  const [pic, setPic] = useState<{ uri: string; ratio: number } | null>(old ? { uri: imageOf(old), ratio: old.ratio } : null);
  const [ideas, setIdeas] = useState<string[]>([]);
  const [error, setError] = useState(''), [busy, setBusy] = useState('');

  // Many at once: each picture is named from the text in it, and can be renamed later.
  const addMany = async (all: ImagePicker.ImagePickerAsset[]) => {
    const start = Date.now();
    let failed = 0;
    for (const [n, a] of all.entries()) {
      setBusy(`Adding ${n + 1} of ${all.length}`);
      try {
        const found = nameIdeas(await Playtracker.readText(a.uri).catch(() => []))[0], id = String(start + n);
        saveItem({ id, kind, name: found ?? `${NAMES[kind]} ${n + 1}`, file: await keepImage(a.uri, id), ratio: a.width / a.height, main: false, added: start + n });
      } catch { failed++; }
    }
    setBusy('');
    if (failed) setError(`${failed} of ${all.length} pictures could not be added. The rest are in your armory.`);
    else router.back();
  };
  const choose = async () => {
    const r = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ['images'], quality: 0.9, allowsMultipleSelection: !old, selectionLimit: old ? 1 : 40 });
    const a = r.assets?.[0];
    if (!a) return;
    if (r.assets!.length > 1) return addMany(r.assets!);
    setPic({ uri: a.uri, ratio: a.width / a.height }); setError('');
    // Reading the name is a bonus. Typing it always works.
    Playtracker.readText(a.uri).then((l) => setIdeas(nameIdeas(l)), () => setIdeas([]));
  };
  

  const save = async () => {
    if (!pic || !name.trim()) return setError(pic ? 'Give it a name first.' : 'Choose a picture first.');
    try {
      const id = old?.id ?? String(Date.now());
      // A new file name each time, so an old picture is never shown from memory.
      const file = old && pic.uri === imageOf(old) ? old.file : await keepImage(pic.uri, String(Date.now()));
      saveItem({ id, kind, name: name.trim(), file, ratio: pic.ratio, main, added: old?.added ?? Date.now() });
      router.back();
    } catch { setError('That picture could not be saved. Try another one.'); }
  };
  const remove = () => Alert.alert(`Remove ${old!.name}?`, 'It is removed from this app only. Nothing changes in the game.', [
    { text: 'Keep', style: 'cancel' }, { text: 'Remove', style: 'destructive', onPress: () => { removeItem(old!.id); router.back(); } },
  ]);

  if (busy) return <Sheet title={busy}><T color={t.dim}>Reading the name in each picture on this phone.</T></Sheet>;
  return (
    <Sheet title={old ? old.name : 'Add to your armory'}>
      <Row style={{ gap: 8 }}>{KINDS.map((k) => <Chip key={k} title={NAMES[k]} on={k === kind} onPress={() => setKind(k)} />)}</Row>
      {pic && <Image source={pic.uri} style={{ width: '100%', aspectRatio: Math.max(pic.ratio, 0.8), borderRadius: 6, backgroundColor: t.panel }} contentFit="cover" contentPosition="top" />}
      <Button quiet={!!pic} title={pic ? 'Choose another picture' : 'Choose screenshots'} onPress={choose} />
      {!pic && <T color={t.dim}>Pick up to 40 at once. Each one is named from the text in the picture.</T>}
      {pic && <>
      <View style={{ gap: 10 }}>
        <Input label="Name" value={name} onChangeText={setName} placeholder={kind === 'gun' ? 'AK-47' : 'Name in the game'} autoCapitalize="words" maxLength={40} />
        {ideas.length > 0 && <Row style={{ flexWrap: 'wrap', gap: 8 }}>{ideas.map((i) => <Chip key={i} title={i} on={i === name} onPress={() => setName(i)} />)}</Row>}
      </View>
      <Chip title={main ? `This is my main ${NAMES[kind].toLowerCase()}` : `Make this my main ${NAMES[kind].toLowerCase()}`} on={main} onPress={() => setMain(!main)} />
      </>}
      {!!error && <T color={t.bad} accessibilityLiveRegion="polite">{error}</T>}
      {pic && <Button title="Save" onPress={save} />}
      {old && <Button quiet title="Remove" onPress={remove} />}
    </Sheet>
  );
}
