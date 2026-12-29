import { useState } from 'react';
import { View } from 'react-native';
import { router } from 'expo-router';
import { useCareer, useStore, useTheme } from '../../lib/store';
import { byMode, duration, groups, kda, records, week, when, type Match, type Side } from '../../lib/stats';
import { Bar, Button, Chip, Figure, Line, Page, Row, T, useNow } from '../../ui/kit';

const SIDES: Record<Side, string> = { mp: 'Multiplayer', br: 'Battle Royale' };

function Numbers({ title, rows }: { title: string; rows?: [string, string][] }) {
  const t = useTheme();
  if (!rows?.length) return null;
  return (
    <View style={{ gap: 14 }}>
      <T kind="title">{title}</T>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', rowGap: 18 }}>
        {rows.map(([label, value]) => <View key={label} style={{ width: '33.33%', paddingRight: 8 }}><T kind="title" size={29} numberOfLines={1} adjustsFontSizeToFit>{value}</T><T size={14} color={t.dim}>{label}</T></View>)}
      </View>
    </View>
  );
}

function MatchRow({ m }: { m: Match }) {
  const t = useTheme();
  const score = m.team != null && m.foe != null ? `${m.team} to ${m.foe}` : null;
  return (
    <Row style={{ paddingVertical: 12, alignItems: 'flex-start' }}>
      <T kind="strong" color={m.result === 'Won' ? t.accent : t.dim} style={{ width: 46 }}>{m.result ?? 'Played'}</T>
      <View style={{ flex: 1 }}>
        <T kind="strong">{[m.name || 'Match', m.map].filter(Boolean).join(', ')}</T>
        <T size={14} color={t.dim}>{[m.ranked ? 'Ranked' : null, score, m.mvp ? 'MVP' : null, when(m.time)].filter(Boolean).join(', ')}</T>
      </View>
      {!!m.kda && <T kind="strong" style={{ fontVariant: ['tabular-nums'] }}>{m.kda}</T>}
    </Row>
  );
}

