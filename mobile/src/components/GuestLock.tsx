import React, { ComponentType } from 'react';
import { View, ViewStyle } from 'react-native';

import { useAuth } from '../lib/auth';
import { go } from '../lib/nav';
import { useTheme } from '../theme/ThemeContext';
import { Icon, IconName } from './Icon';
import { PageHeader } from './PageHeader';
import { Screen } from './Screen';
import { Display, Txt } from './Txt';
import { Card, OutlineButton, PrimaryButton } from './ui';

/** Leave guest mode and open Create account or Sign in. */
export function useLeaveGuest() {
  const { leaveGuest } = useAuth();
  return (to: 'SignUp' | 'SignIn' = 'SignUp') => {
    leaveGuest();
    // Land on the chosen screen rather than Welcome.
    setTimeout(() => go(to), 80);
  };
}

/** Create account + Sign in buttons. */
export function GuestButtons({ compact = false }: { compact?: boolean }) {
  const leave = useLeaveGuest();
  return (
    <View style={{ flexDirection: compact ? 'row' : 'column', gap: compact ? 8 : 10 }}>
      <PrimaryButton label="Create free account" height={compact ? 40 : 46} style={compact ? { flex: 1.3 } : undefined} onPress={() => leave('SignUp')} />
      <OutlineButton label="Sign in" height={compact ? 40 : 46} style={compact ? { flex: 1 } : undefined} onPress={() => leave('SignIn')} />
    </View>
  );
}

/** Card shown inside a guest's screen where members see their own things. */
export function GuestBanner({
  icon = 'lock-closed-outline',
  title = 'You’re browsing as a guest',
  text = 'Create a free account to join your chapter, chat, take courses and give.',
  style,
}: {
  icon?: IconName;
  title?: string;
  text?: string;
  style?: ViewStyle;
}) {
  const { p } = useTheme();
  return (
    <Card color={p.amber.soft} bordered={false} style={{ marginTop: 12, ...style }}>
      <View style={{ flexDirection: 'row', alignItems: 'flex-start' }}>
        <View style={{ width: 36, height: 36, borderRadius: 18, backgroundColor: p.amber.strong, alignItems: 'center', justifyContent: 'center' }}>
          <Icon name={icon} size={17} color={p.amber.onStrong} />
        </View>
        <View style={{ flex: 1, marginLeft: 12 }}>
          <Txt size={14} weight="bold" color={p.amber.onSoft}>
            {title}
          </Txt>
          <Txt size={12} color={p.amber.onSoft} style={{ marginTop: 2, lineHeight: 17 }}>
            {text}
          </Txt>
        </View>
      </View>
      <View style={{ marginTop: 12 }}>
        <GuestButtons compact />
      </View>
    </Card>
  );
}

type Lock = { title: string; heading?: string; text: string; icon?: IconName };

/** The page a guest sees in place of a members-only screen. */
export function GuestLockedScreen({ title, heading, text, icon = 'lock-closed-outline' }: Lock) {
  const { p } = useTheme();
  return (
    <Screen>
      <PageHeader title={title} />
      <View style={{ alignItems: 'center', paddingTop: 50, paddingHorizontal: 12 }}>
        <View style={{ width: 76, height: 76, borderRadius: 38, backgroundColor: p.red.soft, alignItems: 'center', justifyContent: 'center' }}>
          <Icon name={icon} size={32} color={p.red.strong} />
        </View>
        <Display size={22} style={{ marginTop: 18, textAlign: 'center' }}>
          {heading ?? 'For CYC members'}
        </Display>
        <Txt size={13.5} color={p.muted} style={{ marginTop: 8, textAlign: 'center', lineHeight: 20, maxWidth: 320 }}>
          {text}
        </Txt>
      </View>
      <View style={{ marginTop: 32 }}>
        <GuestButtons />
      </View>
    </Screen>
  );
}

/**
 * Same screen for everyone, but guests see a locked page with sign-up
 * buttons instead of a members-only one.
 */
export function membersOnly<P extends object>(Component: ComponentType<P>, lock: Lock) {
  function MembersOnly(props: P) {
    const { isGuest } = useAuth();
    if (isGuest) return <GuestLockedScreen {...lock} />;
    return <Component {...props} />;
  }
  MembersOnly.displayName = `MembersOnly(${Component.displayName ?? Component.name ?? 'Screen'})`;
  return MembersOnly;
}
