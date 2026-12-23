import { useAudioPlayer, useAudioPlayerStatus } from 'expo-audio';
import * as WebBrowser from 'expo-web-browser';
import React from 'react';
import { Image, Linking, Pressable, Share, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Icon, IconName } from '../components/Icon';
import { PageHeader } from '../components/PageHeader';
import { Screen } from '../components/Screen';
import { Display, Overline, Txt } from '../components/Txt';
import { Card, DecorCircle, GroupedCard, notify, RoundIconButton } from '../components/ui';
import { about, ABOUT, CYC_CONTACT } from '../lib/content';
import { clock } from '../lib/format';
import { useNav } from '../navigation/types';
import { brand, tone as toneOf, ToneKey } from '../theme/palette';
import { useTheme } from '../theme/ThemeContext';

// About content is managed by CYC admins (Admin Portal). Placeholders stay until CYC provides the wording.

function RedHero({ label, title, subtitle, right }: { label: string; title: string; subtitle: string; right?: React.ReactNode }) {
  const nav = useNav();
  const insets = useSafeAreaInsets();
  return (
    <View style={{ backgroundColor: brand.red, paddingTop: insets.top + 8, paddingHorizontal: 16, paddingBottom: 22, overflow: 'hidden' }}>
      <DecorCircle size={170} color={brand.gold} right={-50} top={insets.top + 50} />
      <DecorCircle size={18} color={brand.green} right={110} top={insets.top + 30} />
      <View style={{ flexDirection: 'row' }}>
        <RoundIconButton icon="arrow-back" size={36} background="#FFFFFF" foreground={brand.ink} onPress={() => nav.goBack()} />
        <View style={{ flex: 1 }} />
        {right}
      </View>
      <Overline color="#FFFFFF" style={{ marginTop: 34 }}>
        {label}
      </Overline>
      <Display size={32} color="#FFFFFF" style={{ marginTop: 4, maxWidth: 240 }}>
        {title}
      </Display>
      <Txt size={12.5} color="#FFFFFF" style={{ marginTop: 8, opacity: 0.9, maxWidth: 260 }}>
        {subtitle}
      </Txt>
    </View>
  );
}

export function AboutScreen() {
  const { p } = useTheme();
  const nav = useNav();
  const tiles: { icon: IconName; title: string; sub: string; tone: ToneKey; go: () => void }[] = [
    { icon: 'book', title: 'History', sub: 'How CYC began', tone: 'red', go: () => nav.push('MissionValues') },
    { icon: 'heart-outline', title: 'Vision & focus', sub: 'Where we’re going', tone: 'amber', go: () => nav.push('MissionValues') },
    { icon: 'checkmark', title: 'Core values', sub: 'What we stand for', tone: 'green', go: () => nav.push('MissionValues') },
    { icon: 'people-outline', title: 'Leadership', sub: 'Who leads CYC', tone: 'red', go: () => nav.push('Leadership') },
    { icon: 'business-outline', title: 'Structure', sub: 'How CYC is organised', tone: 'amber', go: () => nav.push('Leadership') },
    { icon: 'musical-notes', title: 'CYC Anthem', sub: 'Lyrics, audio and video', tone: 'green', go: () => nav.push('Anthem') },
  ];
  const rows: [string, string][] = [];
  for (let i = 0; i < tiles.length; i += 2) rows.push([String(i), String(i + 1)]);

  return (
    <Screen edgeToEdge padded={false}>
      <RedHero label="ABOUT" title={about.name} subtitle={about.intro} />
      <View style={{ padding: 16, gap: 10 }}>
        {rows.map(([a, b]) => (
          <View key={a} style={{ flexDirection: 'row', gap: 10 }}>
            {[tiles[Number(a)], tiles[Number(b)]].map((t) => {
              const c = toneOf(p, t.tone);
              return (
                <Pressable key={t.title} onPress={t.go} style={{ flex: 1, backgroundColor: c.soft, borderRadius: 18, padding: 12, minHeight: 104 }}>
                  <View style={{ width: 32, height: 32, borderRadius: 16, backgroundColor: c.strong, alignItems: 'center', justifyContent: 'center' }}>
                    <Icon name={t.icon} size={15} color={c.onStrong} />
                  </View>
                  <View style={{ flex: 1 }} />
                  <Txt size={13.5} weight="bold" color={c.onSoft} style={{ marginTop: 12 }}>
                    {t.title}
                  </Txt>
                  <Txt size={10.5} color={c.onSoft} style={{ opacity: 0.8 }}>
                    {t.sub}
                  </Txt>
                </Pressable>
              );
            })}
          </View>
        ))}
        <GroupedCard>
          {ABOUT.constitutionUrl ? (
            <LinkRow icon="document-text-outline" title="Constitution & guidelines" sub="Opens the PDF" onPress={() => WebBrowser.openBrowserAsync(ABOUT.constitutionUrl!)} />
          ) : null}
          <LinkRow icon="mail-outline" title="Contact CYC" sub={CYC_CONTACT.email} onPress={() => Linking.openURL(`mailto:${CYC_CONTACT.email}`)} />
        </GroupedCard>
      </View>
    </Screen>
  );
}

