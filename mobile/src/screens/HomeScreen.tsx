import React, { useEffect, useState } from 'react';
import { Image, Pressable, ScrollView, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { AppMenu } from '../components/AppMenu';
import { CourseCard } from '../components/CourseCard';
import { Icon, IconName } from '../components/Icon';
import { PersonAvatar } from '../components/PersonAvatar';
import { PostCard } from '../components/PostCard';
import { Screen } from '../components/Screen';
import { EmptyState } from '../components/states';
import { SermonTile } from '../components/tiles';
import { Display, Overline, Txt } from '../components/Txt';
import { GuestBanner } from '../components/GuestLock';
import { Card, DateBadge, DecorCircle, HeroLabel, IconCircle, MetaLine, notify, RoundIconButton, SectionHeader, SmallPillButton } from '../components/ui';
import { Course, CycEvent, Sermon, toCourse, toEvent, toSermon } from '../data/models';
import { api } from '../lib/api';
import { useAuth } from '../lib/auth';
import { takeFlash } from '../lib/flash';
import { InterestGroup, INTEREST_GROUPS, useInterestGroups } from '../lib/groups';
import type { ChatList, Course as ApiCourse, EventItem, Home as HomeData, Page, Post, Resource } from '../lib/types';
import { useApi } from '../lib/useApi';
import { useNav } from '../navigation/types';
import { alpha, brand } from '../theme/palette';
import { useTheme } from '../theme/ThemeContext';
import { HomeSkeleton, NotificationPermissionSheet } from './SystemScreens';

type Bundle = {
  guest: boolean;
  unread: number;
  chatUnread: number;
  chapterName: string | null;
  hasChapter: boolean;
  events: CycEvent[];
  sermons: Sermon[];
  courses: Course[];
  announcements: Post[];
};

const emptyPage = <T,>(): Page<T> => ({ items: [], next_cursor: null });

/** Home: the next event, your learning, your chapter, sermons and groups. */
export default function HomeScreen() {
  const nav = useNav();
  const { isGuest, membership } = useAuth();

  useEffect(() => {
    const m = takeFlash();
    if (m) notify(m);
  }, []);

  const q = useApi<Bundle>(async () => {
    if (isGuest) {
      const [res, ev, co] = await Promise.all([
        api<Page<Resource>>('/resources', { query: { limit: 4 } }).catch(() => emptyPage<Resource>()),
        api<Page<EventItem>>('/events', { query: { limit: 8 } }).catch(() => emptyPage<EventItem>()),
        api<Page<ApiCourse>>('/courses', { query: { limit: 6 } }).catch(() => emptyPage<ApiCourse>()),
      ]);
      return {
        guest: true, unread: 0, chatUnread: 0, chapterName: null, hasChapter: false,
        events: ev.items.map((e, i) => toEvent(e, i)),
        sermons: res.items.map((r) => toSermon(r)),
        courses: co.items.map(toCourse),
        announcements: [],
      };
    }
    const [home, more, chats] = await Promise.all([
      api<HomeData>('/me/home'),
      api<Page<ApiCourse>>('/courses', { query: { limit: 6 } }).catch(() => emptyPage<ApiCourse>()),
      api<ChatList>('/chats').catch(() => null),
    ]);
    const seen = new Set(home.continue_learning.map((c) => c.id));
    const courses = [...home.continue_learning, ...more.items.filter((c) => !seen.has(c.id))];
    return {
      guest: false,
      unread: home.unread_notifications,
      chatUnread: chats?.unread_total ?? 0,
      chapterName: home.membership.chapter_name,
      hasChapter: Boolean(home.membership.chapter_id),
      events: home.upcoming_events.map((e, i) => toEvent(e, i, home.membership.chapter_name)),
      sermons: home.new_resources.map((r) => toSermon(r)),
      courses: courses.map(toCourse),
      announcements: home.announcements ?? [],
    };
  }, [isGuest, membership?.chapter_id]);

  if (!q.data) {
    return (
      <Screen>
        {q.error ? (
          <EmptyState icon="cloud-offline-outline" tone="red" title="Couldn’t load your home" body={q.error} primary={{ label: 'Try again', icon: 'refresh', onPress: q.reload }} style={{ marginTop: 80 }} />
        ) : (
          <HomeSkeleton />
        )}
      </Screen>
    );
  }
  const d = q.data;

  // Members without a chapter get a simpler home that points them to one.
  // Guests see the full member home, with sign-up where members see their own things.
  if (!d.hasChapter && !d.guest) {
    return (
      <Screen onRefresh={q.refresh} refreshing={q.refreshing}>
        <Header unread={d.unread} guest={d.guest} />
        <NoChapterHero />
        <Announcements posts={d.announcements} />
        {d.events[0] ? (
          <>
            <SectionHeader title="Coming up" action="See all" onAction={() => nav.navigate('Tabs', { screen: 'Events' })} />
            <NextUpCard event={d.events[0]} />
          </>
        ) : null}
        {d.sermons.length ? <SectionHeader title="While you look" action="All sermons" onAction={() => nav.push('SermonLibrary')} /> : null}
        {d.sermons.slice(0, 3).map((s) => (
          <SermonTile key={s.id} sermon={s} />
        ))}
        {d.courses[0] ? <StartLearningCard course={d.courses[0]} /> : null}
        <AboutCycCard />
        {!d.guest ? <NotificationPermissionSheet /> : null}
      </Screen>
    );
  }

  const next = d.events[0];
  return (
    <Screen edgeToEdge padded={false} onRefresh={q.refresh} refreshing={q.refreshing}>
      {!d.guest ? <NotificationPermissionSheet /> : null}
      <HeroHeader unread={d.unread} guest={d.guest} />
      <View style={{ paddingHorizontal: 16 }}>
        <QuickCircles chatUnread={d.chatUnread} />
        {d.guest ? <GuestBanner style={{ marginTop: 0, marginBottom: 14 }} /> : null}
        {next ? <NextUpCard event={next} /> : null}
        {!d.guest ? <Announcements posts={d.announcements} /> : null}
        {d.courses.length ? <KeepLearningCard courses={d.courses} /> : null}
        <AboutCycCard />
        <AnthemCard />
        <ChapterAndSermonRow chapterName={d.chapterName} sermon={d.sermons[0]} guest={d.guest} />
        <DonateBanner />

        {d.events.length > 1 ? (
          <>
            <SectionHeader title="Coming up" action="See all" onAction={() => nav.navigate('Tabs', { screen: 'Events' })} />
            <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginHorizontal: -16 }}>
              <View style={{ flexDirection: 'row', gap: 10, paddingHorizontal: 16 }}>
                {d.events.slice(1).map((e) => (
                  <MonthEventCard key={e.id} event={e} />
                ))}
              </View>
            </ScrollView>
          </>
        ) : null}

        <GroupsRow />
      </View>
    </Screen>
  );
}

