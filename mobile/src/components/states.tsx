import React, { useEffect, useState } from 'react';
import { Animated, Pressable, View, ViewStyle } from 'react-native';

import { useTheme } from '../theme/ThemeContext';
import { brand, tone as toneOf, ToneKey } from '../theme/palette';
import { Icon, IconName } from './Icon';
import { Display, Txt } from './Txt';
import { OutlineButton, PrimaryButton } from './ui';

/** Big round icon with a small accent dot (empty / error / success states). */
export function StateIcon({
  icon,
  tone,
  size = 96,
  dot = brand.red,
}: {
  icon: IconName;
  tone: ToneKey;
  size?: number;
  dot?: string;
}) {
  const { p } = useTheme();
  const t = toneOf(p, tone);
  return (
    <View style={{ width: size, height: size }}>
      <View
        style={{
          width: size,
          height: size,
          borderRadius: size / 2,
          backgroundColor: t.soft,
          alignItems: 'center',
          justifyContent: 'center',
        }}
      >
        <Icon name={icon} size={size * 0.4} color={t.strong} />
      </View>
      <View
        style={{
          position: 'absolute',
          top: size * 0.04,
          right: size * 0.06,
          width: size * 0.15,
          height: size * 0.15,
          borderRadius: size,
          backgroundColor: dot,
        }}
      />
    </View>
  );
}

type EmptyStateProps = {
  icon: IconName;
  tone: ToneKey;
  dot?: string;
  title: string;
  body: string;
  primary?: { label: string; icon?: IconName; onPress: () => void };
  secondary?: { label: string; onPress: () => void };
  link?: { label: string; onPress: () => void };
  footnote?: string;
  style?: ViewStyle;
};

/** Centered icon + title + body + buttons (no results, all caught up, error...). */
export function EmptyState({ icon, tone, dot, title, body, primary, secondary, link, footnote, style }: EmptyStateProps) {
  const { p } = useTheme();
  return (
    <View style={[{ alignItems: 'center', paddingHorizontal: 12, paddingVertical: 28 }, style]}>
      <StateIcon icon={icon} tone={tone} dot={dot} />
      <Display size={21} style={{ marginTop: 20, textAlign: 'center' }}>
        {title}
      </Display>
      <Txt size={13} color={p.muted} style={{ textAlign: 'center', marginTop: 8, lineHeight: 19 }}>
        {body}
      </Txt>
      {primary ? (
        <PrimaryButton label={primary.label} icon={primary.icon} height={42} onPress={primary.onPress} style={{ marginTop: 18 }} />
      ) : null}
      {secondary ? (
        <OutlineButton label={secondary.label} height={42} onPress={secondary.onPress} style={{ marginTop: 18 }} foreground={p.link} />
      ) : null}
      {link ? (
        <Pressable onPress={link.onPress} style={{ marginTop: 14 }}>
          <Txt size={12} weight="semibold" color={p.link} style={{ textDecorationLine: 'underline' }}>
            {link.label}
          </Txt>
        </Pressable>
      ) : null}
      {footnote ? (
        <Txt size={10.5} color={p.muted} style={{ marginTop: 10 }}>
          {footnote}
        </Txt>
      ) : null}
    </View>
  );
}

/** Pulsing grey block for loading skeletons. */
export function Skeleton({ style }: { style: ViewStyle }) {
  const { p, isDark } = useTheme();
  const [v] = useState(() => new Animated.Value(0.6));
  useEffect(() => {
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(v, { toValue: 1, duration: 650, useNativeDriver: true }),
        Animated.timing(v, { toValue: 0.6, duration: 650, useNativeDriver: true }),
      ]),
    );
    loop.start();
    return () => loop.stop();
  }, [v]);
  return (
    <Animated.View
      style={[{ backgroundColor: isDark ? p.surfaceAlt : '#E7E3DC', borderRadius: 14, opacity: v }, style]}
    />
  );
}

/** "Available offline" green tag. */
export function OfflineTag({ label = 'Available offline' }: { label?: string }) {
  const { p, isDark } = useTheme();
  const fg = isDark ? p.green.strong : p.green.onSoft;
  return (
    <View
      style={{
        alignSelf: 'flex-start',
        flexDirection: 'row',
        alignItems: 'center',
        backgroundColor: p.green.soft,
        borderRadius: 10,
        paddingHorizontal: 7,
        paddingVertical: 2,
        marginTop: 4,
      }}
    >
      <Icon name="checkmark" size={11} color={fg} />
      <Txt size={10} weight="semibold" color={fg} style={{ marginLeft: 3 }}>
        {label}
      </Txt>
    </View>
  );
}
