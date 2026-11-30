import React, { useState } from 'react';
import { View } from 'react-native';

import { useAccountGate } from '../components/AccountGate';
import { ErrorBox } from '../components/AuthPage';
import { PageHeader } from '../components/PageHeader';
import { PersonAvatar } from '../components/PersonAvatar';
import { Screen } from '../components/Screen';
import { EmptyState, Skeleton } from '../components/states';
import { Display, Txt } from '../components/Txt';
import { Card, GroupedCard, PrimaryButton, StatusPill } from '../components/ui';
import { api, errorText } from '../lib/api';
import { useAuth } from '../lib/auth';
import { longDate } from '../lib/format';
import type { ChatSummary, PublicProfile } from '../lib/types';
import { useApi } from '../lib/useApi';
import { ScreenProps, useNav } from '../navigation/types';
import { useTheme } from '../theme/ThemeContext';
import { Icon, IconName } from '../components/Icon';

/** Someone else's public profile, with a button to message them. */
export default function PersonScreen({ route }: ScreenProps<'Person'>) {
  const { p } = useTheme();
  const nav = useNav();
  const { user } = useAuth();
  const gate = useAccountGate();
  const { userId } = route.params;
  const q = useApi(() => api<PublicProfile>(`/profiles/${userId}`), [userId]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const person = q.data;
  const isMe = user?.id === userId;

  const message = async () => {
    if (!gate({ title: 'Create an account to chat', text: 'Members can message each other once they have an account.' })) return;
    setBusy(true);
      setError('');
      try {
        const chat = await api<ChatSummary>('/chats/direct', { method: 'POST', body: { user_id: userId } });
        nav.push('ChapterChat', { chatId: chat.id });
      } catch (e) {
        setError(errorText(e));
      } finally {
        setBusy(false);
      }
  };

  return (
    <Screen onRefresh={q.refresh} refreshing={q.refreshing}>
      <PageHeader title="Profile" />
      {!person ? (
        q.error ? (
          <EmptyState icon="person-outline" tone="red" title="Couldn’t load this profile" body={q.error} primary={{ label: 'Try again', icon: 'refresh', onPress: q.reload }} />
        ) : (
          <Skeleton style={{ height: 220, borderRadius: 18 }} />
        )
      ) : (
        <>
          <Card style={{ alignItems: 'center', paddingVertical: 24 }}>
            <PersonAvatar name={person.is_deleted ? '?' : person.display_name} uri={person.avatar_url} size={76} />
            <Display size={21} style={{ marginTop: 12, textAlign: 'center' }}>
              {person.is_deleted ? 'Deleted user' : person.display_name}
            </Display>
            <View style={{ marginTop: 8 }}>
              {person.membership_status === 'member' ? <StatusPill label="Member" icon="checkmark" kind="success" /> : <StatusPill label="Guest" />}
            </View>
            {person.bio ? (
              <Txt size={13} color={p.muted} style={{ marginTop: 10, textAlign: 'center', lineHeight: 19 }}>
                {person.bio}
              </Txt>
            ) : null}
          </Card>
          <View style={{ height: 14 }} />
          <GroupedCard>
            {person.chapter_name ? (
              <InfoRow icon="business-outline" label="Chapter" value={person.chapter_name} onPress={person.chapter_id ? () => nav.push('Chapter', { chapterId: person.chapter_id! }) : undefined} />
            ) : null}
            {person.department_name ? <InfoRow icon="people-outline" label="Department" value={person.department_name} /> : null}
            <InfoRow icon="calendar-outline" label="Joined CYC" value={longDate(person.member_since)} />
          </GroupedCard>
          <ErrorBox text={error} />
          {!isMe && !person.is_deleted ? (
            <PrimaryButton label="Message" icon="chatbubble-outline" onPress={message} loading={busy} style={{ marginTop: 16 }} />
          ) : null}
        </>
      )}
    </Screen>
  );
}

function InfoRow({ icon, label, value, onPress }: { icon: IconName; label: string; value: string; onPress?: () => void }) {
  const { p } = useTheme();
  const body = (
    <View style={{ flexDirection: 'row', alignItems: 'center', padding: 14 }}>
      <Icon name={icon} size={19} color={p.muted} />
      <View style={{ flex: 1, marginLeft: 12 }}>
        <Txt size={11} color={p.muted}>
          {label}
        </Txt>
        <Txt size={14} weight="semibold">
          {value}
        </Txt>
      </View>
      {onPress ? <Icon name="chevron-forward" size={18} color={p.muted} /> : null}
    </View>
  );
  return onPress ? <Card bordered={false} padding={0} radius={0} onPress={onPress}>{body}</Card> : body;
}
