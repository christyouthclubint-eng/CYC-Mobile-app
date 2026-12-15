import React, { useEffect, useState } from 'react';
import { ActivityIndicator, Pressable, ScrollView, TextInput, View } from 'react-native';

import { useAccountGate } from '../components/AccountGate';
import { GuestButtons } from '../components/GuestLock';
import { ChatThumb } from '../components/ChatThumb';
import { Icon, IconName } from '../components/Icon';
import { BottomSheet } from '../components/overlays';
import { PersonAvatar } from '../components/PersonAvatar';
import { Screen } from '../components/Screen';
import { EmptyState, Skeleton } from '../components/states';
import { Display, Txt } from '../components/Txt';
import { notify, PrimaryButton, RoundIconButton, SectionHeader } from '../components/ui';
import { api, errorText } from '../lib/api';
import { useAuth } from '../lib/auth';
import { chatColor, chatTime, previewText } from '../lib/chat';
import { useInterestGroups } from '../lib/groups';
import type { ChatList, ChatPerson, ChatSummary } from '../lib/types';
import { useApi } from '../lib/useApi';
import { useNav } from '../navigation/types';
import { fonts } from '../theme/fonts';
import { brand, tone as toneOf } from '../theme/palette';
import { useTheme } from '../theme/ThemeContext';

