import React from 'react';

import { GroupTitle, InfoBanner, OptionRow, Toggle } from '../components/forms';
import type { IconName } from '../components/Icon';
import { PageHeader } from '../components/PageHeader';
import { Screen } from '../components/Screen';
import { EmptyState, Skeleton } from '../components/states';
import { GroupedCard, notify } from '../components/ui';
import { api, errorText } from '../lib/api';
import { useAuth } from '../lib/auth';
import type { NotificationCategory, Preference } from '../lib/types';
import { useApi } from '../lib/useApi';

const TOPICS: { category: NotificationCategory; icon: IconName; title: string; subtitle: string }[] = [
  { category: 'events', icon: 'calendar-outline', title: 'Events and reminders', subtitle: 'New events and changes to ones you’re going to' },
  { category: 'meetings', icon: 'radio-outline', title: 'Live meetings', subtitle: 'When a meeting you can join starts' },
  { category: 'chapter', icon: 'megaphone-outline', title: 'Chapter news', subtitle: 'Announcements, departments and dues receipts' },
  { category: 'resources', icon: 'headset-outline', title: 'New sermons and courses', subtitle: 'When something new is added to Learn' },
  { category: 'social', icon: 'chatbubbles-outline', title: 'Messages and replies', subtitle: 'Direct messages and replies to you' },
];

export default function NotificationSettingsScreen() {
  const { user } = useAuth();
  const q = useApi(() => api<Preference[]>('/notifications/preferences'), [], { refetchOnFocus: false });
  const prefs = q.data ?? [];
  const get = (c: NotificationCategory) => prefs.find((x) => x.category === c) ?? { category: c, push: true, email: false };
  const anyPush = prefs.some((x) => x.push);
  const anyEmail = prefs.some((x) => x.email);

  const save = async (next: Preference[]) => {
    const before = q.data;
    q.setData(next);
    try {
      q.setData(
        await api<Preference[]>('/notifications/preferences', {
          method: 'PATCH',
          body: { preferences: next.map(({ category, push, email }) => ({ category, push, email })) },
        }),
      );
    } catch (err) {
      if (before) q.setData(before);
      notify("Couldn't save", errorText(err));
    }
  };

  const all = TOPICS.map((x) => get(x.category));
  // Turning a channel on applies it to the topics you already hear about
  // (or to every topic, if everything was off).
  const noneOn = !anyPush && !anyEmail;
  const setChannel = (channel: 'push' | 'email', on: boolean) => save(all.map((x) => ({ ...x, [channel]: on ? noneOn || x.push || x.email : false })));
  const setTopic = (c: NotificationCategory, on: boolean) =>
    save(all.map((x) => (x.category !== c ? x : on ? { ...x, push: anyPush || !anyEmail, email: anyEmail } : { ...x, push: false, email: false })));

  return (
    <Screen>
      <PageHeader title="Notification settings" subtitle="Choose what you hear about and how. Important notices from CYC, like account and security emails, are always sent." />

      {!q.data ? (
        q.error ? (
          <EmptyState icon="cloud-offline-outline" tone="red" title="Couldn’t load your settings" body={q.error} primary={{ label: 'Try again', icon: 'refresh', onPress: q.reload }} />
        ) : (
          <Skeleton style={{ height: 300, borderRadius: 18 }} />
        )
      ) : (
        <>
          <GroupTitle>How you hear</GroupTitle>
          <GroupedCard>
            <OptionRow icon="notifications-outline" title="Push notifications" subtitle="On your phone" right={<Toggle value={anyPush} onChange={(v) => setChannel('push', v)} />} />
            <OptionRow icon="mail-outline" title="Email" subtitle={user?.email} right={<Toggle value={anyEmail} onChange={(v) => setChannel('email', v)} />} />
          </GroupedCard>

          <GroupTitle>What you hear about</GroupTitle>
          <GroupedCard>
            {TOPICS.map((t) => {
              const pref = get(t.category);
              return (
                <OptionRow
                  key={t.category}
                  icon={t.icon}
                  title={t.title}
                  subtitle={t.subtitle}
                  right={<Toggle value={pref.push || pref.email} onChange={(v) => setTopic(t.category, v)} />}
                />
              );
            })}
          </GroupedCard>
          <InfoBanner body="Event reminders you set on an event page come from this phone, even if push notifications from CYC are off." />
        </>
      )}
    </Screen>
  );
}
