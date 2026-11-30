import React, { useState } from 'react';
import { Pressable, View } from 'react-native';

import type { CycEvent, Sermon } from '../data/models';
import { useAccountGate } from './AccountGate';
import { api } from '../lib/api';
import { useNav } from '../navigation/types';
import { useTheme } from '../theme/ThemeContext';
import { tone as toneOf, ToneKey } from '../theme/palette';
import { Icon, IconName } from './Icon';
import { Overline, Txt } from './Txt';
import { Card, DateBadge, IconTile, MetaLine } from './ui';

/** One row in "Latest sermons" / "Up next". */
export function SermonTile({ sermon }: { sermon: Sermon }) {
  const { p } = useTheme();
  const nav = useNav();
  const requireAccount = useAccountGate();
  const [saved, setSaved] = useState(sermon.bookmarked);
  const toggleSaved = async () => {
    if (!requireAccount({ title: 'Save sermons', text: 'Create a free account to keep sermons and listen later.' })) return;
    const next = !saved;
    setSaved(next);
    try {
      await api(`/resources/${sermon.id}/bookmark`, { method: next ? 'PUT' : 'DELETE' });
    } catch {
      setSaved(!next);
    }
  };
  const isAudio = sermon.type === 'audio';
  return (
    <Card
      padding={10}
      style={{ marginBottom: 10 }}
      onPress={() => nav.push('SermonPlayer', { sermonId: sermon.id })}
    >
      <View style={{ flexDirection: 'row', alignItems: 'center' }}>
        <IconTile icon={sermon.resource.kind === 'document' ? 'document-text-outline' : isAudio ? 'headset-outline' : 'videocam-outline'} />
        <View style={{ flex: 1, marginLeft: 12 }}>
          <Overline color={p.link}>
            {sermon.resource.kind === 'document' ? 'DOCUMENT' : isAudio ? 'AUDIO' : 'VIDEO'} · {sermon.duration.toUpperCase()}
          </Overline>
          <Txt size={15} weight="bold" numberOfLines={1} style={{ marginTop: 2 }}>
            {sermon.title}
          </Txt>
          <Txt size={11.5} color={p.muted} numberOfLines={1}>
            {sermon.speaker} · {sermon.date}
          </Txt>
        </View>
        <Pressable hitSlop={10} onPress={toggleSaved} accessibilityLabel={saved ? 'Remove from saved' : 'Save'} style={{ padding: 6 }}>
          <Icon name={saved ? 'bookmark' : 'bookmark-outline'} size={20} color={saved ? p.link : p.text} />
        </Pressable>
      </View>
    </Card>
  );
}

/** One event row (Events tab, Chapter page). */
export function EventRow({ event, right }: { event: CycEvent; right?: React.ReactNode }) {
  const nav = useNav();
  return (
    <Card padding={12} style={{ marginBottom: 10 }} onPress={() => nav.push('EventDetail', { eventId: event.id })}>
      <View style={{ flexDirection: 'row', alignItems: 'center' }}>
        <DateBadge month={event.month} day={event.day} tone={event.tone} />
        <View style={{ flex: 1, marginLeft: 12 }}>
          <Txt size={15} weight="bold" numberOfLines={1}>
            {event.title}
          </Txt>
          <View style={{ marginTop: 4 }}>
            <MetaLine icon="time-outline" text={event.weekdayTime} />
          </View>
          <View style={{ marginTop: 2 }}>
            <MetaLine icon={event.online ? 'videocam-outline' : 'location-outline'} text={event.place} />
          </View>
        </View>
        {right ? <View style={{ marginLeft: 8 }}>{right}</View> : null}
      </View>
    </Card>
  );
}

type SettingsRowProps = {
  icon: IconName;
  label: string;
  value?: string;
  onPress?: () => void;
  color?: string;
  chevron?: boolean;
};

/** Arrow row used in settings / support / contact lists. */
export function SettingsRow({ icon, label, value, onPress, color, chevron = true }: SettingsRowProps) {
  const { p } = useTheme();
  const c = color ?? p.text;
  return (
    <Pressable
      onPress={onPress}
      disabled={!onPress}
      style={({ pressed }) => ({
        flexDirection: 'row',
        alignItems: 'center',
        paddingHorizontal: 16,
        paddingVertical: 15,
        opacity: pressed ? 0.7 : 1,
      })}
    >
      <Icon name={icon} size={20} color={c} />
      <Txt size={14} weight="medium" color={c} style={{ flex: 1, marginLeft: 14 }} numberOfLines={1}>
        {label}
      </Txt>
      {value ? (
        <Txt size={12.5} color={p.muted}>
          {value}
        </Txt>
      ) : null}
      {chevron && (
        <View style={{ marginLeft: 6 }}>
          <Icon name="chevron-forward" size={18} color={p.muted} />
        </View>
      )}
    </Pressable>
  );
}

type BrowseTileProps = {
  icon: IconName;
  title: string;
  subtitle: string;
  tone: ToneKey;
  tinted?: boolean;
  onPress?: () => void;
};

/** 2x2 grid tile (Learn "Browse", Community "Explore"). */
export function BrowseTile({ icon, title, subtitle, tone, tinted = true, onPress }: BrowseTileProps) {
  const { p, isDark } = useTheme();
  const t = toneOf(p, tone);
  const neutral = tone === 'neutral';
  const bg = tinted && !neutral ? t.soft : neutral && tinted ? p.surfaceAlt : p.surface;
  const fg = tinted && !neutral ? t.onSoft : p.text;

  let circleBg: string;
  let circleFg: string;
  if (neutral) {
    circleBg = p.neutral.strong;
    circleFg = p.neutral.onStrong;
  } else if (tinted) {
    circleBg = t.strong;
    circleFg = t.onStrong;
  } else {
    circleBg = t.soft;
    circleFg = isDark ? t.onSoft : t.strong;
  }

  return (
    <Card
      color={bg}
      bordered={!tinted || neutral}
      onPress={onPress}
      style={{ flex: 1, minHeight: 132 }}
    >
      <View
        style={{
          width: 38,
          height: 38,
          borderRadius: 19,
          backgroundColor: circleBg,
          alignItems: 'center',
          justifyContent: 'center',
        }}
      >
        <Icon name={icon} size={19} color={circleFg} />
      </View>
      <View style={{ flex: 1 }} />
      <Txt size={15} weight="bold" color={fg} style={{ marginTop: 16 }}>
        {title}
      </Txt>
      <Txt size={11} color={fg} numberOfLines={2} style={{ opacity: 0.75, marginTop: 2 }}>
        {subtitle}
      </Txt>
    </Card>
  );
}

/** Lays out children as a 2-column grid. */
export function Grid2({ children, gap = 10 }: { children: React.ReactNode; gap?: number }) {
  const items = React.Children.toArray(children);
  const rows: React.ReactNode[][] = [];
  for (let i = 0; i < items.length; i += 2) rows.push(items.slice(i, i + 2));
  return (
    <View style={{ gap }}>
      {rows.map((row, r) => (
        <View key={r} style={{ flexDirection: 'row', gap }}>
          {row}
          {row.length === 1 && <View style={{ flex: 1 }} />}
        </View>
      ))}
    </View>
  );
}