export default function Stats() {
  const t = useTheme();
  const { sessions, native: n } = useStore(), career = useCareer();
  const [side, setSide] = useState<Side>(n.mode === 'Battle Royale' || n.mode === 'BR Ranked' ? 'br' : 'mp');
  const now = useNow(n.openStart > 0);
  const all = n.openStart > 0 ? [...sessions, { start: n.openStart, end: now, mode: n.mode }] : sessions;
  const days = week(all, now), max = Math.max(...days.map((d) => d.ms), 1), modes = byMode(all, days[0]!.from).filter((m) => m.ms >= 60_000);
  const total = days.reduce((k, d) => k + d.ms, 0);
  const c = career[side], matches = (career.matches ?? []).filter((m) => m.side === side);
  const best = records(matches);
  const known = c && (c.rank || c.season || c.life || c.guns?.length) || matches.length > 0;

  return (
    <Page gap={32}>
      <View style={{ gap: 10 }}>
        <T kind="display" size={48}>{career.level ? `Level ${career.level}` : 'Stats'}</T>
        {!!career.xpMax && <><Bar part={career.xp! / career.xpMax} /><T size={14} color={t.dim}>{career.xp!.toLocaleString()} of {career.xpMax.toLocaleString()} XP</T></>}
      </View>
      <Row style={{ gap: 8 }}>{(Object.keys(SIDES) as Side[]).map((k) => <Chip key={k} title={SIDES[k]} on={k === side} onPress={() => setSide(k)} />)}</Row>

      {c?.rank && (
        <View style={{ gap: 10, padding: 18, borderRadius: 6, backgroundColor: t.panel }}>
          <T size={14} color={t.dim}>Ranked</T>
          <T kind="display" size={44} color={t.accent}>{c.rank.tier}</T>
          {!!c.rank.max && <><Bar part={c.rank.xp! / c.rank.max} /><T size={14} color={t.dim}>{c.rank.xp!.toLocaleString()} of {c.rank.max.toLocaleString()} rank XP</T></>}
          {!!c.rank.max && <T kind="strong">{(c.rank.max - c.rank.xp!).toLocaleString()} XP to the next step</T>}
          {(c.log?.length ?? 0) > 1 && <Line points={c.log!.map((p) => p.xp)} label={`Rank XP went from ${c.log![0]!.xp} to ${c.log![c.log!.length - 1]!.xp}`} />}
        </View>
      )}
      {!known && (
        <View style={{ gap: 14 }}>
          <T kind="title">Nothing read for {SIDES[side]} yet</T>
          <T color={t.dim}>Open these pages in the game and take a screenshot of each. Your numbers are read from them.</T>
          <T>Ranked{'\n'}Ranked, then Data Details{'\n'}Your profile, then the arrows under your rank{'\n'}Your profile, then History</T>
          <Button title="Add game screenshots" onPress={() => router.push('/learn')} />
        </View>
      )}
      <Numbers title="Ranked this season" rows={c?.season} />
      <Numbers title="All time" rows={c?.life} />
      {!!c?.guns?.length && (
        <View style={{ gap: 14 }}>
          <T kind="title">Guns in ranked</T>
          {c.guns.map((g) => (
            <View key={g.name} style={{ gap: 8, padding: 16, borderRadius: 6, backgroundColor: t.panel }}>
              <T kind="title" size={24}>{g.name}</T>
              <View style={{ flexDirection: 'row', flexWrap: 'wrap', rowGap: 10 }}>{g.stats.map(([l, v]) => <View key={l} style={{ width: '33.33%' }}><T kind="strong">{v}</T><T size={13} color={t.dim}>{l}</T></View>)}</View>
            </View>
          ))}
        </View>
      )}
      {matches.length > 2 && (
        <View style={{ gap: 14 }}>
          <T kind="title">Records</T>
          <Row style={{ alignItems: 'flex-start' }}>
            {!!best.kills && <Figure value={kda(best.kills)!.k} label="Most kills" />}
            {!!best.kd && <Figure value={best.kd.value.toFixed(2)} label="Best K/D" />}
            <Figure value={best.longest} label="Wins in a row" />
          </Row>
        </View>
      )}
      {([['name', 'By match type'], ['map', 'By map']] as const).map(([by, title]) => {
        const rows = groups(matches, by).slice(0, 5);
        return rows.length > 1 && (
          <View key={by} style={{ gap: 12 }}>
            <T kind="title">{title}</T>
            {rows.map((g) => <Row key={g.name}><T kind="strong" style={{ flex: 1 }}>{g.name}</T><T color={t.dim}>{g.won} won, {g.lost} lost</T><T kind="strong" style={{ width: 52, textAlign: 'right' }}>{g.kd ?? ''}</T></Row>)}
            <T size={13} color={t.dim}>The last number is K/D.</T>
          </View>
        );
      })}
      {matches.length > 0 && (
        <View><T kind="title">Matches</T>{matches.slice(0, 20).map((m) => <MatchRow key={m.time} m={m} />)}</View>
      )}

      <View style={{ gap: 18 }}>
        <View><T kind="title">Play time</T><T color={t.dim}>{total ? `${duration(total)} in the last 7 days` : 'Counted from your next game'}</T></View>
        {total > 0 && (
          <Row style={{ alignItems: 'flex-end', gap: 8 }}>
            {days.map((d, i) => (
              <View key={d.from} accessible accessibilityLabel={`${new Date(d.from).toLocaleDateString(undefined, { weekday: 'long' })}, ${duration(d.ms)}`} style={{ flex: 1, gap: 8, alignItems: 'center' }}>
                <View style={{ height: 110, width: '100%', justifyContent: 'flex-end' }}><View style={{ height: Math.max(3, (d.ms / max) * 110), borderRadius: 3, backgroundColor: i === 6 ? t.accent : t.line }} /></View>
                <T size={13} color={i === 6 ? t.text : t.dim}>{new Date(d.from).toLocaleDateString(undefined, { weekday: 'short' })}</T>
              </View>
            ))}
          </Row>
        )}
        {modes.map((m) => <View key={m.mode} style={{ gap: 7 }}><Row style={{ justifyContent: 'space-between' }}><T kind="strong">{m.mode}</T><T color={t.dim}>{duration(m.ms)}</T></Row><Bar part={m.ms / modes[0]!.ms} /></View>)}
      </View>
      <View style={{ gap: 12 }}>
        {!!career.at && <T size={14} color={t.dim}>Last read from the game {when(career.at)}</T>}
        {known && <Button quiet title="Add game screenshots" onPress={() => router.push('/learn')} />}
        <Button quiet title="Ask Activision for your data" onPress={() => router.push('/activision')} />
      </View>
    </Page>
  );
}