function greeting() {
  const h = new Date().getHours();
  return h < 12 ? 'Good morning' : h < 17 ? 'Good afternoon' : 'Good evening';
}

const firstName = (name?: string | null) => (name ?? '').trim().split(/\s+/)[0] || 'friend';

/** Plain header (no chapter yet, or a guest). */
function Header({ unread, guest }: { unread: number; guest: boolean }) {
  const { p } = useTheme();
  const nav = useNav();
  const { profile } = useAuth();
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center' }}>
      {guest ? (
        <Image source={require('../../assets/cyc-crest.png')} style={{ width: 40, height: 40 }} resizeMode="contain" />
      ) : (
        <PersonAvatar name={profile?.display_name ?? '?'} uri={profile?.avatar_url} size={40} />
      )}
      <View style={{ flex: 1, marginLeft: 10 }}>
        <Txt size={11.5} color={p.muted}>
          {guest ? 'Welcome to CYC' : `${greeting()},`}
        </Txt>
        <Display size={20} numberOfLines={1}>
          {guest ? 'Have a look around' : `${firstName(profile?.display_name)} 👋`}
        </Display>
      </View>
      <RoundIconButton icon="search" onPress={() => nav.push('Search')} />
      {!guest ? (
        <>
          <View style={{ width: 8 }} />
          <RoundIconButton icon="notifications-outline" dot={unread > 0} onPress={() => nav.push('Notifications')} />
        </>
      ) : null}
    </View>
  );
}

