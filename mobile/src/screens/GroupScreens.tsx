import React, { useState } from 'react';
import { Pressable, Share, TextInput, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { ChipRow, InfoBanner, SelectChip } from '../components/forms';
import { Icon } from '../components/Icon';
import { PageHeader } from '../components/PageHeader';
import { Screen } from '../components/Screen';
import { EmptyState } from '../components/states';
import { Display, Overline, Txt } from '../components/Txt';
import { GroupedCard, IconCircle, OutlineButton, DecorCircle, RoundIconButton, SectionHeader, SmallPillButton, StatusPill } from '../components/ui';
import { useAuth } from '../lib/auth';
import { groupById, INTEREST_GROUPS, saveInterests, useInterestGroups } from '../lib/groups';
import { ScreenProps, useNav } from '../navigation/types';
import { fonts } from '../theme/fonts';
import { brand, tone as toneOf } from '../theme/palette';
import { useTheme } from '../theme/ThemeContext';

const PREVIEW_NOTE = 'Interest groups are new. For now your groups are saved on this phone, and leaders will see requests once groups go live.';

export function InterestGroupsScreen() {
  const { p, isDark } = useTheme();
  const nav = useNav();
  const { statuses, interests, mine, join } = useInterestGroups();
  const [cat, setCat] = useState(0);
  const [q, setQ] = useState('');
  const cats = ['All', 'For you', 'Open'];

  const others = INTEREST_GROUPS.filter((g) => !statuses[g.id])
    .filter((g) => cat === 0 || (cat === 1 ? (interests ?? []).includes(g.id) : g.policy === 'open'))
    .filter((g) => !q || `${g.name} ${g.description}`.toLowerCase().includes(q.toLowerCase()));

  return (
    <Screen>
      <PageHeader title="Interest groups" />
      <InfoBanner icon="sparkles-outline" body={PREVIEW_NOTE} />
      <View style={{ height: 44, borderRadius: 22, backgroundColor: p.surfaceAlt, flexDirection: 'row', alignItems: 'center', paddingHorizontal: 14, marginBottom: 12 }}>
        <Icon name="search" size={17} color={p.muted} />
        <TextInput
          value={q}
          onChangeText={setQ}
          placeholder="Search groups"
          placeholderTextColor={p.muted}
          style={{ flex: 1, marginLeft: 8, fontFamily: fonts.regular, fontSize: 13.5, color: p.text, padding: 0 }}
        />
      </View>
      <ChipRow items={cats} value={cat} onChange={setCat} />

      <SectionHeader title="Your groups" />
      {mine.length ? (
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 10 }}>
          {mine.map((g) => {
            const t = toneOf(p, g.tone);
            const member = statuses[g.id] === 'member';
            return (
              <Pressable
                key={g.id}
                onPress={() => nav.push('GroupDetail', { groupId: g.id })}
                style={{ width: '48%', backgroundColor: t.soft, borderRadius: 18, padding: 12, minHeight: 112 }}
              >
                <View style={{ width: 36, height: 36, borderRadius: 18, backgroundColor: t.strong, alignItems: 'center', justifyContent: 'center' }}>
                  <Icon name={g.icon} size={17} color={t.onStrong} />
                </View>
                <View style={{ flex: 1 }} />
                <Txt size={14} weight="bold" color={t.onSoft} style={{ marginTop: 14 }}>
                  {g.name}
                </Txt>
                <View
                  style={{
                    marginTop: 6,
                    alignSelf: 'flex-start',
                    backgroundColor: isDark ? 'rgba(0,0,0,0.25)' : 'rgba(255,255,255,0.7)',
                    borderRadius: 12,
                    paddingHorizontal: 8,
                    paddingVertical: 3,
                    flexDirection: 'row',
                    alignItems: 'center',
                  }}
                >
                  <Icon name={member ? 'checkmark' : 'time-outline'} size={11} color={t.onSoft} />
                  <Txt size={10} weight="semibold" color={t.onSoft} style={{ marginLeft: 3 }}>
                    {member ? 'Member' : 'Request sent'}
                  </Txt>
                </View>
              </Pressable>
            );
          })}
        </View>
      ) : (
        <Txt size={12.5} color={p.muted}>
          You haven’t joined a group yet.
        </Txt>
      )}

      <SectionHeader title={cat === 1 ? 'Suggested for you' : 'More groups'} />
      {cat === 1 ? (
        <Txt size={11.5} color={p.muted} style={{ marginTop: -6, marginBottom: 10 }}>
          Based on the interests you picked.
        </Txt>
      ) : null}
      {others.length ? (
        <GroupedCard>
          {others.map((g) => (
            <Pressable key={g.id} onPress={() => nav.push('GroupDetail', { groupId: g.id })} style={{ flexDirection: 'row', alignItems: 'center', padding: 12 }}>
              <IconCircle icon={g.icon} tone={g.tone} strong size={38} />
              <View style={{ flex: 1, marginLeft: 12, marginRight: 8 }}>
                <Txt size={14} weight="bold">
                  {g.name}
                </Txt>
                <Txt size={11} color={p.muted} numberOfLines={2}>
                  {g.description} · {g.policy === 'approval' ? 'Leader approves requests' : 'Joins straight away'}
                </Txt>
              </View>
              {g.policy === 'approval' ? (
                <SmallPillButton label="Request" foreground={p.link} onPress={() => void join(g)} />
              ) : (
                <SmallPillButton label="Join" filled onPress={() => void join(g)} />
              )}
            </Pressable>
          ))}
        </GroupedCard>
      ) : (
        <Txt size={12.5} color={p.muted} style={{ marginTop: 8 }}>
          {cat === 1 && !(interests ?? []).length ? 'Pick some interests on your profile to see suggestions.' : 'No groups match.'}
        </Txt>
      )}
    </Screen>
  );
}

