import React from 'react';
import { Pressable, View } from 'react-native';

import { useNav } from '../navigation/types';
import { useTheme } from '../theme/ThemeContext';
import { Icon, IconName } from './Icon';
import { Display, Txt } from './Txt';

type Props = {
  title: string;
  subtitle?: string;
  right?: React.ReactNode;
  onBack?: () => void;
  backIcon?: IconName;
};

/** "← Title" header used on every inner page. */
export function PageHeader({ title, subtitle, right, onBack, backIcon = 'arrow-back' }: Props) {
  const { p } = useTheme();
  const nav = useNav();
  return (
    <View style={{ paddingTop: 6, paddingBottom: subtitle ? 12 : 16 }}>
      <View style={{ flexDirection: 'row', alignItems: 'center' }}>
        <Pressable hitSlop={12} onPress={onBack ?? (() => nav.goBack())} style={{ paddingRight: 12 }}>
          <Icon name={backIcon} size={22} color={p.text} />
        </Pressable>
        <Display size={22} style={{ flex: 1 }} numberOfLines={1}>
          {title}
        </Display>
        {right}
      </View>
      {subtitle ? (
        <Txt size={12.5} color={p.muted} style={{ marginTop: 8, lineHeight: 18 }}>
          {subtitle}
        </Txt>
      ) : null}
    </View>
  );
}
