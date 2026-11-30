import React from 'react';
import { Image, View } from 'react-native';

import { brand } from '../theme/palette';
import { Txt } from './Txt';

const COLORS = [brand.red, '#1D4E89', '#2E6A34', '#6B4E00', '#7A2E8E', '#0E6B6B'];

/** Same colour for the same name every time. */
export function colorFor(name: string) {
  let h = 0;
  for (let i = 0; i < name.length; i++) h = (h * 31 + name.charCodeAt(i)) | 0;
  return COLORS[Math.abs(h) % COLORS.length];
}

/** A member's photo, or their first initial on a coloured circle. */
export function PersonAvatar({ name, uri, size = 40, color }: { name: string; uri?: string | null; size?: number; color?: string }) {
  if (uri) {
    return <Image source={{ uri }} accessibilityLabel={name} style={{ width: size, height: size, borderRadius: size / 2, backgroundColor: '#ddd' }} />;
  }
  return (
    <View
      accessibilityLabel={name}
      style={{ width: size, height: size, borderRadius: size / 2, backgroundColor: color ?? colorFor(name), alignItems: 'center', justifyContent: 'center' }}
    >
      <Txt size={size * 0.42} weight="bold" color="#FFFFFF">
        {(name.trim()[0] ?? '?').toUpperCase()}
      </Txt>
    </View>
  );
}
