import React from 'react';
import { Image, Modal, Pressable, ScrollView, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import Constants from 'expo-constants';
import { useAuth } from '../lib/auth';
import { PersonAvatar } from './PersonAvatar';
import { useNav } from '../navigation/types';
import { alpha, brand } from '../theme/palette';
import { useTheme } from '../theme/ThemeContext';
import { Icon, IconName } from './Icon';
import { Display, Txt } from './Txt';

type Item = { icon: IconName; label: string; sub?: string; go: (nav: ReturnType<typeof useNav>) => void; highlight?: boolean };

const items: Item[] = [
  { icon: 'information-circle', label: 'About CYC', sub: 'Who we are', go: (n) => n.push('About') },
  { icon: 'musical-notes', label: 'Club anthem', sub: 'Listen and sing along', go: (n) => n.push('Anthem') },
  { icon: 'heart', label: 'Donate', sub: 'Support the mission', go: (n) => n.push('Donate') },
  { icon: 'flag', label: 'Mission & values', go: (n) => n.push('MissionValues') },
  { icon: 'people', label: 'Leadership', go: (n) => n.push('Leadership') },
  { icon: 'calendar', label: 'Events', go: (n) => n.navigate('Tabs', { screen: 'Events' }) },
  { icon: 'school', label: 'Courses & sermons', go: (n) => n.navigate('Tabs', { screen: 'Learn' }) },
  { icon: 'settings', label: 'Settings', go: (n) => n.navigate('Tabs', { screen: 'Profile' }) },
];

/** Side menu opened from the Home header. */
export function AppMenu({ visible, onClose }: { visible: boolean; onClose: () => void }) {
  const { p } = useTheme();
  const nav = useNav();
  const insets = useSafeAreaInsets();
  const { profile, membership, isGuest } = useAuth();
  const name = isGuest ? 'Guest' : profile?.display_name ?? 'CYC member';
  const where = isGuest
    ? 'Browsing as a guest'
    : [membership?.chapter_name ?? 'No chapter yet', membership?.department_name].filter(Boolean).join(' · ');
  const open = (it: Item) => {
    onClose();
    it.go(nav);
  };
  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose}>
      <View style={{ flex: 1, flexDirection: 'row' }}>
        <View style={{ width: '82%', maxWidth: 340, backgroundColor: p.bg }}>
          {/* Red top with crest and the member */}
          <View style={{ backgroundColor: brand.red, paddingTop: insets.top + 18, paddingHorizontal: 20, paddingBottom: 20, overflow: 'hidden' }}>
            <View
              style={{
                position: 'absolute',
                width: 180,
                height: 180,
                borderRadius: 90,
                backgroundColor: brand.gold,
                right: -70,
                top: -60,
                opacity: 0.9,
              }}
            />
            <Image source={require('../../assets/cyc-crest.png')} style={{ width: 58, height: 58 }} />
            <Display size={20} color="#FFFFFF" style={{ marginTop: 12 }}>
              Christ Youth Club
            </Display>
            <Txt size={12} color={alpha('#FFFFFF', 0.85)} style={{ fontStyle: 'italic' }}>
              Working together with Christ
            </Txt>
            <View style={{ flexDirection: 'row', alignItems: 'center', marginTop: 16 }}>
              <View style={{ borderWidth: 2, borderColor: brand.gold, borderRadius: 20 }}>
                <PersonAvatar name={name} uri={profile?.avatar_url} size={36} color={brand.gold} />
              </View>
              <View style={{ marginLeft: 10 }}>
                <Txt size={13.5} weight="bold" color="#FFFFFF">
                  {name}
                </Txt>
                <Txt size={11} color={alpha('#FFFFFF', 0.85)}>
                  {where}
                </Txt>
              </View>
            </View>
          </View>

          <ScrollView contentContainerStyle={{ paddingVertical: 10 }}>
            {items.map((it) => (
              <Pressable
                key={it.label}
                onPress={() => open(it)}
                style={({ pressed }) => ({
                  flexDirection: 'row',
                  alignItems: 'center',
                  marginHorizontal: 12,
                  marginVertical: 2,
                  paddingHorizontal: 10,
                  paddingVertical: 10,
                  borderRadius: 14,
                  backgroundColor: it.highlight ? alpha(brand.gold, 0.18) : pressed ? p.surfaceAlt : 'transparent',
                })}
              >
                <View
                  style={{
                    width: 36,
                    height: 36,
                    borderRadius: 12,
                    backgroundColor: it.highlight ? brand.gold : p.red.soft,
                    alignItems: 'center',
                    justifyContent: 'center',
                  }}
                >
                  <Icon name={it.icon} size={18} color={it.highlight ? '#FFFFFF' : p.red.onSoft} />
                </View>
                <View style={{ flex: 1, marginLeft: 12 }}>
                  <Txt size={14.5} weight="semibold">
                    {it.label}
                  </Txt>
                  {it.sub ? (
                    <Txt size={11.5} color={p.muted}>
                      {it.sub}
                    </Txt>
                  ) : null}
                </View>
                <Icon name="chevron-forward" size={16} color={p.muted} />
              </Pressable>
            ))}
          </ScrollView>
          <Txt size={11} color={p.muted} style={{ textAlign: 'center', paddingBottom: insets.bottom + 14 }}>
            CYC · v{Constants.expoConfig?.version ?? '1.0.0'}
          </Txt>
        </View>
        <Pressable onPress={onClose} style={{ flex: 1, backgroundColor: alpha('#000000', 0.45) }} />
      </View>
    </Modal>
  );
}