export default function CommunityScreen() {
  const { p } = useTheme();
  const nav = useNav();
  const { profile, membership, isGuest } = useAuth();
  const { mine } = useInterestGroups();
  const [composing, setComposing] = useState(false);
  const gate = useAccountGate();
  const q = useApi(() => (isGuest ? Promise.resolve<ChatList | null>(null) : api<ChatList>('/chats')), [isGuest]);

  // Keep the list fresh while the tab is open.
  useEffect(() => {
    if (isGuest) return;
    const t = setInterval(() => {
      api<ChatList>('/chats')
        .then((l) => q.setData(l))
        .catch(() => undefined);
    }, 15000);
    return () => clearInterval(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isGuest]);

  const circles: { label: string; icon: IconName; bg?: string; go: () => void }[] = [
    ...(membership?.department_id
      ? [{ label: membership.department_name ?? 'Department', icon: 'people' as IconName, bg: brand.red, go: () => nav.push('DepartmentDetail', { deptId: membership.department_id! }) }]
      : [{ label: 'Departments', icon: 'people-outline' as IconName, bg: brand.red, go: () => nav.push('Departments') }]),
    ...mine.map((g) => ({ label: g.name, icon: g.icon, bg: toneOf(p, g.tone).strong, go: () => nav.push('GroupDetail', { groupId: g.id }) })),
    { label: 'My chapter', icon: 'business', bg: brand.green, go: () => nav.push('Chapter') },
  ];

  const data = q.data;
  const unreadDms = data?.direct.filter((c) => c.unread_count > 0).length ?? 0;
  const everyone = data?.groups.find((g) => g.kind === 'international') ?? data?.groups[0];

  return (
    <View style={{ flex: 1, backgroundColor: p.bg }}>
      <Screen padded={false} onRefresh={q.refresh} refreshing={q.refreshing}>
        {/* Header: your photo, name, search */}
        <View style={{ flexDirection: 'row', alignItems: 'center', paddingHorizontal: 16, paddingTop: 8 }}>
          <PersonAvatar name={profile?.display_name ?? 'Guest'} uri={profile?.avatar_url} size={52} />
          <View style={{ flex: 1, marginLeft: 12 }}>
            <Txt size={12} color={p.muted}>
              Community
            </Txt>
            <Display size={24} numberOfLines={1}>
              {isGuest ? 'Guest' : (profile?.display_name ?? '').split(' ')[0] || 'Community'}
            </Display>
          </View>
          <RoundIconButton icon="search" onPress={() => nav.push('Search')} />
        </View>

        {/* My department & groups */}
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ paddingHorizontal: 16, paddingTop: 16, paddingBottom: 18, gap: 14 }}>
          {circles.map((c) => (
            <Circle key={c.label} label={c.label} icon={c.icon} bg={c.bg} onPress={c.go} />
          ))}
          <Circle label="Join" icon="add" onPress={() => nav.push('InterestGroups')} />
        </ScrollView>

        {
          <>
            {/* Group chats: my country first, then the international group */}
            <View style={{ paddingHorizontal: 16 }}>
              <SectionHeader title="Group chats" />
            </View>
            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ paddingHorizontal: 16, gap: 12, paddingBottom: 4 }}>
              {!isGuest && !data && !q.error ? [0, 1].map((i) => <Skeleton key={i} style={{ width: 270, height: 150, borderRadius: 22 }} />) : null}
              {(isGuest ? GUEST_GROUPS : (data?.groups ?? [])).map((g) => (
                <GroupCard key={g.id} chat={g} locked={isGuest} />
              ))}
            </ScrollView>
            {!isGuest && q.error && !data ? (
              <View style={{ paddingHorizontal: 16 }}>
                <EmptyState icon="cloud-offline-outline" tone="red" title="Couldn’t load chats" body={q.error} primary={{ label: 'Try again', icon: 'refresh', onPress: q.reload }} />
              </View>
            ) : null}

            {/* Personal messages */}
            <View
              style={{
                marginTop: 20,
                backgroundColor: p.surface,
                borderTopLeftRadius: 28,
                borderTopRightRadius: 28,
                paddingTop: 18,
                paddingBottom: 80,
                minHeight: 420,
              }}
            >
              <View style={{ flexDirection: 'row', alignItems: 'center', paddingHorizontal: 20, marginBottom: 6 }}>
                <Display size={19} style={{ flex: 1 }}>
                  Messages
                </Display>
                {unreadDms ? (
                  <Txt size={12.5} weight="semibold" color={p.link}>
                    {unreadDms} unread
                  </Txt>
                ) : null}
              </View>
              {isGuest ? (
                <View style={{ paddingHorizontal: 20, paddingTop: 10 }}>
                  <View style={{ flexDirection: 'row', alignItems: 'center', marginBottom: 14 }}>
                    <Icon name="lock-closed-outline" size={16} color={p.muted} />
                    <Txt size={13} color={p.muted} style={{ marginLeft: 8, flex: 1, lineHeight: 19 }}>
                      Message other members once you have an account.
                    </Txt>
                  </View>
                  <GuestButtons />
                </View>
              ) : null}
              {data && !data.direct.length ? (
                <Txt size={13} color={p.muted} style={{ paddingHorizontal: 20, paddingTop: 10, lineHeight: 19 }}>
                  No messages yet. Tap the pencil to message someone, or open a member’s profile from a group chat.
                </Txt>
              ) : null}
              {(data?.direct ?? []).map((c) => (
                <DmRow key={c.id} chat={c} />
              ))}
            </View>
          </>
        }
      </Screen>

      {/* New message button */}
      {isGuest || everyone ? (
        <Pressable
          onPress={() => gate({ title: 'Create an account to chat', text: 'Members can message each other once they have an account.' }) && setComposing(true)}
          accessibilityLabel="New message"
          style={{
            position: 'absolute',
            right: 20,
            bottom: 20,
            width: 58,
            height: 58,
            borderRadius: 29,
            backgroundColor: brand.red,
            alignItems: 'center',
            justifyContent: 'center',
            shadowColor: brand.red,
            shadowOpacity: 0.35,
            shadowRadius: 12,
            shadowOffset: { width: 0, height: 6 },
            elevation: 6,
          }}
        >
          <Icon name="create-outline" size={24} color="#FFFFFF" />
        </Pressable>
      ) : null}
      {everyone ? <NewMessageSheet visible={composing} onClose={() => setComposing(false)} searchIn={everyone.id} /> : null}
    </View>
  );
}

