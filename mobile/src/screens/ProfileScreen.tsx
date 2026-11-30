import Constants from 'expo-constants';
import React, { useState } from 'react';
import { Linking, Pressable, View } from 'react-native';

import { Icon, IconName } from '../components/Icon';
import { Screen } from '../components/Screen';
import { SettingsRow } from '../components/tiles';
import { Display, Txt } from '../components/Txt';
import { PersonAvatar } from '../components/PersonAvatar';
import { Card, GroupedCard, OutlineButton, PrimaryButton, RoundIconButton, SectionHeader } from '../components/ui';
import { apiAll, api } from '../lib/api';
import { useAuth } from '../lib/auth';
import { CYC_CONTACT } from '../lib/content';
import { LANGUAGE_NAMES } from '../lib/format';
import type { Certificate, Course, Resource } from '../lib/types';
import { useApi } from '../lib/useApi';
import { useNav } from '../navigation/types';
import { Dialog } from '../components/overlays';
import { tone as toneOf, ToneKey } from '../theme/palette';
import { useTheme } from '../theme/ThemeContext';

export default function ProfileScreen() {
  const { p } = useTheme();
  const nav = useNav();
  const [signOut, setSignOut] = useState(false);
  const auth = useAuth();
  const { user, profile, membership, isGuest } = auth;
  const q = useApi(async () => {
    if (isGuest) return null;
    const [courses, certs, saved] = await Promise.all([
      apiAll<Course>('/courses', { enrolled: true }).catch(() => [] as Course[]),
      api<Certificate[]>('/certificates/mine').catch(() => [] as Certificate[]),
      apiAll<Resource>('/resources/bookmarks').catch(() => [] as Resource[]),
    ]);
    return { inProgress: courses.filter((c) => !c.completed_at).length, certificates: certs.length, saved: saved.length };
  }, [isGuest]);
  const version = Constants.expoConfig?.version ?? '1.0.0';

  if (isGuest) {
    return (
      <Screen>
        <Display size={32} style={{ paddingTop: 12, paddingBottom: 16 }}>
          Profile
        </Display>
        <Card padding={16}>
          <Display size={20}>You’re browsing as a guest</Display>
          <Txt size={12.5} color={p.muted} style={{ marginTop: 6, lineHeight: 18 }}>
            Create a free account to join your chapter, save sermons, take courses, chat and give.
          </Txt>
          <PrimaryButton label="Create account" height={44} style={{ marginTop: 14 }} onPress={() => { auth.leaveGuest(); setTimeout(() => nav.navigate('SignUp'), 80); }} />
          <OutlineButton label="Sign in" height={44} style={{ marginTop: 8 }} onPress={() => { auth.leaveGuest(); setTimeout(() => nav.navigate('SignIn'), 80); }} />
        </Card>
        <SectionHeader title="Support" />
        <GroupedCard>
          <SettingsRow icon="help-circle-outline" label="Help & feedback" onPress={() => Linking.openURL(`mailto:${CYC_CONTACT.email}?subject=${encodeURIComponent('CYC app feedback')}`)} />
          <SettingsRow icon="information-circle-outline" label="About CYC" onPress={() => nav.push('About')} />
          <SettingsRow icon="shield-checkmark-outline" label="Verify a certificate" onPress={() => nav.push('VerifyCertificate')} />
        </GroupedCard>
        <Txt size={11} color={p.muted} style={{ textAlign: 'center', marginTop: 18 }}>
          CYC · Version {version}
        </Txt>
      </Screen>
    );
  }

  return (
    <Screen onRefresh={q.refresh} refreshing={q.refreshing}>
      <View style={{ flexDirection: 'row', alignItems: 'center', paddingTop: 12, paddingBottom: 16 }}>
        <Display size={32} style={{ flex: 1 }}>
          Profile
        </Display>
        <RoundIconButton icon="settings-outline" onPress={() => nav.push('Account')} />
      </View>

      <Card padding={16}>
        <View style={{ flexDirection: 'row', alignItems: 'center' }}>
          <PersonAvatar name={profile?.display_name ?? '?'} uri={profile?.avatar_url} size={56} />
          <View style={{ flex: 1, marginLeft: 14 }}>
            <Display size={20} numberOfLines={1}>
              {profile?.display_name ?? 'Your profile'}
            </Display>
            <Txt size={12} color={p.muted} style={{ marginTop: 2 }} numberOfLines={1}>
              {user?.email}
            </Txt>
          </View>
        </View>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 14 }}>
          <Chip icon="business-outline" label={membership?.chapter_name ?? 'No chapter yet'} onPress={() => nav.push(membership?.chapter_id ? 'Chapter' : 'FindChapter')} />
          <Chip icon="people-outline" label={membership?.department_name ?? 'No department'} onPress={() => nav.push('Departments')} />
        </View>
        <OutlineButton
          label="Edit profile"
          icon="create-outline"
          height={44}
          style={{ marginTop: 14 }}
          onPress={() => nav.push('EditProfile')}
        />
      </Card>

      <SectionHeader title="My activity" action="See all" onAction={() => nav.push('MyActivity')} />
      <View style={{ flexDirection: 'row', gap: 10 }}>
        <StatTile icon="book-outline" value={q.data ? String(q.data.inProgress) : '–'} label={q.data?.inProgress === 1 ? 'Course in progress' : 'Courses in progress'} tone="green" go="Courses" />
        <StatTile icon="ribbon-outline" value={q.data ? String(q.data.certificates) : '–'} label={q.data?.certificates === 1 ? 'Certificate' : 'Certificates'} tone="amber" go="Certificates" />
        <StatTile icon="bookmark-outline" value={q.data ? String(q.data.saved) : '–'} label="Saved" tone="red" go="MyActivity" />
      </View>

      <SectionHeader title="Settings" />
      <GroupedCard>
        <SettingsRow icon="notifications-outline" label="Notifications" onPress={() => nav.push('NotificationSettings')} />
        <SettingsRow icon="language-outline" label="Language" value={LANGUAGE_NAMES[profile?.language_code ?? 'en'] ?? 'English'} onPress={() => nav.push('Language')} />
        <SettingsRow icon="shield-checkmark-outline" label="Privacy" onPress={() => nav.push('Privacy')} />
        <SettingsRow icon="lock-closed-outline" label="Sign-in & security" onPress={() => nav.push('Security')} />
        <SettingsRow icon="location-outline" label="Location" value={profile?.city ?? undefined} onPress={() => nav.push('LocationSettings')} />
        <SettingsRow icon="download-outline" label="Downloads" onPress={() => nav.push('Downloads')} />
      </GroupedCard>

      <SectionHeader title="Support" />
      <GroupedCard>
        <SettingsRow icon="heart-outline" label="Dues & giving" onPress={() => nav.navigate('Tabs', { screen: 'Donate' })} />
        <SettingsRow icon="help-circle-outline" label="Help & feedback" onPress={() => Linking.openURL(`mailto:${CYC_CONTACT.email}?subject=${encodeURIComponent('CYC app feedback')}`)} />
        <SettingsRow icon="information-circle-outline" label="About CYC" onPress={() => nav.push('About')} />
      </GroupedCard>

      <View style={{ height: 12 }} />
      <GroupedCard>
        <SettingsRow
          icon="log-out-outline"
          label="Sign out"
          color={p.link}
          chevron={false}
          onPress={() => setSignOut(true)}
        />
      </GroupedCard>

      <Txt size={11} color={p.muted} style={{ textAlign: 'center', marginTop: 18 }}>
        CYC · Version {version}
      </Txt>

      <Dialog
        visible={signOut}
        icon="log-out-outline"
        title="Sign out of CYC?"
        body="You can sign back in any time."
        confirmLabel="Sign out"
        onCancel={() => setSignOut(false)}
        onConfirm={() => {
          setSignOut(false);
          void auth.signOut();
        }}
      />
    </Screen>
  );
}

