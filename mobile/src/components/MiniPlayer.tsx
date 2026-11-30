import React from 'react';
import { Pressable, View } from 'react-native';

import { usePlayer } from '../lib/player';
import { useNav } from '../navigation/types';
import { useTheme } from '../theme/ThemeContext';
import { Icon } from './Icon';
import { Txt } from './Txt';

/** Bar for the sermon that's playing. Hidden when nothing is. */
export function MiniPlayer({ bottom = 16 }: { bottom?: number }) {
  const { p } = useTheme();
  const nav = useNav();
  const player = usePlayer();
  const t = player.track;
  if (!t) return null;
  const pct = player.duration ? Math.min(1, player.position / player.duration) : 0;
  return (
    <Pressable
      onPress={() => nav.push('SermonPlayer', { sermonId: t.id })}
      accessibilityLabel={`Now playing: ${t.title}`}
      style={{
        position: 'absolute',
        left: 12,
        right: 12,
        bottom,
        flexDirection: 'row',
        alignItems: 'center',
        backgroundColor: p.surfaceAlt,
        borderRadius: 14,
        padding: 8,
        overflow: 'hidden',
      }}
    >
      <View style={{ width: 36, height: 36, borderRadius: 9, backgroundColor: p.red.strong, alignItems: 'center', justifyContent: 'center' }}>
        <Icon name="headset-outline" size={18} color={p.red.onStrong} />
      </View>
      <View style={{ flex: 1, marginLeft: 10 }}>
        <Txt size={13} weight="semibold" numberOfLines={1}>
          {t.title}
        </Txt>
        <Txt size={11} color={p.muted} numberOfLines={1}>
          {t.author_name ?? 'CYC'}
        </Txt>
      </View>
      <Pressable hitSlop={10} onPress={player.toggle} style={{ padding: 6 }} accessibilityLabel={player.playing ? 'Pause' : 'Play'}>
        <Icon name={player.playing ? 'pause' : 'play'} size={20} color={p.text} />
      </Pressable>
      <Pressable hitSlop={10} onPress={player.stop} style={{ padding: 6 }} accessibilityLabel="Stop">
        <Icon name="close" size={18} color={p.muted} />
      </Pressable>
      <View style={{ position: 'absolute', left: 0, bottom: 0, height: 3, width: `${pct * 100}%`, backgroundColor: p.primary }} />
    </Pressable>
  );
}