export function GroupDetailScreen({ route }: ScreenProps<'GroupDetail'>) {
  const { p, isDark } = useTheme();
  const nav = useNav();
  const insets = useSafeAreaInsets();
  const { membership } = useAuth();
  const { statuses, interests, join, leave } = useInterestGroups();
  const g = groupById(route.params.groupId);

  if (!g) {
    return (
      <Screen>
        <PageHeader title="Interest group" />
        <EmptyState icon="people-outline" tone="amber" title="Group not found" body="This group isn't available any more." primary={{ label: 'All groups', onPress: () => nav.replace('InterestGroups') }} />
      </Screen>
    );
  }

  const state = statuses[g.id];
  const t = toneOf(p, g.tone === 'red' ? 'amber' : g.tone);
  const heroBtn = { background: isDark ? '#000000' : '#FFFFFF', foreground: isDark ? '#FFFFFF' : brand.ink };
  const interested = (interests ?? []).includes(g.id);

  const action = () => (state ? void leave(g) : void join(g));

  return (
    <Screen edgeToEdge padded={false}>
      <View style={{ backgroundColor: t.soft, paddingTop: insets.top + 8, paddingHorizontal: 16, paddingBottom: 20, overflow: 'hidden' }}>
        <DecorCircle size={170} color={isDark ? '#5A4300' : '#FFE1A6'} right={-60} top={insets.top + 50} />
        <View style={{ flexDirection: 'row', alignItems: 'center' }}>
          <RoundIconButton icon="arrow-back" size={38} {...heroBtn} onPress={() => nav.goBack()} />
          <View style={{ flex: 1 }} />
          <RoundIconButton icon="share-social-outline" size={38} {...heroBtn} onPress={() => Share.share({ message: `Join the ${g.name} group in CYC. ${g.description}` })} />
        </View>
        <View style={{ width: 46, height: 46, borderRadius: 23, backgroundColor: t.strong, alignItems: 'center', justifyContent: 'center', marginTop: 24 }}>
          <Icon name={g.icon} size={22} color={t.onStrong} />
        </View>
        <Overline color={t.onSoft} style={{ marginTop: 12 }}>
          INTEREST GROUP{membership?.chapter_name ? ` · ${membership.chapter_name.toUpperCase()}` : ''}
        </Overline>
        <Display size={32} color={t.onSoft} style={{ marginTop: 4 }}>
          {g.name}
        </Display>
        <Txt size={12} color={t.onSoft} style={{ marginTop: 4 }}>
          {g.description}
        </Txt>
        <View style={{ flexDirection: 'row', alignItems: 'center', marginTop: 12 }}>
          <Pressable
            onPress={action}
            style={{
              flexDirection: 'row',
              alignItems: 'center',
              backgroundColor: state === 'member' ? (isDark ? t.strong : '#1B1815') : !state ? p.primary : p.surfaceAlt,
              borderRadius: 18,
              paddingHorizontal: 12,
              paddingVertical: 6,
            }}
          >
            {state === 'member' && <Icon name="checkmark" size={13} color={isDark ? t.onStrong : '#FFFFFF'} />}
            <Txt
              size={12}
              weight="semibold"
              color={state === 'member' ? (isDark ? t.onStrong : '#FFFFFF') : !state ? p.onPrimary : p.text}
              style={{ marginLeft: state === 'member' ? 4 : 0 }}
            >
              {state === 'member' ? 'You’re a member' : !state ? (g.policy === 'approval' ? 'Request to join' : 'Join group') : 'Request sent'}
            </Txt>
          </Pressable>
          <Txt size={12} color={t.onSoft} style={{ marginLeft: 10 }}>
            {g.policy === 'approval' ? 'Leader approves requests' : 'Open to everyone'}
          </Txt>
        </View>
      </View>

      <View style={{ paddingHorizontal: 16, paddingTop: 16 }}>
        <InfoBanner icon="sparkles-outline" body={PREVIEW_NOTE} />
        {state ? (
          <OutlineButton label={state === 'member' ? 'Leave group' : 'Cancel request'} icon="exit-outline" height={44} onPress={() => void leave(g)} />
        ) : null}

        <SectionHeader title="Your interests" />
        <View style={{ flexDirection: 'row', alignItems: 'center' }}>
          <SelectChip
            label={interested ? `${g.name} is one of your interests` : `Add ${g.name} to your interests`}
            selected={interested}
            onPress={() => saveInterests(interested ? (interests ?? []).filter((x) => x !== g.id) : [...(interests ?? []), g.id])}
          />
        </View>

        <SectionHeader title="Meanwhile" />
        <GroupedCard>
          <Pressable onPress={() => nav.push('Departments')} style={{ flexDirection: 'row', alignItems: 'center', padding: 12 }}>
            <IconCircle icon="people-outline" tone="red" size={36} />
            <View style={{ flex: 1, marginLeft: 12 }}>
              <Txt size={13.5} weight="bold">
                Serve in a department
              </Txt>
              <Txt size={11} color={p.muted}>
                Departments are live now. Join one in a tap.
              </Txt>
            </View>
            <Icon name="chevron-forward" size={18} color={p.muted} />
          </Pressable>
          <Pressable onPress={() => nav.push('ChapterChat')} style={{ flexDirection: 'row', alignItems: 'center', padding: 12 }}>
            <IconCircle icon="chatbubbles-outline" tone="green" size={36} />
            <View style={{ flex: 1, marginLeft: 12 }}>
              <Txt size={13.5} weight="bold">
                Find others in the group chat
              </Txt>
              <Txt size={11} color={p.muted}>
                Say hello and meet people who share this interest.
              </Txt>
            </View>
            <Icon name="chevron-forward" size={18} color={p.muted} />
          </Pressable>
        </GroupedCard>
        {state === 'pending' ? (
          <View style={{ marginTop: 12 }}>
            <StatusPill label="Request saved" icon="time-outline" kind="warning" />
          </View>
        ) : null}
        <View style={{ height: 20 }} />
      </View>
    </Screen>
  );
}
