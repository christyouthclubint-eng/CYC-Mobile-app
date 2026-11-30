import React, { useMemo, useState } from 'react';
import { Pressable, View } from 'react-native';

import { useAccountGate } from '../components/AccountGate';
import { Screen } from '../components/Screen';
import { Skeleton } from '../components/states';
import { EventRow } from '../components/tiles';
import { Display, Overline, Txt } from '../components/Txt';
import { DecorCircle, MetaLine, notify, RoundIconButton, ScreenTitle, SectionHeader, SmallPillButton, StatusPill } from '../components/ui';
import { CycEvent, toEvent } from '../data/models';
import { api, errorText } from '../lib/api';
import { joinMeeting, minutesSince, toggleRegistration } from '../lib/events';
import { dayShort, monthLong, sameDay } from '../lib/format';
import type { EventItem, Meeting, Page } from '../lib/types';
import { useApi } from '../lib/useApi';
import { useNav } from '../navigation/types';
import { brand } from '../theme/palette';
import { useTheme } from '../theme/ThemeContext';
import { EventsEmpty, EventsError } from './SystemScreens';

const TABS = ['Upcoming', 'Live now', 'Past'];

type Data = { upcoming: EventItem[]; past: EventItem[]; live: Meeting[] };

export default function EventsScreen() {
  const { p, isDark } = useTheme();
  const nav = useNav();
  const [tab, setTab] = useState(0);
  const [day, setDay] = useState<number | null>(null);

  const q = useApi<Data>(async () => {
    const [upcoming, past, live] = await Promise.all([
      api<Page<EventItem>>('/events', { query: { limit: 50 } }),
      api<Page<EventItem>>('/events', { query: { past: true, limit: 30 } }),
      api<Page<Meeting>>('/meetings', { query: { status: 'live', limit: 10 } }).catch(() => ({ items: [] as Meeting[], next_cursor: null })),
    ]);
    return { upcoming: upcoming.items, past: past.items, live: live.items };
  });

  const update = (e: EventItem) =>
    q.setData((d) => ({ ...d!, upcoming: d!.upcoming.map((x) => (x.id === e.id ? e : x)) }));

  // The next seven days, starting today.
  const week = useMemo(() => {
    const start = new Date();
    start.setHours(0, 0, 0, 0);
    return Array.from({ length: 7 }, (_, i) => new Date(start.getTime() + i * 86400000));
  }, []);

  const upcoming = q.data?.upcoming ?? [];
  const shown = day === null ? upcoming : upcoming.filter((e) => sameDay(new Date(e.starts_at), week[day]));
  const groups = useMemo(() => {
    const out: { title: string; items: CycEvent[] }[] = [];
    const weekEnd = week[6].getTime() + 86400000;
    shown.forEach((e, i) => {
      const at = new Date(e.starts_at);
      const title = at.getTime() < weekEnd ? 'This week' : `${monthLong(at)}${at.getFullYear() !== new Date().getFullYear() ? ` ${at.getFullYear()}` : ''}`;
      const last = out[out.length - 1];
      const ev = toEvent(e, i);
      if (last && last.title === title) last.items.push(ev);
      else out.push({ title, items: [ev] });
    });
    return out;
  }, [shown, week]);

  return (
    <Screen onRefresh={q.refresh} refreshing={q.refreshing}>
      <ScreenTitle
        title="Events"
        subtitle="What's on in CYC and your chapter."
        right={<RoundIconButton icon="search" onPress={() => nav.push('Search')} />}
      />

      {q.error && !q.data ? (
        <EventsError onRetry={q.reload} message={q.error} />
      ) : (
        <>
          {/* Upcoming / Live now / Past */}
          <View style={{ flexDirection: 'row', backgroundColor: p.surfaceAlt, borderRadius: 14, padding: 4 }}>
            {TABS.map((label, i) => {
              const active = i === tab;
              const count = i === 1 ? (q.data?.live.length ?? 0) : 0;
              return (
                <Pressable
                  key={label}
                  onPress={() => setTab(i)}
                  style={{
                    flex: 1,
                    height: 38,
                    borderRadius: 11,
                    alignItems: 'center',
                    justifyContent: 'center',
                    flexDirection: 'row',
                    backgroundColor: active ? (isDark ? p.bg : '#FFFFFF') : 'transparent',
                  }}
                >
                  {count ? <View style={{ width: 7, height: 7, borderRadius: 4, backgroundColor: brand.red, marginRight: 5 }} /> : null}
                  <Txt size={13} weight={active ? 'bold' : 'medium'} color={active ? p.text : p.muted}>
                    {label}
                  </Txt>
                </Pressable>
              );
            })}
          </View>

          {!q.data ? (
            <>
              <Skeleton style={{ height: 60, borderRadius: 12, marginTop: 16 }} />
              {[0, 1, 2].map((i) => (
                <Skeleton key={i} style={{ height: 84, borderRadius: 18, marginTop: 10 }} />
              ))}
            </>
          ) : tab === 0 ? (
            <>
              <Txt size={14} weight="bold" style={{ marginTop: 16, marginBottom: 10 }}>
                {monthLong(week[0])} {week[0].getFullYear()}
              </Txt>
              <View style={{ flexDirection: 'row', gap: 6 }}>
                {week.map((d, i) => {
                  const selected = i === day;
                  const hasEvent = upcoming.some((e) => sameDay(new Date(e.starts_at), d));
                  return (
                    <Pressable
                      key={d.toISOString()}
                      onPress={() => setDay(selected ? null : i)}
                      accessibilityLabel={`${dayShort(d)} ${d.getDate()}${hasEvent ? ', has events' : ''}`}
                      style={{
                        flex: 1,
                        height: 60,
                        borderRadius: 12,
                        borderWidth: 1,
                        borderColor: selected ? p.red.strong : p.border,
                        backgroundColor: selected ? p.red.strong : p.surface,
                        alignItems: 'center',
                        justifyContent: 'center',
                      }}
                    >
                      <Overline color={selected ? p.red.onStrong : p.muted}>{dayShort(d).toUpperCase()}</Overline>
                      <Txt size={16} weight="semibold" color={selected ? p.red.onStrong : p.text}>
                        {d.getDate()}
                      </Txt>
                      <View style={{ width: 4, height: 4, borderRadius: 2, marginTop: 1, backgroundColor: hasEvent ? (selected ? p.red.onStrong : p.link) : 'transparent' }} />
                    </Pressable>
                  );
                })}
              </View>

              {day === null && q.data.live[0] ? <LiveNowCard meeting={q.data.live[0]} /> : null}

              {!shown.length ? (
                day !== null ? (
                  <Txt size={13} color={p.muted} style={{ textAlign: 'center', marginTop: 30 }}>
                    Nothing on this day.{' '}
                    <Txt size={13} weight="bold" color={p.link} onPress={() => setDay(null)}>
                      Show all
                    </Txt>
                  </Txt>
                ) : (
                  <EventsEmpty onPast={() => setTab(2)} onOther={() => nav.push('FindChapter')} />
                )
              ) : null}
              {groups.map((g) => (
                <View key={g.title}>
                  <SectionHeader title={g.title} />
                  {g.items.map((e) => (
                    <EventRow key={e.id} event={e} right={<EventAction event={e} onChange={update} />} />
                  ))}
                </View>
              ))}
            </>
          ) : tab === 1 ? (
            q.data.live.length ? (
              q.data.live.map((m) => <LiveNowCard key={m.id} meeting={m} />)
            ) : (
              <Txt size={13} color={p.muted} style={{ textAlign: 'center', marginTop: 40, lineHeight: 19 }}>
                Nothing is live right now.{'\n'}When your chapter or CYC goes live, you’ll see it here.
              </Txt>
            )
          ) : q.data.past.length ? (
            <>
              <SectionHeader title="Past events" />
              {q.data.past.map((e, i) => (
                <EventRow key={e.id} event={toEvent(e, i)} />
              ))}
            </>
          ) : (
            <Txt size={13} color={p.muted} style={{ textAlign: 'center', marginTop: 40 }}>
              Past events will show here.
            </Txt>
          )}
        </>
      )}
    </Screen>
  );
}

