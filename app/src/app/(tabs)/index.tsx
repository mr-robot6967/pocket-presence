import { useState } from 'react';
import { View } from 'react-native';
import { Image } from 'expo-image';
import { LinearGradient } from 'expo-linear-gradient';
import { router } from 'expo-router';
import { ShareNetworkIcon } from 'phosphor-react-native';
import Playtracker from '../../../modules/playtracker';
import { imageOf, MODES, useCareer, useStore, useTheme } from '../../lib/store';
import { clock, lastSession, sum, when } from '../../lib/stats';
import { Bar, Button, Chip, Figure, Page, Row, T, Tap, useNow } from '../../ui/kit';

export default function Live() {
  const t = useTheme(), { native: n, game, items, refresh } = useStore(), career = useCareer();
  const playing = n.playStart > 0, now = useNow(playing), [picking, setPicking] = useState(false);
  const hero = items.find((i) => i.main && i.kind === 'character');
  const ready = n.enabled && n.canSeeUsage;
  const matches = career.matches ?? [], recent = sum(lastSession(matches)), last = matches[0];
  const pick = (f: () => void) => { f(); setTimeout(refresh, 300); };
  const say = !game ? 'Call of Duty: Mobile is not on this phone'
    : !ready ? 'Finish setup and this fills itself in'
    : !playing ? (career.level ? `Level ${career.level}` : 'Ready when you are')
    : !n.linked ? 'Link Discord to show this to friends' : n.problem ?? 'Friends can see this on Discord';

  return (
    <Page>
      {hero && (
        <View style={{ height: 300, marginHorizontal: -20, marginTop: -16 }}>
          <Image source={imageOf(hero)} style={{ flex: 1 }} contentFit="cover" contentPosition="top" transition={250} accessibilityLabel={hero.name} />
          <LinearGradient colors={['transparent', t.bg]} locations={[0.4, 1]} style={{ position: 'absolute', inset: 0 }} />
        </View>
      )}
      <View style={{ gap: 4, marginTop: hero ? -90 : 0 }}>
        <T kind="display">{playing ? n.mode ?? 'Playing now' : career.player ?? 'Loadout'}</T>
        {playing && !!n.playing && <T kind="title">{n.playing}</T>}
        {playing && <T kind="title" color={t.accent} style={{ fontVariant: ['tabular-nums'] }}>{clock(now - n.playStart)}</T>}
        <T color={playing && n.linked && n.problem ? t.bad : t.dim} accessibilityLiveRegion="polite">{say}</T>
      </View>

      {game && !ready && <Button title="Finish setup" onPress={() => router.navigate('/setup')} />}
      {game && ready && (
        <View style={{ gap: 10 }}>
          {!playing && <Button title="Play" onPress={() => Playtracker.play()} />}
          <Button quiet title="Add game screenshots" onPress={() => router.push('/learn')} />
          {n.readShots && <T color={t.dim} size={15}>Screenshots you take while playing are added by themselves.</T>}
        </View>
      )}

      {playing && (picking || !n.mode ? (
        <View style={{ gap: 12 }}>
          <T kind="title">What are you playing?</T>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>{MODES.map((m) => <Chip key={m} title={m} on={n.mode === m} onPress={() => { pick(() => Playtracker.setMode(m)); setPicking(false); }} />)}</View>
          <T kind="title" size={22}>Squad size</T>
          <Row style={{ gap: 6 }}>
            {[0, 1, 2, 3, 4, 5].map((k) => (
              <Tap key={k} label={k ? `${k} in squad` : 'Hide squad size'} selected={n.squad === k} onPress={() => pick(() => Playtracker.setSquad(k))}
                style={{ flex: 1, minHeight: 48, borderRadius: 6, alignItems: 'center', justifyContent: 'center', backgroundColor: n.squad === k ? t.text : t.raised }}>
                <T kind="strong" color={n.squad === k ? t.bg : t.text} size={k ? 18 : 14}>{k || 'Hide'}</T>
              </Tap>
            ))}
          </Row>
        </View>
      ) : <Button quiet title="Change mode or squad" onPress={() => setPicking(true)} />)}

      {(career.mp?.rank || career.br?.rank) && (
        <Row style={{ alignItems: 'stretch' }}>
          {(['mp', 'br'] as const).map((k) => { const r = career[k]?.rank; return r && (
            <Tap key={k} onPress={() => router.navigate('/stats')} style={{ flex: 1, padding: 16, borderRadius: 6, backgroundColor: t.panel, gap: 8 }}>
              <T size={14} color={t.dim}>{k === 'mp' ? 'Multiplayer' : 'Battle Royale'}</T>
              <T kind="title" color={t.accent}>{r.tier}</T>
              {!!r.max && <><Bar part={r.xp! / r.max} /><T size={14} color={t.dim}>{(r.max - r.xp!).toLocaleString()} XP to go</T></>}
            </Tap>
          ); })}
        </Row>
      )}

      {last && (
        <View style={{ gap: 16 }}>
          <Row style={{ justifyContent: 'space-between' }}>
            <View><T kind="title">Last session</T><T color={t.dim} size={15}>{when(last.time)}</T></View>
            <Tap label="Share this session" onPress={() => router.push('/share')} style={{ width: 48, height: 48, borderRadius: 6, backgroundColor: t.raised, alignItems: 'center', justifyContent: 'center' }}><ShareNetworkIcon size={22} color={t.text} /></Tap>
          </Row>
          <Row style={{ alignItems: 'flex-start' }}>
            <Figure value={`${recent.won} / ${recent.lost}`} label="Won / lost" /><Figure value={recent.kd ?? '-'} label="K/D" /><Figure value={recent.kills} label="Kills" />
          </Row>
          <T>{['Last match:', last.result?.toLowerCase(), last.name, last.map && `on ${last.map}`, last.team != null && last.foe != null && `${last.team} to ${last.foe}`].filter(Boolean).join(' ')}</T>
        </View>
      )}
      {!hero && <Button quiet title="Add your main character" onPress={() => router.push({ pathname: '/item', params: { kind: 'character' } })} />}
    </Page>
  );
}
