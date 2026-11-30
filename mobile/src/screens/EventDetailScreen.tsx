import * as WebBrowser from 'expo-web-browser';
import React, { useEffect, useState } from 'react';
import { Pressable, Share, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { useAccountGate } from '../components/AccountGate';
import { Toggle } from '../components/forms';
import { Icon, IconName } from '../components/Icon';
import { PageHeader } from '../components/PageHeader';
import { Screen } from '../components/Screen';
import { EmptyState, Skeleton } from '../components/states';
import { Display, Overline, Txt } from '../components/Txt';
import { Card, DateBadge, DecorCircle, GroupedCard, IconCircle, notify, OutlineButton, PrimaryButton, RoundIconButton, SectionHeader } from '../components/ui';
import { toEvent } from '../data/models';
import { api, errorText } from '../lib/api';
import { openMap } from '../lib/chapters';
import { toggleRegistration } from '../lib/events';
import { addToCalendar, reminderIds, setReminder } from '../lib/reminders';
import type { Chapter, EventItem } from '../lib/types';
import { useApi } from '../lib/useApi';
import { ScreenProps } from '../navigation/types';
import { alpha, brand } from '../theme/palette';
import { useTheme } from '../theme/ThemeContext';

export default function EventDetailScreen({ route, navigation }: ScreenProps<'EventDetail'>) {
  const { p, isDark } = useTheme();
  const insets = useSafeAreaInsets();
  const gate = useAccountGate();
  const { eventId } = route.params;
  const q = useApi(async () => {
    const ev = await api<EventItem>(`/events/${eventId}`);
    const chapter = ev.chapter_id ? await api<Chapter>(`/chapters/${ev.chapter_id}`).catch(() => null) : null;
    return { ev, chapter };
  }, [eventId]);
  const [busy, setBusy] = useState(false);
  const [remind, setRemind] = useState(false);
  const [now] = useState(() => Date.now());
  const t = p.amber;

  useEffect(() => {
    reminderIds()
      .then((all) => setRemind(Boolean(all[eventId])))
      .catch(() => undefined);
  }, [eventId]);

  const badgeBg = isDark ? '#FFE1A6' : '#2B1F00';
  const badgeFg = isDark ? '#2B1F00' : '#FFE1A6';
  const heroBtn = { background: isDark ? '#000000' : '#FFFFFF', foreground: isDark ? '#FFFFFF' : brand.ink };

  if (!q.data) {
    return (
      <Screen>
        <PageHeader title="Event" />
        {q.error ? (
          <EmptyState icon="calendar-outline" tone="red" title="Couldn’t load this event" body={q.error} primary={{ label: 'Try again', icon: 'refresh', onPress: q.reload }} />
        ) : (
          <>
            <Skeleton style={{ height: 220, borderRadius: 20 }} />
            <Skeleton style={{ height: 150, borderRadius: 18, marginTop: 14 }} />
          </>
        )}
      </Screen>
    );
  }

  const item = q.data.ev;
  const chapter = q.data.chapter;
  const e = toEvent(item, 1, chapter?.name);
  const going = e.status === 'going';
  const waitlisted = e.status === 'waitlisted';
  const cancelled = e.status === 'cancelled';
  const past = new Date(item.ends_at).getTime() < now;

  const register = async () => {
    if (!gate({ title: 'Create an account to register', text: 'Your place at events is saved to your account, with a reminder before it starts.' })) return;
    setBusy(true);
    try {
      const next = await toggleRegistration(item);
      q.setData((d) => ({ ...d!, ev: next }));
      if (next.my_registration === 'registered') notify("You're going", 'We saved your place.');
      else if (next.my_registration === 'waitlisted') notify("You're on the waitlist", "We'll tell you if a place opens up.");
    } catch (err) {
      notify("Couldn't update", errorText(err));
    } finally {
      setBusy(false);
    }
  };

  const toggleRemind = async (on: boolean) => {
    setRemind(on);
    try {
      const ok = await setReminder(item, on);
      if (on && !ok) {
        setRemind(false);
        notify('Turn on notifications', 'Allow notifications for CYC to get event reminders.');
      }
    } catch (err) {
      setRemind(!on);
      notify("Couldn't set the reminder", errorText(err));
    }
  };

  const calendar = () => addToCalendar(item).catch((err) => notify("Couldn't add to calendar", errorText(err)));
  const share = () => Share.share({ message: `${item.title} · ${e.longDate}, ${e.timeRange} · ${e.place}. Join me on the CYC app.` });

  const footer =
    cancelled || past ? null : (
      <View
        style={{
          flexDirection: 'row',
          gap: 10,
          paddingHorizontal: 16,
          paddingTop: 12,
          paddingBottom: Math.max(insets.bottom, 12),
          backgroundColor: isDark ? p.bg : p.surfaceAlt,
          borderTopWidth: 1,
          borderTopColor: p.border,
        }}
      >
        {going || waitlisted ? (
          <>
            <OutlineButton label={waitlisted ? 'Leave waitlist' : "Can't go"} height={46} style={{ flex: 1 }} onPress={register} loading={busy} />
            <PrimaryButton label="Add to calendar" icon="calendar-outline" height={46} style={{ flex: 1 }} onPress={calendar} />
          </>
        ) : (
          <PrimaryButton
            label={e.status === 'full' ? 'Join the waitlist' : "I'm going"}
            icon="checkmark"
            height={46}
            style={{ flex: 1 }}
            onPress={register}
            loading={busy}
          />
        )}
      </View>
    );

  const spots =
    item.capacity != null ? (item.spots_left === 0 ? `Full${item.waitlist_count ? ` · ${item.waitlist_count} on the waitlist` : ''}` : `${item.spots_left} of ${item.capacity} places left`) : 'Open to everyone';

  return (
    <Screen edgeToEdge padded={false} footer={footer} onRefresh={q.refresh} refreshing={q.refreshing}>
      {/* hero */}
      <View style={{ backgroundColor: t.soft, paddingTop: insets.top + 8, paddingHorizontal: 16, paddingBottom: 20, overflow: 'hidden' }}>
        <DecorCircle size={170} color={isDark ? alpha(p.green.strong, 0.35) : p.green.soft} right={-70} top={insets.top + 70} />
        <DecorCircle size={18} color={brand.red} right={70} top={insets.top + 46} />
        <View style={{ flexDirection: 'row', alignItems: 'center' }}>
          <RoundIconButton icon="arrow-back" size={38} {...heroBtn} onPress={() => (navigation.canGoBack() ? navigation.goBack() : navigation.navigate('Tabs', { screen: 'Events' }))} />
          <View style={{ flex: 1 }} />
          <RoundIconButton icon="share-social-outline" size={38} {...heroBtn} onPress={share} />
        </View>
        <View style={{ marginTop: 40 }}>
          <DateBadge month={e.month} day={e.day} tone="amber" size={54} background={badgeBg} foreground={badgeFg} />
        </View>
        <Overline color={t.onSoft} style={{ marginTop: 12 }}>
          {e.category}
        </Overline>
        <Display size={32} color={t.onSoft} style={{ marginTop: 4 }}>
          {e.title}
        </Display>
        {going || waitlisted || cancelled || past ? (
          <View
            style={{
              alignSelf: 'flex-start',
              flexDirection: 'row',
              alignItems: 'center',
              backgroundColor: badgeBg,
              borderRadius: 20,
              paddingHorizontal: 12,
              paddingVertical: 6,
              marginTop: 12,
            }}
          >
            <Icon name={cancelled ? 'close' : past ? 'time-outline' : waitlisted ? 'hourglass-outline' : 'checkmark'} size={14} color={isDark ? '#2B1F00' : '#FFFFFF'} />
            <Txt size={12} weight="semibold" color={isDark ? '#2B1F00' : '#FFFFFF'} style={{ marginLeft: 5 }}>
              {cancelled ? 'Cancelled' : past ? 'This event has ended' : waitlisted ? "You're on the waitlist" : "You're going"}
            </Txt>
          </View>
        ) : null}
      </View>

      {/* body */}
      <View style={{ paddingHorizontal: 16, paddingTop: 16 }}>
        <GroupedCard>
          <InfoRow icon="calendar-outline" title={e.longDate} subtitle={e.timeRange} />
          <InfoRow
            icon={e.online ? 'videocam-outline' : 'location-outline'}
            title={e.place}
            subtitle={e.address}
            action={item.location ? 'Directions' : going && item.online_url ? 'Open link' : undefined}
            onAction={() =>
              item.location
                ? openMap({ name: item.title, latitude: null, longitude: null, address: item.location, city: null })
                : item.online_url && WebBrowser.openBrowserAsync(item.online_url)
            }
          />
          <InfoRow icon="people-outline" title={`${e.goingCount} going`} subtitle={spots} />
        </GroupedCard>

        {!cancelled && !past ? (
          <Card padding={10} style={{ marginTop: 12 }}>
            <View style={{ flexDirection: 'row', alignItems: 'center' }}>
              <IconCircle icon="notifications-outline" tone="red" size={36} />
              <View style={{ flex: 1, marginLeft: 12 }}>
                <Txt size={14} weight="semibold">
                  Remind me
                </Txt>
                <Txt size={11.5} color={p.muted}>
                  The day before, on this phone
                </Txt>
              </View>
              <Toggle value={remind} onChange={toggleRemind} />
            </View>
          </Card>
        ) : null}

        {e.about ? (
          <>
            <SectionHeader title="About this event" />
            <Txt size={13.5} color={p.muted} style={{ lineHeight: 20 }}>
              {e.about}
            </Txt>
          </>
        ) : null}

        <SectionHeader title="Hosted by" />
        <Card onPress={chapter ? () => navigation.push('Chapter', { chapterId: chapter.id }) : () => navigation.push('About')}>
          <View style={{ flexDirection: 'row', alignItems: 'center' }}>
            <View style={{ width: 40, height: 40, borderRadius: 20, backgroundColor: p.green.soft, alignItems: 'center', justifyContent: 'center' }}>
              <Icon name={chapter ? 'business-outline' : 'globe-outline'} size={18} color={isDark ? p.green.strong : p.green.onSoft} />
            </View>
            <View style={{ flex: 1, marginLeft: 12 }}>
              <Txt size={14} weight="bold">
                {chapter?.name ?? 'Christ Youth Club'}
              </Txt>
              <Txt size={11.5} color={p.muted}>
                {chapter ? [chapter.city, chapter.state].filter(Boolean).join(', ') || 'CYC chapter' : 'All of CYC'}
              </Txt>
            </View>
            <Icon name="chevron-forward" size={18} color={p.muted} />
          </View>
        </Card>
        <View style={{ height: 16 }} />
      </View>
    </Screen>
  );
}

/** Icon + title + subtitle row, used on the Event and Chapter pages. */
export function InfoRow({
  icon,
  title,
  subtitle,
  action,
  onAction,
}: {
  icon: IconName;
  title: string;
  subtitle: string;
  action?: string;
  onAction?: () => void;
}) {
  const { p } = useTheme();
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', paddingHorizontal: 12, paddingVertical: 12 }}>
      <View
        style={{
          width: 34,
          height: 34,
          borderRadius: 17,
          backgroundColor: p.surfaceAlt,
          alignItems: 'center',
          justifyContent: 'center',
        }}
      >
        <Icon name={icon} size={17} color={p.muted} />
      </View>
      <View style={{ flex: 1, marginLeft: 12, marginRight: 8 }}>
        <Txt size={14} weight="semibold">
          {title}
        </Txt>
        <Txt size={11.5} color={p.muted} numberOfLines={1}>
          {subtitle}
        </Txt>
      </View>
      {action ? (
        <Pressable onPress={onAction} hitSlop={8}>
          <Txt size={12.5} weight="bold" color={p.link} style={{ textDecorationLine: 'underline' }}>
            {action}
          </Txt>
        </Pressable>
      ) : null}
    </View>
  );
}
