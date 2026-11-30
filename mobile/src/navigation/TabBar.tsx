import React from 'react';
import { Pressable, View } from 'react-native';
import type { BottomTabBarProps } from '@react-navigation/bottom-tabs';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Icon, IconName } from '../components/Icon';
import { Txt } from '../components/Txt';
import { useTheme } from '../theme/ThemeContext';

const ICONS: Record<string, [IconName, IconName]> = {
  Home: ['home-outline', 'home'],
  Learn: ['school-outline', 'school'],
  Community: ['people-outline', 'people'],
  Events: ['calendar-outline', 'calendar'],
  Donate: ['heart-outline', 'heart'],
  Profile: ['person-outline', 'person'],
};

/** Tabs that still exist (other screens link to them) but are not shown in the bottom bar.
 *  Events is opened from the ☰ menu on Home instead. */
const HIDDEN = ['Events'];

/** Bottom tabs with the gold pill behind the active icon. */
export function TabBar({ state, navigation }: BottomTabBarProps) {
  const { p } = useTheme();
  const insets = useSafeAreaInsets();
  return (
    <View
      style={{
        flexDirection: 'row',
        backgroundColor: p.bg,
        borderTopWidth: 1,
        borderTopColor: p.border,
        paddingTop: 8,
        paddingBottom: Math.max(insets.bottom, 10),
      }}
    >
      {state.routes.map((route, index) => {
        if (HIDDEN.includes(route.name)) return null;
        const active = state.index === index;
        const [outline, filled] = ICONS[route.name] ?? ['ellipse-outline', 'ellipse'];
        const onPress = () => {
          const event = navigation.emit({ type: 'tabPress', target: route.key, canPreventDefault: true });
          if (!active && !event.defaultPrevented) navigation.navigate(route.name);
        };
        return (
          <Pressable key={route.key} onPress={onPress} style={{ flex: 1, alignItems: 'center' }}>
            <View
              style={{
                width: 50,
                height: 28,
                borderRadius: 16,
                alignItems: 'center',
                justifyContent: 'center',
                backgroundColor: active ? p.amber.soft : 'transparent',
              }}
            >
              <Icon name={active ? filled : outline} size={20} color={active ? p.amber.onSoft : p.text} />
            </View>
            <Txt
              size={10.5}
              weight={active ? 'bold' : 'medium'}
              color={active ? p.text : p.muted}
              style={{ marginTop: 3 }}
            >
              {route.name}
            </Txt>
          </Pressable>
        );
      })}
    </View>
  );
}