export function LiveNowCard({ meeting: m }: { meeting: Meeting }) {
  const gate = useAccountGate();
  const [busy, setBusy] = useState(false);
  const join = async () => {
    if (!gate({ title: 'Create an account to join', text: 'Live meetings are for CYC members. It takes a minute to join.' })) return;
    setBusy(true);
    try {
      await joinMeeting(m);
    } catch (err) {
      notify("Couldn't join", errorText(err));
    } finally {
      setBusy(false);
    }
  };
  return (
    <View style={{ marginTop: 16, backgroundColor: brand.red, borderRadius: 22, padding: 16, overflow: 'hidden' }}>
      <DecorCircle size={120} color={brand.gold} top={-50} right={-40} />
      <View
        style={{
          alignSelf: 'flex-start',
          flexDirection: 'row',
          alignItems: 'center',
          backgroundColor: '#FFFFFF',
          borderRadius: 20,
          paddingHorizontal: 10,
          paddingVertical: 5,
        }}
      >
        <View style={{ width: 7, height: 7, borderRadius: 4, backgroundColor: brand.red, marginRight: 6 }} />
        <Overline color={brand.red}>{m.kind === 'livestream' ? 'LIVESTREAM' : 'LIVE NOW'}</Overline>
      </View>
      <Display size={26} color="#FFFFFF" style={{ marginTop: 12 }}>
        {m.title}
      </Display>
      <View style={{ marginTop: 8 }}>
        <MetaLine icon="videocam-outline" text={`Online · ${minutesSince(m.started_at) ?? 'Live'}`} color="#FFFFFF" size={12.5} />
      </View>
      <View style={{ flexDirection: 'row', alignItems: 'center', marginTop: 18 }}>
        <View style={{ flex: 1 }} />
        {m.can_join ? (
          <SmallPillButton label={busy ? 'Joining…' : 'Join meeting'} background="#FFFFFF" foreground={brand.red} onPress={busy ? () => undefined : join} />
        ) : (
          <Txt size={12} color="#FFFFFF">
            For chapter members
          </Txt>
        )}
      </View>
    </View>
  );
}

export function EventAction({ event, onChange }: { event: CycEvent; onChange: (e: EventItem) => void }) {
  const { p } = useTheme();
  const gate = useAccountGate();
  const [busy, setBusy] = useState(false);
  const toggle = async () => {
    if (!gate({ title: 'Create an account to register', text: 'Your place at events is saved to your account, with a reminder before it starts.' })) return;
    setBusy(true);
    try {
      onChange(await toggleRegistration(event.item));
    } catch (err) {
      notify("Couldn't update", errorText(err));
    } finally {
      setBusy(false);
    }
  };

  if (event.status === 'cancelled') return <StatusPill label="Cancelled" />;
  if (event.status === 'going') return <StatusPill label="Going" icon="checkmark" kind="success" />;
  if (event.status === 'waitlisted') return <StatusPill label="Waitlist" icon="time-outline" kind="warning" />;
  return <SmallPillButton label={busy ? '…' : event.status === 'full' ? 'Waitlist' : 'Register'} foreground={p.link} onPress={busy ? () => undefined : toggle} />;
}