/** Red hero: menu, your photo, greeting, search and alerts. */
function HeroHeader({ unread, guest }: { unread: number; guest: boolean }) {
  const nav = useNav();
  const insets = useSafeAreaInsets();
  const { profile } = useAuth();
  const [menu, setMenu] = useState(false);
  return (
    <View
      style={{
        backgroundColor: brand.red,
        paddingTop: insets.top + 10,
        paddingHorizontal: 16,
        paddingBottom: 20,
        borderBottomLeftRadius: 28,
        borderBottomRightRadius: 28,
        overflow: 'hidden',
      }}
    >
      <DecorCircle size={220} color={brand.gold} top={-90} right={-80} />
      <DecorCircle size={14} color={brand.green} top={12} right={150} />

      <View style={{ flexDirection: 'row', alignItems: 'center' }}>
        <RoundIconButton icon="menu" background={alpha('#FFFFFF', 0.16)} foreground="#FFFFFF" onPress={() => setMenu(true)} />
        <View style={{ marginLeft: 10, borderWidth: 2, borderColor: brand.gold, borderRadius: 23 }}>
          {guest ? (
            <View style={{ width: 42, height: 42, borderRadius: 21, backgroundColor: '#FFFFFF', alignItems: 'center', justifyContent: 'center' }}>
              <Image source={require('../../assets/cyc-crest.png')} style={{ width: 36, height: 36 }} resizeMode="contain" />
            </View>
          ) : (
            <PersonAvatar name={profile?.display_name ?? '?'} uri={profile?.avatar_url} size={42} />
          )}
        </View>
        <View style={{ flex: 1, marginLeft: 10 }}>
          <Txt size={11.5} color={alpha('#FFFFFF', 0.85)}>
            {guest ? 'Welcome to CYC,' : `${greeting()},`}
          </Txt>
          <Display size={20} color="#FFFFFF" numberOfLines={1}>
            {guest ? 'Guest 👋' : `${firstName(profile?.display_name)} 👋`}
          </Display>
        </View>
        <RoundIconButton icon="search" background="#FFFFFF" foreground={brand.ink} onPress={() => nav.push('Search')} />
        <View style={{ width: 8 }} />
        <RoundIconButton icon="notifications-outline" dot={unread > 0} background="#FFFFFF" foreground={brand.ink} onPress={() => nav.push('Notifications')} />
      </View>

      <AppMenu visible={menu} onClose={() => setMenu(false)} />
    </View>
  );
}

/** About CYC: crest, tagline and quick links. */
function AboutCycCard() {
  const { p } = useTheme();
  const nav = useNav();
  const links: { label: string; icon: IconName; go: () => void }[] = [
    { label: 'Mission', icon: 'flag', go: () => nav.push('MissionValues') },
    { label: 'Values', icon: 'checkmark-circle', go: () => nav.push('MissionValues') },
    { label: 'Leaders', icon: 'people', go: () => nav.push('Leadership') },
  ];
  return (
    <View style={{ marginTop: 12 }}>
      <SectionHeader title="About CYC" action="Learn more" onAction={() => nav.push('About')} />
      <Pressable
        onPress={() => nav.push('About')}
        style={{ backgroundColor: p.surface, borderRadius: 22, borderWidth: 1, borderColor: p.border, padding: 16 }}
      >
        <View style={{ flexDirection: 'row', alignItems: 'center' }}>
          <Image source={require('../../assets/cyc-crest.png')} style={{ width: 72, height: 72 }} />
          <View style={{ flex: 1, marginLeft: 12 }}>
            <Display size={19}>Christ Youth Club</Display>
            <Txt size={12} weight="semibold" color={p.link} style={{ fontStyle: 'italic', marginTop: 2 }}>
              Working together with Christ
            </Txt>
            <Txt size={12} color={p.muted} style={{ marginTop: 4 }}>
              A family of young believers growing in faith, friendship and service.
            </Txt>
          </View>
        </View>
        <View style={{ flexDirection: 'row', gap: 8, marginTop: 14 }}>
          {links.map((l) => (
            <Pressable
              key={l.label}
              onPress={l.go}
              style={{
                flex: 1,
                flexDirection: 'row',
                alignItems: 'center',
                justifyContent: 'center',
                height: 38,
                borderRadius: 12,
                backgroundColor: p.red.soft,
              }}
            >
              <Icon name={l.icon} size={15} color={p.red.onSoft} />
              <Txt size={12.5} weight="bold" color={p.red.onSoft} style={{ marginLeft: 6 }}>
                {l.label}
              </Txt>
            </Pressable>
          ))}
        </View>
      </Pressable>
    </View>
  );
}


