import React, { useState } from 'react';
import { Pressable, View } from 'react-native';

import { ChipRow } from '../components/forms';
import { PageHeader } from '../components/PageHeader';
import { Screen } from '../components/Screen';
import { EmptyState, Skeleton } from '../components/states';
import { Overline, Txt } from '../components/Txt';
import { Card, IconCircle, notify, RoundIconButton } from '../components/ui';
import { api, errorText } from '../lib/api';
import { timeAgo } from '../lib/format';
import { categoryLook, openNotification } from '../lib/notificationLinks';
import type { AppNotification, NotificationCategory, Page } from '../lib/types';
import { useApi } from '../lib/useApi';
import { useNav } from '../navigation/types';
import { brand, tone as toneOf } from '../theme/palette';
import { useTheme } from '../theme/ThemeContext';

const CATS: { label: string; key: NotificationCategory | null }[] = [
  { label: 'All', key: null },
  { label: 'Chapter', key: 'chapter' },
  { label: 'Events', key: 'events' },
  { label: 'Live', key: 'meetings' },
  { label: 'Learn', key: 'resources' },
  { label: 'Community', key: 'social' },
];

/** Notifications inbox + "all caught up" empty state. */
export default function NotificationsScreen() {
  const { p } = useTheme();
  const nav = useNav();
  const [cat, setCat] = useState(0);
  const filter = CATS[cat].key;
  const q = useApi(() => api<Page<AppNotification>>('/notifications', { query: { limit: 50, category: filter ?? undefined } }), [filter]);
  const items = q.data?.items ?? [];
  const fresh = items.filter((n) => !n.read);
  const earlier = items.filter((n) => n.read);

  const open = (n: AppNotification) => {
    if (!n.read) {
      q.setData((d) => ({ ...d!, items: d!.items.map((x) => (x.id === n.id ? { ...x, read: true } : x)) }));
      api(`/notifications/${n.id}/read`, { method: 'POST' }).catch(() => undefined);
    }
    openNotification(n.data);
  };

  const readAll = async () => {
    q.setData((d) => ({ ...d!, items: d!.items.map((x) => ({ ...x, read: true })) }));
    try {
      await api('/notifications/read-all', { method: 'POST' });
    } catch (e) {
      notify("Couldn't mark as read", errorText(e));
      q.reload();
    }
  };

  const settingsBtn = <RoundIconButton icon="settings-outline" size={36} onPress={() => nav.push('NotificationSettings')} />;

  return (
    <Screen onRefresh={q.refresh} refreshing={q.refreshing}>
      <PageHeader title="Notifications" right={settingsBtn} />
      <ChipRow items={CATS.map((c) => c.label)} value={cat} onChange={setCat} />

      {!q.data ? (
        q.error ? (
          <EmptyState style={{ marginTop: 40 }} icon="cloud-offline-outline" tone="red" title="Couldn’t load notifications" body={q.error} primary={{ label: 'Try again', icon: 'refresh', onPress: q.reload }} />
        ) : (
          [0, 1, 2, 3].map((i) => <Skeleton key={i} style={{ height: 70, borderRadius: 16, marginTop: 12 }} />)
        )
      ) : !items.length ? (
        <EmptyState
          style={{ marginTop: 70 }}
          icon="notifications-outline"
          tone="green"
          dot={brand.gold}
          title="You’re all caught up"
          body="We’ll let you know about events, announcements and updates from CYC, your chapter and your groups."
          secondary={{ label: 'Notification settings', onPress: () => nav.push('NotificationSettings') }}
        />
      ) : (
        <>
          <View style={{ flexDirection: 'row', alignItems: 'center', marginTop: 20, marginBottom: 10 }}>
            <Txt size={15} weight="bold" style={{ flex: 1 }}>
              New
            </Txt>
            {fresh.length > 0 && (
              <Pressable onPress={readAll}>
                <Txt size={12} weight="bold" color={p.link} style={{ textDecorationLine: 'underline' }}>
                  Mark all as read
                </Txt>
              </Pressable>
            )}
          </View>
          {fresh.length === 0 && (
            <Txt size={12.5} color={p.muted} style={{ marginBottom: 4 }}>
              Nothing new.
            </Txt>
          )}
          {fresh.map((n) => (
            <NotificationCard key={n.id} n={n} highlighted onPress={() => open(n)} />
          ))}

          {earlier.length ? (
            <Txt size={15} weight="bold" style={{ marginTop: 18, marginBottom: 10 }}>
              Earlier
            </Txt>
          ) : null}
          {earlier.map((n) => (
            <NotificationCard key={n.id} n={n} onPress={() => open(n)} />
          ))}
        </>
      )}
    </Screen>
  );
}

function NotificationCard({ n, highlighted, onPress }: { n: AppNotification; highlighted?: boolean; onPress: () => void }) {
  const { p } = useTheme();
  const look = categoryLook[n.category] ?? categoryLook.chapter;
  const t = toneOf(p, look.tone);
  const body = (
    <View style={{ flexDirection: 'row', alignItems: 'flex-start' }}>
      <IconCircle icon={look.icon} tone={look.tone} size={34} strong={highlighted} />
      <View style={{ flex: 1, marginLeft: 12 }}>
        <Overline color={p.link}>{look.label}</Overline>
        <Txt size={13.5} weight="bold" style={{ marginTop: 2 }}>
          {n.title}
        </Txt>
        {n.body ? (
          <Txt size={11.5} color={p.muted} style={{ marginTop: 2 }}>
            {n.body}
          </Txt>
        ) : null}
      </View>
      <View style={{ alignItems: 'flex-end', marginLeft: 8 }}>
        <Txt size={10.5} color={p.muted}>
          {timeAgo(n.created_at)}
        </Txt>
        {highlighted ? <View style={{ width: 7, height: 7, borderRadius: 4, backgroundColor: brand.red, marginTop: 6 }} /> : null}
      </View>
    </View>
  );
  if (!highlighted) {
    return (
      <Pressable onPress={onPress} style={{ paddingVertical: 10, paddingHorizontal: 2 }}>
        {body}
      </Pressable>
    );
  }
  return (
    <Card color={t.soft} bordered={false} style={{ marginBottom: 10 }} onPress={onPress}>
      {body}
    </Card>
  );
}
