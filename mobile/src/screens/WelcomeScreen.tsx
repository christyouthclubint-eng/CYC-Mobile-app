import React from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { StatusBar } from 'expo-status-bar';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Icon, IconName } from '../components/Icon';
import { Display, Txt } from '../components/Txt';
import { useAuth } from '../lib/auth';
import { useNav } from '../navigation/types';
import { alpha, brand } from '../theme/palette';

export default function WelcomeScreen() {
  const nav = useNav();
  const insets = useSafeAreaInsets();
  const { continueAsGuest } = useAuth();

  return (
    <View style={styles.root}>
      <StatusBar style="light" />
      {/* Gold circle, top right */}
      <View style={styles.goldCircle} />

      <View style={{ flex: 1, paddingTop: insets.top + 12, paddingHorizontal: 22 }}>
        <View style={{ flexDirection: 'row', alignItems: 'flex-end', marginTop: 46 }}>
          <View style={{ flex: 1 }}>
            <Display size={46} color="#FFFFFF">
              Learn.
            </Display>
            <Display size={46} color="#FFFFFF">
              Connect.
            </Display>
            <Display size={46} color={brand.gold}>
              Take part.
            </Display>
          </View>
          <View style={{ marginBottom: 30, marginRight: 8 }}>
            <Icon name="sparkles" size={30} color="#FFFFFF" />
          </View>
        </View>

        <Txt size={15} weight="medium" color="#FFFFFF" style={{ marginTop: 14, lineHeight: 21 }}>
          Your digital home in CYC. Courses, events and your chapter – all in one place.
        </Txt>

        <InterestOrbit />

        <Pressable onPress={() => nav.push('SignUp')} accessibilityRole="button" style={[styles.btn, { backgroundColor: brand.gold }]}>
          <Txt size={14.5} weight="bold" color={brand.ink}>
            Get started
          </Txt>
        </Pressable>
        <Pressable onPress={() => nav.push('SignIn')} style={[styles.btn, styles.btnOutline]}>
          <Txt size={14.5} weight="semibold" color="#FFFFFF">
            I already have an account
          </Txt>
        </Pressable>
        <Pressable onPress={continueAsGuest} accessibilityRole="button" style={{ alignItems: 'center', paddingVertical: 14 }}>
          <Txt size={13.5} weight="semibold" color="#FFFFFF">
            Continue as guest
          </Txt>
        </Pressable>
        <View style={{ height: Math.max(insets.bottom, 8) }} />
      </View>
    </View>
  );
}

/** Floating interest chips with the dashed orbit and green circle. */
function InterestOrbit() {
  return (
    <View style={{ flex: 1, minHeight: 220 }}>
      <View style={styles.greenCircle} />
      <View style={styles.orbit} />
      <Chip label="Music" icon="musical-notes" style={{ left: '4%', top: '24%' }} rotate="-5deg" bg="#FFFFFF" />
      <Chip label="Technology" icon="laptop-outline" style={{ left: '46%', top: '12%' }} rotate="-7deg" bg={brand.gold} />
      <Chip
        label="Media"
        icon="mic-outline"
        style={{ left: '3%', top: '60%' }}
        rotate="-3deg"
        bg={brand.green}
        fg="#FFFFFF"
      />
      <Chip label="Bible study" icon="book" style={{ left: '40%', top: '54%' }} rotate="4deg" bg="#FFFFFF" />
    </View>
  );
}

type ChipProps = {
  label: string;
  icon: IconName;
  rotate: string;
  bg: string;
  fg?: string;
  style: { left: `${number}%`; top: `${number}%` };
};

function Chip({ label, icon, rotate, bg, fg = brand.ink, style }: ChipProps) {
  return (
    <View style={[styles.chip, style, { backgroundColor: bg, transform: [{ rotate }] }]}>
      <Icon name={icon} size={16} color={fg} />
      <Txt size={15} weight="bold" color={fg} style={{ marginLeft: 6 }}>
        {label}
      </Txt>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: brand.red, overflow: 'hidden' },
  goldCircle: {
    position: 'absolute',
    top: -110,
    right: -90,
    width: 250,
    height: 250,
    borderRadius: 125,
    backgroundColor: brand.gold,
  },
  greenCircle: {
    position: 'absolute',
    left: -82,
    top: '42%',
    width: 110,
    height: 110,
    borderRadius: 55,
    backgroundColor: brand.green,
  },
  orbit: {
    position: 'absolute',
    right: -120,
    top: '6%',
    width: 260,
    height: 260,
    borderRadius: 130,
    borderWidth: 1.5,
    borderStyle: 'dashed',
    borderColor: alpha('#FFFFFF', 0.5),
  },
  chip: {
    position: 'absolute',
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderRadius: 24,
    shadowColor: '#000',
    shadowOpacity: 0.15,
    shadowRadius: 10,
    shadowOffset: { width: 0, height: 4 },
    elevation: 4,
  },
  btn: {
    height: 50,
    borderRadius: 999,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 12,
  },
  btnOutline: { borderWidth: 1.2, borderColor: '#FFFFFF' },
});