/** Club anthem: opens the anthem page with the lyrics and recording. */
function AnthemCard() {
  const nav = useNav();
  const bars = [10, 18, 26, 14, 30, 20, 12, 24, 32, 16, 22, 28, 12, 20, 26, 14, 30, 18, 10, 22, 28, 16];
  return (
    <Pressable
      onPress={() => nav.push('Anthem')}
      accessibilityRole="button"
      accessibilityLabel="The CYC anthem"
      style={{ marginTop: 12, backgroundColor: brand.ink, borderRadius: 22, padding: 16, overflow: 'hidden' }}
    >
      <DecorCircle size={140} color={alpha(brand.red, 0.55)} top={-50} right={-40} />
      <DecorCircle size={60} color={alpha(brand.gold, 0.35)} top={70} right={90} />
      <View style={{ flexDirection: 'row', alignItems: 'center' }}>
        <View style={{ width: 46, height: 46, borderRadius: 14, backgroundColor: brand.gold, alignItems: 'center', justifyContent: 'center' }}>
          <Icon name="musical-notes" size={22} color={brand.ink} />
        </View>
        <View style={{ flex: 1, marginLeft: 12 }}>
          <Txt size={10.5} weight="bold" color={brand.gold}>
            CLUB ANTHEM
          </Txt>
          <Display size={19} color="#FFFFFF">
            The CYC Anthem
          </Display>
        </View>
        <View style={{ width: 50, height: 50, borderRadius: 25, backgroundColor: brand.red, alignItems: 'center', justifyContent: 'center' }}>
          <Icon name="play" size={22} color="#FFFFFF" />
        </View>
      </View>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 3, height: 34, marginTop: 14 }}>
        {bars.map((h, i) => (
          <View key={i} style={{ flex: 1, height: h, borderRadius: 2, backgroundColor: alpha('#FFFFFF', 0.3) }} />
        ))}
      </View>
      <View style={{ flexDirection: 'row', alignItems: 'center', marginTop: 8 }}>
        <Txt size={11} color={alpha('#FFFFFF', 0.7)}>
          Listen and sing along
        </Txt>
        <View style={{ flex: 1 }} />
        <Txt size={12} weight="bold" color="#FFFFFF">
          Lyrics
        </Txt>
        <Icon name="chevron-forward" size={14} color="#FFFFFF" />
      </View>
    </Pressable>
  );
}