function Chip({ icon, label, onPress }: { icon: IconName; label: string; onPress?: () => void }) {
  const { p } = useTheme();
  return (
    <Pressable onPress={onPress} disabled={!onPress}>
    <View
      style={{
        flexDirection: 'row',
        alignItems: 'center',
        backgroundColor: p.surfaceAlt,
        borderRadius: 20,
        paddingHorizontal: 10,
        paddingVertical: 6,
      }}
    >
      <Icon name={icon} size={14} color={p.muted} />
      <Txt size={11.5} weight="medium" style={{ marginLeft: 5 }}>
        {label}
      </Txt>
    </View>
    </Pressable>
  );
}

function StatTile({
  icon,
  value,
  label,
  tone,
  go,
}: {
  icon: IconName;
  value: string;
  label: string;
  tone: ToneKey;
  go: 'Courses' | 'Certificates' | 'MyActivity';
}) {
  const { p } = useTheme();
  const nav = useNav();
  const t = toneOf(p, tone);
  return (
    <Card color={t.soft} bordered={false} padding={12} style={{ flex: 1, height: 116 }} onPress={() => nav.push(go)}>
      <Icon name={icon} size={20} color={t.onSoft} />
      <View style={{ flex: 1 }} />
      <Display size={24} color={t.onSoft}>
        {value}
      </Display>
      <Txt size={11} weight="medium" color={t.onSoft} numberOfLines={2} style={{ marginTop: 2 }}>
        {label}
      </Txt>
    </Card>
  );
}