/** Pick a member to message. */
function NewMessageSheet({ visible, onClose, searchIn }: { visible: boolean; onClose: () => void; searchIn: string }) {
  const { p } = useTheme();
  const nav = useNav();
  const [query, setQuery] = useState('');
  const [people, setPeople] = useState<ChatPerson[] | null>(null);
  const [opening, setOpening] = useState<string | null>(null);

  useEffect(() => {
    if (!visible) return;
    const t = setTimeout(() => {
      api<ChatPerson[]>(`/chats/${searchIn}/members`, { query: { q: query.trim() || undefined, limit: 30 } })
        .then(setPeople)
        .catch(() => setPeople([]));
    }, 250);
    return () => clearTimeout(t);
  }, [query, visible, searchIn]);

  const open = async (person: ChatPerson) => {
    setOpening(person.user_id);
    try {
      const chat = await api<ChatSummary>('/chats/direct', { method: 'POST', body: { user_id: person.user_id } });
      onClose();
      nav.push('ChapterChat', { chatId: chat.id });
    } catch (e) {
      notify("Couldn't open the chat", errorText(e));
    } finally {
      setOpening(null);
    }
  };

  return (
    <BottomSheet visible={visible} onClose={onClose}>
      <Display size={19}>New message</Display>
      <View style={{ height: 44, borderRadius: 22, backgroundColor: p.surfaceAlt, flexDirection: 'row', alignItems: 'center', paddingHorizontal: 14, marginTop: 12, marginBottom: 8 }}>
        <Icon name="search" size={17} color={p.muted} />
        <TextInput
          value={query}
          onChangeText={setQuery}
          placeholder="Search members by name"
          placeholderTextColor={p.muted}
          autoFocus
          style={{ flex: 1, marginLeft: 8, fontFamily: fonts.regular, fontSize: 13.5, color: p.text, padding: 0 }}
        />
      </View>
      <ScrollView style={{ maxHeight: 420 }} keyboardShouldPersistTaps="handled">
        {people === null ? <ActivityIndicator style={{ marginTop: 20 }} color={p.primary} /> : null}
        {people && !people.length ? (
          <Txt size={13} color={p.muted} style={{ textAlign: 'center', marginTop: 20 }}>
            No members found.
          </Txt>
        ) : null}
        {(people ?? []).map((m) => (
          <Pressable key={m.user_id} onPress={() => open(m)} style={{ flexDirection: 'row', alignItems: 'center', paddingVertical: 10 }}>
            <PersonAvatar name={m.display_name} uri={m.avatar_url} size={42} />
            <View style={{ flex: 1, marginLeft: 12 }}>
              <Txt size={14} weight="bold">
                {m.display_name}
              </Txt>
              {m.subtitle ? (
                <Txt size={11.5} color={p.muted}>
                  {m.subtitle}
                </Txt>
              ) : null}
            </View>
            {opening === m.user_id ? <ActivityIndicator color={p.primary} /> : <Icon name="chatbubble-outline" size={18} color={p.muted} />}
          </Pressable>
        ))}
      </ScrollView>
      <PrimaryButton label="Close" height={44} style={{ marginTop: 10 }} onPress={onClose} />
    </BottomSheet>
  );
}