/** Give: dues and donations through Paystack. */
function DonateBanner() {
  const nav = useNav();
  return (
    <Pressable
      onPress={() => nav.navigate('Tabs', { screen: 'Donate' })}
      style={{ marginTop: 12, backgroundColor: brand.green, borderRadius: 22, padding: 16, overflow: 'hidden', flexDirection: 'row', alignItems: 'center' }}
    >
      <DecorCircle size={120} color={alpha('#FFFFFF', 0.12)} top={-40} right={-30} />
      <View style={{ flex: 1, paddingRight: 10 }}>
        <Txt size={10.5} weight="bold" color={alpha('#FFFFFF', 0.85)}>
          SUPPORT THE MISSION
        </Txt>
        <Display size={20} color="#FFFFFF" style={{ marginTop: 2 }}>
          Dues, outreach and the club
        </Display>
        <Txt size={11} color="#FFFFFF" style={{ marginTop: 5, opacity: 0.9 }}>
          Pay securely with card, transfer or USSD.
        </Txt>
      </View>
      <View style={{ backgroundColor: '#FFFFFF', borderRadius: 999, paddingHorizontal: 16, paddingVertical: 10, flexDirection: 'row', alignItems: 'center' }}>
        <Icon name="heart" size={15} color={brand.red} />
        <Txt size={13} weight="bold" color={brand.ink} style={{ marginLeft: 5 }}>
          Give
        </Txt>
      </View>
    </Pressable>
  );
}

function QuickCircles({ chatUnread }: { chatUnread: number }) {
  const { p } = useTheme();
  const nav = useNav();
  const { mine } = useInterestGroups();
  const firstGroup = mine[0];

  const items: { label: string; icon: IconName; bg: string; fg: string; ring: boolean; dot: boolean; onPress: () => void }[] = [
    { label: 'My chapter', icon: 'people', bg: brand.red, fg: '#FFFFFF', ring: true, dot: false, onPress: () => nav.push('Chapter') },
    { label: 'Chats', icon: 'chatbubbles', bg: p.amber.strong, fg: p.amber.onStrong, ring: true, dot: chatUnread > 0, onPress: () => nav.navigate('Tabs', { screen: 'Community' }) },
    ...(firstGroup
      ? [{ label: firstGroup.name, icon: firstGroup.icon, bg: p.green.strong, fg: p.green.onStrong, ring: true, dot: false, onPress: () => nav.push('GroupDetail', { groupId: firstGroup.id }) }]
      : []),
    { label: 'Anthem', icon: 'mic', bg: brand.ink, fg: brand.gold, ring: true, dot: false, onPress: () => nav.push('Anthem') },
    { label: 'Give', icon: 'heart', bg: brand.green, fg: '#FFFFFF', ring: true, dot: false, onPress: () => nav.navigate('Tabs', { screen: 'Donate' }) },
    { label: 'About', icon: 'information', bg: '#1D4E89', fg: '#FFFFFF', ring: true, dot: false, onPress: () => nav.push('About') },
    { label: 'Join', icon: 'add', bg: 'transparent', fg: p.text, ring: false, dot: false, onPress: () => nav.push('InterestGroups') },
  ];

  return (
    <ScrollView
      horizontal
      showsHorizontalScrollIndicator={false}
      style={{ marginHorizontal: -16, marginTop: 16, marginBottom: 18 }}
      contentContainerStyle={{ gap: 14, paddingHorizontal: 16 }}
    >
      {items.map((it) => (
        <Pressable key={it.label} onPress={it.onPress} accessibilityRole="button" accessibilityLabel={it.label} style={{ alignItems: 'center', width: 62 }}>
          <View
            style={{
              width: 58,
              height: 58,
              borderRadius: 29,
              padding: 3,
              borderWidth: it.ring ? 2 : 1.2,
              borderColor: it.ring ? p.gold : p.muted,
              borderStyle: it.ring ? 'solid' : 'dashed',
            }}
          >
            <View style={{ flex: 1, borderRadius: 26, backgroundColor: it.bg, alignItems: 'center', justifyContent: 'center' }}>
              <Icon name={it.icon} size={24} color={it.fg} />
            </View>
            {it.dot && (
              <View
                style={{
                  position: 'absolute',
                  right: 0,
                  top: 0,
                  width: 12,
                  height: 12,
                  borderRadius: 6,
                  backgroundColor: brand.red,
                  borderWidth: 2,
                  borderColor: p.bg,
                }}
              />
            )}
          </View>
          <Txt size={11} weight="medium" numberOfLines={1} style={{ marginTop: 5 }}>
            {it.label}
          </Txt>
        </Pressable>
      ))}
    </ScrollView>
  );
}