function LinkRow({ icon, title, sub, onPress }: { icon: IconName; title: string; sub: string; onPress: () => void }) {
  const { p } = useTheme();
  return (
    <Pressable onPress={onPress} style={{ flexDirection: 'row', alignItems: 'center', padding: 14 }}>
      <Icon name={icon} size={18} color={p.text} />
      <View style={{ flex: 1, marginLeft: 12 }}>
        <Txt size={13.5} weight="semibold">
          {title}
        </Txt>
        <Txt size={11} color={p.muted}>
          {sub}
        </Txt>
      </View>
      <Icon name="chevron-forward" size={17} color={p.muted} />
    </Pressable>
  );
}

export function MissionValuesScreen() {
  const { p } = useTheme();
  return (
    <Screen>
      <PageHeader title="Vision & values" />
      <View style={{ backgroundColor: p.red.soft, borderRadius: 18, padding: 16 }}>
        <Overline color={p.red.onSoft}>OUR VISION</Overline>
        <Display size={17} color={p.red.onSoft} style={{ marginTop: 6 }}>
          {about.vision}
        </Display>
      </View>
      <View style={{ backgroundColor: p.amber.soft, borderRadius: 18, padding: 16, marginTop: 10 }}>
        <Overline color={p.amber.onSoft}>FUTURE ASPIRATION</Overline>
        <Display size={17} color={p.amber.onSoft} style={{ marginTop: 6 }}>
          {about.futureAspiration}
        </Display>
      </View>
      <View style={{ backgroundColor: p.green.soft, borderRadius: 18, padding: 16, marginTop: 10 }}>
        <Overline color={p.green.onSoft}>OUR FOCUS</Overline>
        <Display size={17} color={p.green.onSoft} style={{ marginTop: 6 }}>
          {about.focus.title}
        </Display>
        <Txt size={13} color={p.green.onSoft} style={{ marginTop: 6 }}>
          {about.focus.intro}
        </Txt>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginTop: 10 }}>
          {about.focus.areas.map((area) => (
            <View key={area} style={{ backgroundColor: p.surface, borderRadius: 999, paddingVertical: 6, paddingHorizontal: 10 }}>
              <Txt size={11.5} weight="semibold" color={p.green.onSoft}>
                {area}
              </Txt>
            </View>
          ))}
        </View>
      </View>
      <Display size={18} style={{ marginTop: 22, marginBottom: 10 }}>
        Core values
      </Display>
      {about.values.map((v, i) => (
        <Card key={i} padding={12} style={{ marginBottom: 8 }}>
          <View style={{ flexDirection: 'row', alignItems: 'center' }}>
            <View style={{ width: 26, height: 26, borderRadius: 13, backgroundColor: p.green.soft, alignItems: 'center', justifyContent: 'center' }}>
              <Txt size={12} weight="bold" color={p.green.onSoft}>
                {i + 1}
              </Txt>
            </View>
            <View style={{ marginLeft: 12, flex: 1 }}>
              <Txt size={13.5} weight="bold">
                {v}
              </Txt>
              <Txt size={11} color={p.muted}>
                {about.valueDetails[i].text}
              </Txt>
            </View>
          </View>
        </Card>
      ))}
    </Screen>
  );
}