/** Round icon with a label underneath (same style as the Home screen row). */
function Circle({ label, icon, bg, dot, onPress }: { label: string; icon: IconName; bg?: string; dot?: boolean; onPress: () => void }) {
  const { p } = useTheme();
  const filled = !!bg;
  return (
    <Pressable onPress={onPress} style={{ alignItems: 'center', width: 64 }}>
      <View
        style={{
          width: 58,
          height: 58,
          borderRadius: 29,
          padding: 3,
          borderWidth: filled ? 2 : 1.2,
          borderColor: filled ? p.gold : p.muted,
          borderStyle: filled ? 'solid' : 'dashed',
        }}
      >
        <View
          style={{
            flex: 1,
            borderRadius: 26,
            backgroundColor: bg ?? 'transparent',
            alignItems: 'center',
            justifyContent: 'center',
          }}
        >
          <Icon name={icon} size={24} color={filled ? '#FFFFFF' : p.text} />
        </View>
        {dot && (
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
        {label}
      </Txt>
    </Pressable>
  );
}

/** What a guest sees: the two group chats, locked. */
const GUEST_GROUPS: ChatSummary[] = [
  { id: 'guest-country', kind: 'country', title: 'Your country group', subtitle: '', member_count: 0, unread_count: 0, last_message: null, last_message_at: null, other: null },
  { id: 'guest-international', kind: 'international', title: 'CYC International', subtitle: '', member_count: 0, unread_count: 0, last_message: null, last_message_at: null, other: null },
];

function GroupCard({ chat, locked = false }: { chat: ChatSummary; locked?: boolean }) {
  const { p } = useTheme();
  const nav = useNav();
  const color = chatColor(chat);
  return (
    <Pressable
      onPress={() => nav.push('ChapterChat', { chatId: chat.id })}
      style={{ width: 270, backgroundColor: p.surface, borderRadius: 22, borderWidth: 1, borderColor: p.border, padding: 14 }}
    >
      <View style={{ flexDirection: 'row', alignItems: 'center' }}>
        <ChatThumb chat={chat} size={48} rounded={12} />
        <View style={{ flex: 1, marginLeft: 10 }}>
          <View style={{ width: 18, height: 4, borderRadius: 2, backgroundColor: color, marginBottom: 4 }} />
          <Txt size={15} weight="bold" numberOfLines={1}>
            {chat.title}
          </Txt>
          <Txt size={11} color={p.muted} numberOfLines={1}>
            {chat.kind === 'country' ? 'Your country' : 'Worldwide'}
          </Txt>
        </View>
        <UnreadBadge count={chat.unread_count} />
      </View>
      <Txt size={13} color={p.muted} numberOfLines={1} style={{ marginTop: 12 }}>
        {locked ? 'Join the conversation with a free account.' : previewText(chat.last_message)}
      </Txt>
      <View style={{ flexDirection: 'row', alignItems: 'center', marginTop: 12 }}>
        <Icon name={locked ? 'lock-closed-outline' : 'people-outline'} size={14} color={p.muted} />
        <Txt size={11} color={p.muted} style={{ marginLeft: 5 }}>
          {locked ? 'Members only' : `${chat.member_count.toLocaleString()} ${chat.member_count === 1 ? 'member' : 'members'}`}
        </Txt>
        <Txt size={11} color={p.muted} style={{ marginLeft: 'auto' }}>
          {chatTime(chat.last_message_at)}
        </Txt>
      </View>
    </Pressable>
  );
}

function DmRow({ chat }: { chat: ChatSummary }) {
  const { p } = useTheme();
  const nav = useNav();
  const name = chat.other?.display_name ?? chat.title;
  return (
    <Pressable
      onPress={() => nav.push('ChapterChat', { chatId: chat.id })}
      style={({ pressed }) => ({
        flexDirection: 'row',
        alignItems: 'center',
        paddingHorizontal: 20,
        paddingVertical: 11,
        backgroundColor: pressed ? p.surfaceAlt : 'transparent',
      })}
    >
      <PersonAvatar name={name} uri={chat.other?.avatar_url} size={54} />
      <View style={{ flex: 1, marginLeft: 14, marginRight: 8 }}>
        <Txt size={15} weight={chat.unread_count ? 'bold' : 'semibold'} numberOfLines={1}>
          {name}
        </Txt>
        <Txt size={13} color={chat.unread_count ? p.text : p.muted} numberOfLines={1}>
          {previewText(chat.last_message, true)}
        </Txt>
      </View>
      <View style={{ alignItems: 'flex-end', alignSelf: 'stretch', justifyContent: 'center' }}>
        <Txt size={11.5} color={chat.unread_count ? p.link : p.muted} weight={chat.unread_count ? 'semibold' : 'regular'}>
          {chatTime(chat.last_message_at)}
        </Txt>
        <View style={{ height: 6 }} />
        <UnreadBadge count={chat.unread_count} />
      </View>
    </Pressable>
  );
}

function UnreadBadge({ count }: { count: number }) {
  if (!count) return <View style={{ height: 20 }} />;
  return (
    <View
      style={{
        minWidth: 20,
        height: 20,
        borderRadius: 10,
        paddingHorizontal: 5,
        backgroundColor: brand.red,
        alignItems: 'center',
        justifyContent: 'center',
      }}
    >
      <Txt size={10.5} weight="bold" color="#FFFFFF">
        {count}
      </Txt>
    </View>
  );
}