function NextUpCard({ event: e }: { event: CycEvent }) {
  const nav = useNav();
  return (
    <Pressable
      onPress={() => nav.push('EventDetail', { eventId: e.id })}
      style={{ backgroundColor: brand.red, borderRadius: 22, padding: 16, overflow: 'hidden' }}
    >
      <DecorCircle size={150} color={brand.gold} top={-50} right={-50} />
      <DecorCircle size={18} color={brand.green} top={72} right={70} />
      <HeroLabel text={`NEXT UP · ${e.weekdayTime.split(' · ')[0].toUpperCase()} ${e.day} ${e.month}`} color="#FFFFFF" />
      <Display size={28} color="#FFFFFF" style={{ marginTop: 12, maxWidth: 240 }} numberOfLines={3}>
        {e.title}
      </Display>
      <View style={{ marginTop: 8 }}>
        <MetaLine icon="time-outline" text={`${e.timeRange.split(' – ')[0]} · ${e.place}`} color="#FFFFFF" size={13} />
      </View>
      <View style={{ flexDirection: 'row', alignItems: 'center', marginTop: 16 }}>
        {e.goingCount > 0 ? <AvatarStack /> : null}
        <Txt size={12} color="#FFFFFF" style={{ flex: 1, marginLeft: e.goingCount > 0 ? 8 : 0 }}>
          {e.status === 'going' ? "You're going" : e.goingCount > 0 ? `${e.goingCount} going` : 'Be the first to register'}
        </Txt>
      </View>
    </Pressable>
  );
}

function AvatarStack() {
  const colors = ['#F2C14E', '#BFEDB4', '#FFD9D3', '#FFFFFF'];
  return (
    <View style={{ width: 22 * 3 + 32, height: 32 }}>
      {colors.map((c, i) => (
        <View
          key={c}
          style={{
            position: 'absolute',
            left: i * 22,
            width: 32,
            height: 32,
            borderRadius: 16,
            backgroundColor: c,
            borderWidth: 2,
            borderColor: brand.red,
            alignItems: 'center',
            justifyContent: 'flex-end',
            overflow: 'hidden',
          }}
        >
          <View style={{ marginBottom: -3 }}>
            <Icon name="person" size={24} color={brand.ink} />
          </View>
        </View>
      ))}
    </View>
  );
}


/** "Keep learning": course cards you can swipe through, the one in progress first. */
function KeepLearningCard({ courses }: { courses: Course[] }) {
  const nav = useNav();
  return (
    <View style={{ marginTop: 6 }}>
      <SectionHeader title="Keep learning" action="All courses" onAction={() => nav.push('Courses')} />
      <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginHorizontal: -16 }}>
        <View style={{ flexDirection: 'row', gap: 12, paddingHorizontal: 16 }}>
          {courses.map((c) => (
            <CourseCard key={c.id} course={c} />
          ))}
        </View>
      </ScrollView>
    </View>
  );
}