export function LeadershipScreen() {
  return (
    <Screen edgeToEdge padded={false}>
      <RedHero label="LEADERSHIP" title="Who leads CYC" subtitle="The trustees, coordinators and executives serving CYC around the world." />
      <View style={{ padding: 16 }}>
        <SectionTitle icon="ribbon" title="Board of Trustees" count={ABOUT.leaders.length} tone="red" />
        <PeopleGrid tone="red" people={ABOUT.leaders.map((l) => ({ name: l.name, sub: l.role, photo: l.photo }))} />

        <SectionTitle icon="location" title="Chapter coordinators" count={ABOUT.coordinators.length} tone="amber" />
        <PeopleGrid tone="amber" people={ABOUT.coordinators.map((c) => ({ name: c.name, sub: c.chapter, photo: c.photo }))} />

        <SectionTitle icon="star" title="Executives" count={ABOUT.executives.length} tone="green" />
        <PeopleGrid tone="green" people={ABOUT.executives.map((e) => ({ name: e.name, sub: e.role, photo: e.photo }))} />
      </View>
    </Screen>
  );
}

function SectionTitle({ icon, title, count, tone }: { icon: IconName; title: string; count: number; tone: ToneKey }) {
  const { p } = useTheme();
  const c = toneOf(p, tone);
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', marginTop: 18, marginBottom: 12 }}>
      <View style={{ width: 4, height: 26, borderRadius: 2, backgroundColor: c.strong, marginRight: 10 }} />
      <View style={{ width: 30, height: 30, borderRadius: 15, backgroundColor: c.soft, alignItems: 'center', justifyContent: 'center' }}>
        <Icon name={icon} size={15} color={c.onSoft} />
      </View>
      <Display size={18} style={{ marginLeft: 10, flex: 1 }}>
        {title}
      </Display>
      <View style={{ backgroundColor: c.soft, borderRadius: 999, paddingHorizontal: 10, paddingVertical: 3 }}>
        <Txt size={11} weight="bold" color={c.onSoft}>
          {count}
        </Txt>
      </View>
    </View>
  );
}

function PeopleGrid({ people, tone }: { people: { name: string; sub: string; photo: number | null }[]; tone: ToneKey }) {
  const { p } = useTheme();
  const c = toneOf(p, tone);
  return (
    <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 10 }}>
      {people.map((person, i) => (
        <View
          key={i}
          style={{
            width: '48%',
            backgroundColor: p.surface,
            borderRadius: 20,
            borderWidth: 1,
            borderColor: p.border,
            overflow: 'hidden',
            alignItems: 'center',
            paddingBottom: 14,
          }}
        >
          <View style={{ alignSelf: 'stretch', height: 46, backgroundColor: c.strong, overflow: 'hidden' }}>
            <DecorCircle size={70} color={brand.gold} top={-30} right={-20} />
          </View>
          <View style={{ marginTop: -36, width: 76, height: 76, borderRadius: 38, borderWidth: 3, borderColor: brand.gold, backgroundColor: p.surface, alignItems: 'center', justifyContent: 'center', overflow: 'hidden' }}>
            {person.photo
              ? React.createElement(Image, { source: person.photo, style: { width: 70, height: 70, borderRadius: 35 } })
              : <Icon name="person" size={32} color={c.onSoft} />}
          </View>
          <Txt size={13.5} weight="bold" numberOfLines={2} style={{ marginTop: 8, textAlign: 'center', paddingHorizontal: 8 }}>
            {person.name}
          </Txt>
          <View style={{ marginTop: 6, backgroundColor: c.soft, borderRadius: 999, paddingHorizontal: 10, paddingVertical: 4 }}>
            <Txt size={10.5} weight="semibold" color={c.onSoft}>
              {person.sub}
            </Txt>
          </View>
        </View>
      ))}
    </View>
  );
}

