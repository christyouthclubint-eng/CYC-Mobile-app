import React, { useEffect, useState } from 'react';
import { Linking, Platform, Pressable, View } from 'react-native';
import * as Notifications from 'expo-notifications';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { BottomSheet } from '../components/overlays';
import { EmptyState, Skeleton, StateIcon } from '../components/states';
import { Display, Txt } from '../components/Txt';
import { GroupedCard, PrimaryButton } from '../components/ui';
import { OptionRow } from '../components/forms';
import { useAuth } from '../lib/auth';
import { CYC_CONTACT } from '../lib/content';
import { registerPush } from '../lib/push';
import { local } from '../lib/storage';
import { brand } from '../theme/palette';
import { useTheme } from '../theme/ThemeContext';

/** Shown instead of the app when an admin suspends the account. */
export function SuspendedScreen() {
  const { p } = useTheme();
  const insets = useSafeAreaInsets();
  const { suspended, clearSuspended } = useAuth();
  return (
    <View style={{ flex: 1, backgroundColor: p.bg, paddingTop: insets.top + 60, paddingHorizontal: 20, paddingBottom: Math.max(insets.bottom, 16) }}>
      <View style={{ alignItems: 'center' }}>
        <StateIcon icon="lock-closed-outline" tone="red" />
        <Display size={22} style={{ marginTop: 20, textAlign: 'center' }}>
          Your account is suspended
        </Display>
        <Txt size={13} color={p.muted} style={{ textAlign: 'center', marginTop: 8, lineHeight: 19 }}>
          {suspended?.reason || 'A CYC admin has paused your account. You can contact support if you think this is a mistake.'}
        </Txt>
      </View>
      <View style={{ marginTop: 20 }}>
        <GroupedCard>
          <OptionRow icon="time-outline" title="Suspended until" subtitle="Further notice" />
        </GroupedCard>
      </View>
      <Txt size={11} color={p.muted} style={{ marginTop: 10, lineHeight: 16 }}>
        Downloads and certificates you already have stay on this phone.
      </Txt>
      <View style={{ flex: 1 }} />
      <PrimaryButton
        label="Contact support"
        icon="mail-outline"
        height={46}
        onPress={() => Linking.openURL(`mailto:${CYC_CONTACT.email}?subject=My%20CYC%20account%20is%20suspended`)}
      />
      <Pressable onPress={clearSuspended} style={{ alignSelf: 'center', padding: 14 }}>
        <Txt size={13} weight="semibold" color={p.link}>
          Sign out
        </Txt>
      </Pressable>
    </View>
  );
}

const PROMPT_SEEN = 'cyc.notificationPromptSeen';

/** "Never miss what matters": asks once, before the phone's own permission dialog. */
export function NotificationPermissionSheet() {
  const { p } = useTheme();
  const [open, setOpen] = useState(false);

  useEffect(() => {
    if (Platform.OS === 'web') return;
    let cancelled = false;
    (async () => {
      if (await local.getJSON<boolean>(PROMPT_SEEN, false)) return;
      const { status } = await Notifications.getPermissionsAsync();
      if (status === 'granted') return;
      setTimeout(() => !cancelled && setOpen(true), 1500);
    })().catch(() => undefined);
    return () => {
      cancelled = true;
    };
  }, []);

  const close = () => {
    setOpen(false);
    void local.setJSON(PROMPT_SEEN, true);
  };
  const turnOn = async () => {
    close();
    await registerPush().catch(() => undefined);
  };

  return (
    <BottomSheet visible={open} onClose={close}>
      <View style={{ alignItems: 'center', paddingHorizontal: 6, paddingBottom: 4 }}>
        <StateIcon icon="notifications-outline" tone="red" size={72} dot={brand.gold} />
        <Display size={21} style={{ marginTop: 14, textAlign: 'center' }}>
          Never miss what matters
        </Display>
        <Txt size={12.5} color={p.muted} style={{ textAlign: 'center', marginTop: 8, lineHeight: 18 }}>
          Turn on notifications for reminders before events, live meetings, messages, and news from your chapter.
        </Txt>
        <PrimaryButton label="Turn on notifications" icon="notifications-outline" height={46} onPress={turnOn} style={{ alignSelf: 'stretch', marginTop: 18 }} />
        <Pressable onPress={close} style={{ padding: 12 }}>
          <Txt size={13} weight="semibold" color={p.link}>
            Not now
          </Txt>
        </Pressable>
        <Txt size={10.5} color={p.muted}>
          You can change this any time in Settings.
        </Txt>
      </View>
    </BottomSheet>
  );
}

export function HomeSkeleton() {
  return (
    <View>
      <View style={{ flexDirection: 'row', alignItems: 'center' }}>
        <Skeleton style={{ width: 40, height: 40, borderRadius: 20 }} />
        <View style={{ marginLeft: 10, gap: 6 }}>
          <Skeleton style={{ width: 70, height: 8 }} />
          <Skeleton style={{ width: 110, height: 12 }} />
        </View>
        <View style={{ flex: 1 }} />
        <Skeleton style={{ width: 40, height: 40, borderRadius: 20 }} />
        <Skeleton style={{ width: 40, height: 40, borderRadius: 20, marginLeft: 8 }} />
      </View>
      <View style={{ flexDirection: 'row', gap: 14, marginTop: 18 }}>
        {[0, 1, 2, 3].map((i) => (
          <Skeleton key={i} style={{ width: 56, height: 56, borderRadius: 28 }} />
        ))}
      </View>
      <Skeleton style={{ height: 170, marginTop: 18, borderRadius: 22 }} />
      <Skeleton style={{ height: 80, marginTop: 12 }} />
      <View style={{ flexDirection: 'row', gap: 10, marginTop: 12 }}>
        <Skeleton style={{ flex: 1, height: 130 }} />
        <Skeleton style={{ flex: 1, height: 130 }} />
      </View>
    </View>
  );
}

/** Events tab when loading failed. */
export function EventsError({ onRetry, message }: { onRetry: () => void; message?: string }) {
  return (
    <EmptyState
      style={{ marginTop: 30 }}
      icon="warning-outline"
      tone="red"
      title="We couldn’t load events"
      body={message || "Check your internet connection, then try again. If it keeps happening, contact support."}
      primary={{ label: 'Try again', icon: 'refresh', onPress: onRetry }}
    />
  );
}

/** Events tab when nothing is planned. */
export function EventsEmpty({ onPast, onOther }: { onPast: () => void; onOther: () => void }) {
  return (
    <EmptyState
      style={{ marginTop: 30 }}
      icon="calendar-outline"
      tone="amber"
      dot={brand.gold}
      title="No upcoming events"
      body="When your chapter, departments or groups plan something, it’ll show up here and we’ll let you know."
      secondary={{ label: 'See past events', onPress: onPast }}
      link={{ label: 'Browse events in other chapters', onPress: onOther }}
    />
  );
}