function ChapterAndSermonRow({ chapterName, sermon: s, guest }: { chapterName: string | null; sermon?: Sermon; guest: boolean }) {
  const { p } = useTheme();
  const nav = useNav();
  return (
    <View style={{ flexDirection: 'row', gap: 10, marginTop: 12 }}>
      <Card color={p.green.soft} bordered={false} style={{ flex: 1 }} onPress={() => nav.push(guest ? 'FindChapter' : 'Chapter')}>
        <IconCircle icon="people" tone="green" strong size={34} />
        <Overline color={p.green.onSoft} style={{ marginTop: 18 }}>
          {guest ? 'CHAPTERS' : 'MY CHAPTER'}
        </Overline>
        <Display size={17} color={p.green.onSoft} style={{ marginTop: 2 }} numberOfLines={2}>
          {guest ? 'Find a chapter near you' : (chapterName ?? 'Your chapter')}
        </Display>
        <Txt size={11} color={p.green.onSoft} style={{ marginTop: 4 }}>
          {guest ? 'See where CYC meets.' : 'News, leaders and events.'}{' '}
          <Txt size={11} weight="bold" color={p.green.onSoft} style={{ textDecorationLine: 'underline' }}>
            Open
          </Txt>
        </Txt>
      </Card>
      <Card
        color={p.red.soft}
        bordered={false}
        style={{ flex: 1 }}
        onPress={() => (s ? nav.push('SermonPlayer', { sermonId: s.id }) : nav.push('SermonLibrary'))}
      >
        <IconCircle icon="play" tone="red" strong size={34} />
        <Overline color={p.red.onSoft} style={{ marginTop: 18 }}>
          {s ? 'NEW SERMON' : 'SERMONS'}
        </Overline>
        <Display size={17} color={p.red.onSoft} style={{ marginTop: 2 }} numberOfLines={2}>
          {s ? s.title : 'Sermon library'}
        </Display>
        <Txt size={11} color={p.red.onSoft} style={{ marginTop: 4 }} numberOfLines={1}>
          {s ? `${s.speaker} · ${s.duration}` : 'Listen and watch any time'}
        </Txt>
      </Card>
    </View>
  );
}

function MonthEventCard({ event }: { event: CycEvent }) {
  const { p } = useTheme();
  const nav = useNav();
  return (
    <Card style={{ width: 190, height: 112 }} onPress={() => nav.push('EventDetail', { eventId: event.id })}>
      <DateBadge month={event.month} day={event.day} tone={event.tone} size={44} />
      <View style={{ flex: 1 }} />
      <Txt size={14} weight="bold" numberOfLines={1}>
        {event.title}
      </Txt>
      <Txt size={11} color={p.muted} numberOfLines={1}>
        {event.weekdayTime} · {event.place}
      </Txt>
    </Card>
  );
}


/** Interest groups that match what you picked (saved on this phone). */
function GroupsRow() {
  const nav = useNav();
  const { suggested, statuses } = useInterestGroups();
  const list = (suggested.length ? suggested : INTEREST_GROUPS.filter((g) => !statuses[g.id])).slice(0, 6);
  if (!list.length) return null;
  return (
    <>
      <SectionHeader title="Groups you might like" action="See all" onAction={() => nav.push('InterestGroups')} />
      <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginHorizontal: -16 }}>
        <View style={{ flexDirection: 'row', gap: 10, paddingHorizontal: 16 }}>
          {list.map((g) => (
            <GroupCard key={g.id} group={g} />
          ))}
        </View>
      </ScrollView>
    </>
  );
}

function GroupCard({ group }: { group: InterestGroup }) {
  const { p } = useTheme();
  const nav = useNav();
  const { statuses, join } = useInterestGroups();
  const status = statuses[group.id];
  const label = status === 'member' ? 'Joined' : status === 'pending' ? 'Requested' : group.policy === 'approval' ? 'Request' : 'Join';
  return (
    <Card style={{ width: 165, height: 186 }} onPress={() => nav.push('GroupDetail', { groupId: group.id })}>
      <IconCircle icon={group.icon} tone={group.tone} size={42} />
      <Txt size={15} weight="bold" style={{ marginTop: 12 }}>
        {group.name}
      </Txt>
      <Txt size={11.5} color={p.muted} numberOfLines={2} style={{ marginTop: 2 }}>
        {group.description}
      </Txt>
      <View style={{ flex: 1 }} />
      <SmallPillButton label={label} filled={Boolean(status)} onPress={() => (status ? nav.push('GroupDetail', { groupId: group.id }) : void join(group))} />
    </Card>
  );
}