export function AnthemScreen() {
  const { p } = useTheme();
  const a = about.anthem;
  const source = a.audioUrl ? { uri: a.audioUrl } : a.audio;
  const player = useAudioPlayer(source, { updateInterval: 500 });
  const status = useAudioPlayerStatus(player);
  const frac = status.duration ? status.currentTime / status.duration : 0;
  const toggle = () => {
    if (!source) return notify('Recording coming soon', 'The anthem recording will be added here.');
    if (status.playing) player.pause();
    else {
      if (status.duration && status.currentTime >= status.duration - 0.5) void player.seekTo(0);
      player.play();
    }
  };
  return (
    <Screen edgeToEdge padded={false}>
      <RedHero
        label="CYC ANTHEM"
        title={a.title}
        subtitle={a.by}
        right={
          <RoundIconButton
            icon="share-social-outline"
            size={36}
            background="#FFFFFF"
            foreground={brand.ink}
            onPress={() => Share.share({ message: `${a.title}: the Christ Youth Club anthem.${a.videoUrl ? ` ${a.videoUrl}` : ''}` })}
          />
        }
      />
      <View style={{ padding: 16 }}>
        <Card>
          <View style={{ flexDirection: 'row', alignItems: 'center', height: 12 }}>
            <View style={{ flex: Math.max(frac, 0.001), height: 3, borderRadius: 2, backgroundColor: p.primary }} />
            <View style={{ width: 12, height: 12, borderRadius: 6, backgroundColor: p.primary }} />
            <View style={{ flex: Math.max(1 - frac, 0.001), height: 3, borderRadius: 2, backgroundColor: p.border }} />
          </View>
          <View style={{ flexDirection: 'row', justifyContent: 'space-between', marginTop: 6 }}>
            <Txt size={10.5} color={p.muted}>
              {clock(status.currentTime)}
            </Txt>
            <Txt size={10.5} color={p.muted}>
              {status.duration ? clock(status.duration) : '—'}
            </Txt>
          </View>
          <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 28, marginTop: 6 }}>
            <Pressable onPress={() => void player.seekTo(0)} hitSlop={10} accessibilityLabel="Start again">
              <Icon name="play-skip-back" size={20} color={p.text} />
            </Pressable>
            <Pressable
              onPress={toggle}
              accessibilityLabel={status.playing ? 'Pause anthem' : 'Play anthem'}
              style={{ width: 50, height: 50, borderRadius: 25, backgroundColor: p.primary, alignItems: 'center', justifyContent: 'center' }}
            >
              <Icon name={status.playing ? 'pause' : 'play'} size={22} color={p.onPrimary} />
            </Pressable>
            <Pressable
              onPress={() => (a.videoUrl ? WebBrowser.openBrowserAsync(a.videoUrl) : notify('Video coming soon', 'The anthem video will be added here.'))}
              hitSlop={10}
              accessibilityLabel="Watch the anthem video"
            >
              <Icon name="videocam-outline" size={20} color={p.text} />
            </Pressable>
          </View>
        </Card>

        <Display size={18} style={{ marginTop: 20, marginBottom: 8 }}>
          Lyrics
        </Display>
        {a.verses.map((v, vi) => {
          const chorus = v.label === 'CHORUS' || v.label === 'FINAL CHORUS';
          return (
            <View key={`${v.label}-${vi}`} style={{ backgroundColor: chorus ? p.red.soft : 'transparent', borderRadius: 12, padding: chorus ? 12 : 0, marginBottom: 14 }}>
              <Overline color={chorus ? p.red.onSoft : p.muted} style={{ marginBottom: 4 }}>
                {v.label}
              </Overline>
              {v.lines.map((l, i) => {
                const backing = l.startsWith('(');
                return (
                  <Txt
                    key={i}
                    size={13}
                    color={chorus ? p.red.onSoft : p.text}
                    style={backing ? { fontStyle: 'italic', opacity: 0.75 } : undefined}
                  >
                    {l}
                  </Txt>
                );
              })}
            </View>
          );
        })}
      </View>
    </Screen>
  );
}