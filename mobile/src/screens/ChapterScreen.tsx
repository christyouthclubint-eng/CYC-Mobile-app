import React, { useEffect, useState } from 'react';
import { Linking, Pressable, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { useAccountGate } from '../components/AccountGate';
import { Icon } from '../components/Icon';
import { Dialog } from '../components/overlays';
import { PageHeader } from '../components/PageHeader';
import { PersonAvatar } from '../components/PersonAvatar';
import { PostCard } from '../components/PostCard';
import { Screen } from '../components/Screen';
import { EmptyState, Skeleton } from '../components/states';
import { EventRow } from '../components/tiles';
import { Display, Overline, Txt } from '../components/Txt';
import { Card, DecorCircle, GroupedCard, notify, PrimaryButton, RoundIconButton, SectionHeader, StatusPill } from '../components/ui';
import { toEvent } from '../data/models';
import { api, errorText } from '../lib/api';
import { useAuth } from '../lib/auth';
import { openMap } from '../lib/chapters';
import { countryName, distanceKm, kmLabel, savedPlace } from '../lib/location';
import { useNames } from '../lib/people';
import type { Chapter, EventItem, Leader, Page, Post } from '../lib/types';
import { useApi } from '../lib/useApi';
import { ScreenProps, useNav } from '../navigation/types';
import { alpha, brand } from '../theme/palette';
import { useTheme } from '../theme/ThemeContext';
import { InfoRow } from './EventDetailScreen';

const ROLE_LABELS: Record<string, string> = {
  coordinator: 'Chapter coordinator',
  leader: 'Chapter leader',
  assistant: 'Assistant leader',
  secretary: 'Secretary',
  treasurer: 'Treasurer',
  moderator: 'Moderator',
};
const roleLabel = (r: string) => ROLE_LABELS[r] ?? r.replace(/_/g, ' ').replace(/^./, (c) => c.toUpperCase());

/** A chapter's page. Leave out the id to open your own chapter. */
export default function ChapterScreen({ route }: ScreenProps<'Chapter'>) {
  const { membership } = useAuth();
  const id = route.params?.chapterId ?? membership?.chapter_id ?? null;
  if (!id) return <NoChapter />;
  return <ChapterPage id={id} />;
}

function NoChapter() {
  const nav = useNav();
  return (
    <Screen>
      <PageHeader title="My chapter" />
      <EmptyState
        icon="business-outline"
        tone="green"
        title="You haven’t joined a chapter yet"
        body="Your chapter is where you get news, events and leaders near you. Find the one you attend."
        primary={{ label: 'Find a chapter', icon: 'location-outline', onPress: () => nav.replace('FindChapter') }}
      />
    </Screen>
  );
}

function ChapterPage({ id }: { id: string }) {
  const { p, isDark } = useTheme();
  const nav = useNav();
  const insets = useSafeAreaInsets();
  const gate = useAccountGate();
  const { membership, reload } = useAuth();
  const [km, setKm] = useState<number | null>(null);
  const [confirm, setConfirm] = useState(false);
  const [joining, setJoining] = useState(false);

  const q = useApi(async () => {
    const [chapter, leaders, events] = await Promise.all([
      api<Chapter>(`/chapters/${id}`),
      api<Leader[]>(`/chapters/${id}/leaders`).catch(() => [] as Leader[]),
      api<Page<EventItem>>('/events', { query: { chapter_id: id, limit: 5 } }).catch(() => ({ items: [] as EventItem[], next_cursor: null })),
    ]);
    const posts = chapter.is_mine
      ? await api<Page<Post>>(`/chapters/${id}/posts`, { query: { limit: 3 } }).catch(() => ({ items: [] as Post[], next_cursor: null }))
      : { items: [] as Post[], next_cursor: null };
    return { chapter, leaders, events: events.items, posts: posts.items };
  }, [id]);
  const names = useNames((q.data?.posts ?? []).map((x) => x.author_id));

  const c = q.data?.chapter;
  useEffect(() => {
    if (!c) return;
    savedPlace().then((pl) => pl && setKm(distanceKm(pl, c)));
  }, [c]);

  if (!c) {
    return (
      <Screen>
        <PageHeader title="Chapter" />
        {q.error ? (
          <EmptyState icon="business-outline" tone="red" title="Couldn’t load this chapter" body={q.error} primary={{ label: 'Try again', icon: 'refresh', onPress: q.reload }} />
        ) : (
          <>
            <Skeleton style={{ height: 220, borderRadius: 22 }} />
            <Skeleton style={{ height: 150, borderRadius: 18, marginTop: 14 }} />
          </>
        )}
      </Screen>
    );
  }

  const canJoin = !membership?.chapter_id;
  const otherChapter = !c.is_mine && membership?.chapter_id ? membership.chapter_name : null;
  const where = [c.city, c.state, countryName(c.country_code)].filter(Boolean).join(', ');
  const place = [c.venue, c.address].filter(Boolean).join(', ');
  const t = p.green;

  const join = async () => {
    setJoining(true);
    try {
      await api('/me/chapter', { method: 'PUT', body: { chapter_id: c.id } });
      await reload();
      setConfirm(false);
      notify(`Welcome to ${c.name}!`, "You're now a member.");
      q.reload();
    } catch (err) {
      notify("Couldn't join", errorText(err));
    } finally {
      setJoining(false);
    }
  };

  const footer = canJoin ? (
    <View style={{ paddingHorizontal: 16, paddingTop: 12, paddingBottom: Math.max(insets.bottom, 12), borderTopWidth: 1, borderTopColor: p.border, backgroundColor: p.bg }}>
      <PrimaryButton
        label="Join this chapter"
        icon="person-add-outline"
        height={46}
        onPress={() => gate({ title: 'Create an account to join', text: 'Members get news, events and departments from their chapter.' }) && setConfirm(true)}
      />
      <Txt size={11} color={p.muted} style={{ textAlign: 'center', marginTop: 6 }}>
        You can only belong to one chapter. Join the one you attend.
      </Txt>
    </View>
  ) : null;

  return (
    <Screen edgeToEdge padded={false} footer={footer} onRefresh={q.refresh} refreshing={q.refreshing}>
      {/* hero */}
      <View style={{ backgroundColor: t.strong, paddingTop: insets.top + 8, paddingHorizontal: 16, paddingBottom: 22, overflow: 'hidden' }}>
        <DecorCircle size={200} color={isDark ? '#5A4300' : '#FFE1A6'} right={-70} top={insets.top + 80} />
        <DecorCircle size={20} color={brand.blush} right={140} top={insets.top + 60} />
        <View style={{ flexDirection: 'row' }}>
          <RoundIconButton icon="arrow-back" size={38} background={alpha('#FFFFFF', 0.9)} foreground={brand.ink} onPress={() => nav.goBack()} />
        </View>
        <Overline color={t.onStrong} style={{ marginTop: 34 }}>
          CYC CHAPTER{c.is_mine ? ' · YOURS' : ''}
        </Overline>
        <Display size={32} color={t.onStrong} style={{ marginTop: 4, maxWidth: 280 }}>
          {c.name}
        </Display>
        <Txt size={12.5} color={t.onStrong} style={{ marginTop: 6, opacity: 0.9 }}>
          {[where, kmLabel(km)].filter(Boolean).join(' · ')}
        </Txt>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, marginTop: 12 }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', backgroundColor: alpha(t.onStrong, 0.16), borderRadius: 20, paddingHorizontal: 10, paddingVertical: 5 }}>
            <Icon name="people" size={13} color={t.onStrong} />
            <Txt size={12} weight="semibold" color={t.onStrong} style={{ marginLeft: 5 }}>
              {c.member_count} {c.member_count === 1 ? 'member' : 'members'}
            </Txt>
          </View>
          {c.is_mine ? <StatusPill label="Member" icon="checkmark" kind="success" /> : null}
        </View>
      </View>

      <View style={{ paddingHorizontal: 16, paddingTop: 16 }}>
        {otherChapter ? (
          <Card color={p.amber.soft} bordered={false} style={{ marginBottom: 12 }}>
            <Txt size={12.5} color={p.amber.onSoft} style={{ lineHeight: 18 }}>
              You’re a member of {otherChapter}. Members belong to one chapter, so you can visit this one but not join it.
            </Txt>
          </Card>
        ) : null}

        {c.is_mine ? (
          <View style={{ flexDirection: 'row', gap: 10, marginBottom: 12 }}>
            <QuickAction icon="chatbubbles-outline" label="Chapter chat" onPress={() => nav.push('ChapterChat')} />
            <QuickAction icon="people-outline" label="Departments" onPress={() => nav.push('Departments')} />
            <QuickAction icon="heart-outline" label="Pay dues" onPress={() => nav.navigate('Tabs', { screen: 'Donate' })} />
          </View>
        ) : null}

        <GroupedCard>
          {c.meeting_schedule || c.meeting_time ? (
            <InfoRow icon="time-outline" title={c.meeting_schedule ?? 'Meetings'} subtitle={c.meeting_time ?? 'Ask a leader for times'} />
          ) : null}
          <InfoRow
            icon="location-outline"
            title={c.venue ?? c.city ?? 'Venue to be announced'}
            subtitle={place || where}
            action={place || c.latitude != null ? 'Directions' : undefined}
            onAction={() => openMap(c)}
          />
          {c.contact_email ? (
            <InfoRow icon="mail-outline" title="Email the chapter" subtitle={c.contact_email} action="Email" onAction={() => Linking.openURL(`mailto:${c.contact_email}`)} />
          ) : null}
          {c.contact_phone ? (
            <InfoRow icon="call-outline" title="Call the chapter" subtitle={c.contact_phone} action="Call" onAction={() => Linking.openURL(`tel:${c.contact_phone}`)} />
          ) : null}
        </GroupedCard>

        {c.description ? (
          <>
            <SectionHeader title="About" />
            <Txt size={13.5} color={p.muted} style={{ lineHeight: 20 }}>
              {c.description}
            </Txt>
          </>
        ) : null}

        {c.is_mine ? (
          <>
            <SectionHeader
              title="Chapter posts"
              action="See all"
              onAction={() => nav.push('Posts', { scope: 'chapter', id: c.id, title: c.name })}
            />
            {q.data!.posts.length ? (
              q.data!.posts.map((post) => (
                <PostCard
                  key={post.id}
                  post={post}
                  lines={4}
                  fallbackAuthor={names[post.author_id] ?? 'Chapter member'}
                  onPress={() => nav.push('Post', { postId: post.id, title: c.name })}
                />
              ))
            ) : (
              <Card onPress={() => nav.push('Posts', { scope: 'chapter', id: c.id, title: c.name })} style={{ marginBottom: 10 }}>
                <Txt size={13} color={p.muted}>
                  No posts yet. Tap to write the first one.
                </Txt>
              </Card>
            )}
          </>
        ) : null}

        {q.data!.events.length ? (
          <>
            <SectionHeader title="Coming up" />
            {q.data!.events.map((e, i) => (
              <EventRow key={e.id} event={toEvent(e, i, c.name)} />
            ))}
          </>
        ) : null}

        {q.data!.leaders.length ? (
          <>
            <SectionHeader title="Leaders" />
            <GroupedCard>
              {q.data!.leaders.map((l) => (
                <Pressable key={`${l.user_id}-${l.role}`} onPress={() => nav.push('Person', { userId: l.user_id })} style={{ flexDirection: 'row', alignItems: 'center', padding: 12 }}>
                  <PersonAvatar name={l.display_name} size={40} />
                  <View style={{ flex: 1, marginLeft: 12 }}>
                    <Txt size={14} weight="bold">
                      {l.display_name}
                    </Txt>
                    <Txt size={11.5} color={p.muted}>
                      {roleLabel(l.role)}
                    </Txt>
                  </View>
                  <Icon name="chevron-forward" size={18} color={p.muted} />
                </Pressable>
              ))}
            </GroupedCard>
          </>
        ) : null}
        <View style={{ height: 20 }} />
      </View>

      <Dialog
        visible={confirm}
        icon="business-outline"
        tone="green"
        title={`Join ${c.name}?`}
        body="You can only belong to one chapter, and you can't switch later. Join the one you attend."
        confirmLabel="Join chapter"
        busy={joining}
        onConfirm={join}
        onCancel={() => setConfirm(false)}
      />
    </Screen>
  );
}

function QuickAction({ icon, label, onPress }: { icon: 'chatbubbles-outline' | 'people-outline' | 'heart-outline'; label: string; onPress: () => void }) {
  const { p } = useTheme();
  return (
    <Card padding={12} style={{ flex: 1, alignItems: 'center' }} onPress={onPress}>
      <Icon name={icon} size={20} color={p.text} />
      <Txt size={11.5} weight="semibold" style={{ marginTop: 4, textAlign: 'center' }}>
        {label}
      </Txt>
    </Card>
  );
}