/** Shown on Home when the member hasn't picked a chapter yet. */
function NoChapterHero() {
  const { p, isDark } = useTheme();
  const nav = useNav();
  const t = p.green;
  return (
    <View style={{ marginTop: 16, backgroundColor: t.strong, borderRadius: 22, padding: 16, overflow: 'hidden' }}>
      <DecorCircle size={140} color={isDark ? '#5A4300' : '#FFE1A6'} top={-50} right={-40} />
      <DecorCircle size={16} color={isDark ? brand.red : brand.blush} top={80} right={80} />
      <View style={{ width: 40, height: 40, borderRadius: 20, backgroundColor: alpha(t.onStrong, 0.18), alignItems: 'center', justifyContent: 'center' }}>
        <Icon name="business-outline" size={19} color={t.onStrong} />
      </View>
      <Overline color={t.onStrong} style={{ marginTop: 14 }}>
        FIRST STEP
      </Overline>
      <Display size={30} color={t.onStrong} style={{ marginTop: 4, maxWidth: 220 }}>
        Find a CYC chapter
      </Display>
      <Txt size={12.5} color={t.onStrong} style={{ marginTop: 8, opacity: 0.9 }}>
        Your chapter shapes what you see here: events, leaders and news near you.
      </Txt>
      <Pressable
        onPress={() => nav.push('FindChapter')}
        style={{
          alignSelf: 'flex-start',
          flexDirection: 'row',
          alignItems: 'center',
          marginTop: 14,
          backgroundColor: isDark ? t.onStrong : '#FFFFFF',
          borderRadius: 20,
          paddingHorizontal: 14,
          paddingVertical: 9,
        }}
      >
        <Icon name="location-outline" size={15} color={isDark ? t.strong : brand.ink} />
        <Txt size={12.5} weight="semibold" color={isDark ? t.strong : brand.ink} style={{ marginLeft: 6 }}>
          Find a chapter near me
        </Txt>
      </Pressable>
    </View>
  );
}


function StartLearningCard({ course: c }: { course: Course }) {
  const t = useTheme().p.amber;
  const nav = useNav();
  return (
    <Card color={t.soft} bordered={false} style={{ marginTop: 2 }} onPress={() => nav.push('CourseDetail', { courseId: c.id })}>
      <View style={{ flexDirection: 'row', alignItems: 'center' }}>
        <View style={{ flex: 1 }}>
          <Overline color={t.onSoft}>START LEARNING</Overline>
          <Display size={19} color={t.onSoft} style={{ marginTop: 4 }}>
            {c.title}
          </Display>
          <Txt size={11} color={t.onSoft} style={{ marginTop: 4 }}>
            {c.lessons} lessons · at your own pace
          </Txt>
        </View>
        <View style={{ width: 42, height: 42, borderRadius: 21, backgroundColor: t.strong, alignItems: 'center', justifyContent: 'center' }}>
          <Icon name="play" size={20} color={t.onStrong} />
        </View>
      </View>
    </Card>
  );
}

/** Latest platform-wide posts from the CYC admins. Admins also get a way in to post. */
function Announcements({ posts }: { posts: Post[] }) {
  const nav = useNav();
  const { p } = useTheme();
  const { user } = useAuth();
  const isAdmin = user?.account_role === 'admin';
  const open = () => nav.push('Posts', { scope: 'platform', title: 'Announcements' });
  if (!posts.length && !isAdmin) return null;
  return (
    <>
      <SectionHeader title="From CYC International" action={posts.length ? 'See all' : undefined} onAction={open} />
      {posts.slice(0, 2).map((post) => (
        <PostCard key={post.id} post={post} lines={4} fallbackAuthor="CYC International" onPress={() => nav.push('Post', { postId: post.id, title: 'Announcement' })} />
      ))}
      {isAdmin ? (
        <Card onPress={open} style={{ marginBottom: 10, flexDirection: 'row', alignItems: 'center' }}>
          <IconCircle icon="megaphone-outline" tone="red" />
          <View style={{ flex: 1, marginLeft: 12 }}>
            <Txt size={13.5} weight="bold">
              Post to every member
            </Txt>
            <Txt size={11.5} color={p.muted}>
              Platform-wide posts show here for everyone.
            </Txt>
          </View>
          <Icon name="chevron-forward" size={18} color={p.muted} />
        </Card>
      ) : null}
    </>
  );
}
