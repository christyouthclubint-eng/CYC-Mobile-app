import * as ImagePicker from 'expo-image-picker';
import * as WebBrowser from 'expo-web-browser';
import {
  RecordingPresets,
  requestRecordingPermissionsAsync,
  setAudioModeAsync,
  useAudioPlayer,
  useAudioPlayerStatus,
  useAudioRecorder,
  useAudioRecorderState,
} from 'expo-audio';
import React, { useCallback, useEffect, useRef, useState } from 'react';
import { ActivityIndicator, Image, KeyboardAvoidingView, Platform, Pressable, ScrollView, type ScrollViewInstance, TextInput, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { useAccountGate } from '../components/AccountGate';
import { ChatThumb } from '../components/ChatThumb';
import { Icon, IconName } from '../components/Icon';
import { Dialog } from '../components/overlays';
import { PersonAvatar, colorFor } from '../components/PersonAvatar';
import { EmptyState } from '../components/states';
import { Txt } from '../components/Txt';
import { notify, RoundIconButton } from '../components/ui';
import { api, errorText } from '../lib/api';
import { useAuth } from '../lib/auth';
import { chatTime, dayLabel, deleteMessage, markRead, react, REACTIONS, recordingType, sendMessage, uploadAttachment } from '../lib/chat';
import { clock } from '../lib/format';
import type { ChatList, ChatMessage, ChatMessageKind, ChatMessagePage, ChatSummary } from '../lib/types';
import { ScreenProps, useNav } from '../navigation/types';
import { alpha, brand } from '../theme/palette';
import { useTheme } from '../theme/ThemeContext';

const RED = '#9A0000';
const GOLD = '#6B4E00';
const GREEN = '#2E6A34';
const POLL_MS = 4000;

/** A message on screen: saved ones, plus ones still sending. */
type Shown = ChatMessage & { pending?: boolean; failed?: boolean; localUri?: string };

const sortByTime = (list: Shown[]) => [...list].sort((a, b) => a.created_at.localeCompare(b.created_at));
const merge = (list: Shown[], incoming: ChatMessage[]) => {
  const byId = new Map(list.map((m) => [m.id, m]));
  incoming.forEach((m) => byId.set(m.id, m));
  return sortByTime([...byId.values()]);
};

export default function ChapterChatScreen({ route }: ScreenProps<'ChapterChat'>) {
  const gate = useAccountGate();
  const { isGuest } = useAuth();
  const allowed = !isGuest;
  useEffect(() => {
    if (isGuest) gate({ title: 'Create an account to chat', text: 'Chats are for CYC members. Create a free account to say hello.' });
  }, [isGuest, gate]);
  const [chatId, setChatId] = useState<string | null>(route.params?.chatId ?? null);
  const [error, setError] = useState('');

  // No chat given: open your country group (or the international one).
  useEffect(() => {
    if (chatId || !allowed) return;
    api<ChatList>('/chats')
      .then((l) => {
        const g = l.groups.find((c) => c.kind === 'country') ?? l.groups[0];
        if (g) setChatId(g.id);
        else setError('There are no group chats yet.');
      })
      .catch((e) => setError(errorText(e)));
  }, [chatId, allowed]);

  if (!allowed) return <ChatShell title="Chats" error="Create an account to chat with other members." />;
  if (!chatId) return <ChatShell title="Chat" error={error} />;
  return <Conversation chatId={chatId} />;
}

function ChatShell({ title, error }: { title: string; error?: string }) {
  const { p } = useTheme();
  const nav = useNav();
  const insets = useSafeAreaInsets();
  return (
    <View style={{ flex: 1, backgroundColor: p.bg, paddingTop: insets.top + 8, paddingHorizontal: 12 }}>
      <View style={{ flexDirection: 'row', alignItems: 'center' }}>
        <RoundIconButton icon="chevron-back" onPress={() => nav.goBack()} size={36} />
        <Txt size={16} weight="bold" style={{ marginLeft: 10 }}>
          {title}
        </Txt>
      </View>
      {error ? (
        <EmptyState icon="chatbubbles-outline" tone="amber" title="Can’t open this chat" body={error} style={{ marginTop: 60 }} />
      ) : (
        <ActivityIndicator style={{ marginTop: 80 }} color={p.primary} />
      )}
    </View>
  );
}

function Conversation({ chatId }: { chatId: string }) {
  const { p } = useTheme();
  const nav = useNav();
  const insets = useSafeAreaInsets();
  const [chat, setChat] = useState<ChatSummary | null>(null);
  const [messages, setMessages] = useState<Shown[]>([]);
  const [hasMore, setHasMore] = useState(false);
  const [loadingOlder, setLoadingOlder] = useState(false);
  const [error, setError] = useState('');
  const [draft, setDraft] = useState('');
  const [pickerFor, setPickerFor] = useState<string | null>(null);
  const [attachOpen, setAttachOpen] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState<Shown | null>(null);
  const scrollRef = useRef<ScrollViewInstance>(null);
  const stick = useRef(true);
  const latest = useRef<string | null>(null);

  const recorder = useAudioRecorder(RecordingPresets.HIGH_QUALITY);
  const recState = useAudioRecorderState(recorder, 500);
  const [recording, setRecording] = useState(false);

  // First page, then poll for new messages.
  const loadFirst = useCallback(async () => {
    setError('');
    try {
      const page = await api<ChatMessagePage>(`/chats/${chatId}/messages`, { query: { limit: 40 } });
      setChat(page.chat);
      setHasMore(page.has_more);
      setMessages((cur) => merge(cur.filter((m) => m.pending), page.messages));
      latest.current = page.messages[page.messages.length - 1]?.created_at ?? null;
      void markRead(chatId);
    } catch (e) {
      setError(errorText(e));
    }
  }, [chatId]);

  useEffect(() => {
    void Promise.resolve().then(loadFirst);
  }, [loadFirst]);

  useEffect(() => {
    const t = setInterval(async () => {
      if (!latest.current) return void loadFirst();
      try {
        const page = await api<ChatMessagePage>(`/chats/${chatId}/messages`, { query: { after: latest.current, limit: 100 } });
        setChat(page.chat);
        if (page.messages.length) {
          latest.current = page.messages[page.messages.length - 1].created_at;
          setMessages((cur) => merge(cur, page.messages));
          void markRead(chatId);
        }
      } catch {
        // Try again on the next tick.
      }
    }, POLL_MS);
    return () => clearInterval(t);
  }, [chatId, loadFirst]);

  const loadOlder = async () => {
    const first = messages.find((m) => !m.pending);
    if (!first || loadingOlder) return;
    setLoadingOlder(true);
    stick.current = false;
    try {
      const page = await api<ChatMessagePage>(`/chats/${chatId}/messages`, { query: { before: first.created_at, limit: 40 } });
      setHasMore(page.has_more);
      setMessages((cur) => merge(cur, page.messages));
    } catch (e) {
      notify("Couldn't load earlier messages", errorText(e));
    } finally {
      setLoadingOlder(false);
    }
  };

  /** Show the message straight away, then swap in the saved one. */
  const send = async (
    kind: ChatMessageKind,
    opts: { body?: string; upload?: { uri: string; type: string }; duration?: number },
  ) => {
    const clientId = `local-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
    const temp: Shown = {
      id: clientId,
      conversation_id: chatId,
      kind,
      body: opts.body ?? null,
      attachment_url: opts.upload?.uri ?? null,
      attachment_type: opts.upload?.type ?? null,
      duration_seconds: opts.duration ?? null,
      sender: null,
      mine: true,
      created_at: new Date().toISOString(),
      deleted: false,
      can_delete: false,
      reactions: [],
      pending: true,
      localUri: opts.upload?.uri,
    };
    stick.current = true;
    setMessages((cur) => [...cur, temp]);
    try {
      const key = opts.upload && kind !== 'text' ? await uploadAttachment(chatId, kind, opts.upload.uri, opts.upload.type) : undefined;
      const saved = await sendMessage(chatId, {
        kind,
        body: opts.body ?? null,
        attachment_key: key,
        duration_seconds: opts.duration,
        client_id: clientId,
      });
      latest.current = latest.current && latest.current > saved.created_at ? latest.current : saved.created_at;
      setMessages((cur) => merge(cur.filter((m) => m.id !== clientId), [saved]));
    } catch (e) {
      setMessages((cur) => cur.map((m) => (m.id === clientId ? { ...m, pending: false, failed: true } : m)));
      notify("Message not sent", errorText(e));
    }
  };

  const sendText = () => {
    const text = draft.trim();
    if (!text) return;
    setDraft('');
    void send('text', { body: text });
  };

  const sendLike = () => void send('text', { body: '👍' });

  const startRecording = async () => {
    try {
      const perm = await requestRecordingPermissionsAsync();
      if (!perm.granted) return notify('Microphone is off', 'Allow CYC to use the microphone in Settings to send voice notes.');
      await setAudioModeAsync({ allowsRecording: true, playsInSilentMode: true });
      await recorder.prepareToRecordAsync();
      recorder.record();
      setRecording(true);
    } catch (e) {
      notify("Couldn't start recording", errorText(e));
    }
  };

  const stopRecording = async (keep: boolean) => {
    const secs = Math.round((recState.durationMillis ?? 0) / 1000);
    try {
      await recorder.stop();
    } catch {
      // Already stopped.
    }
    setRecording(false);
    await setAudioModeAsync({ allowsRecording: false, playsInSilentMode: true }).catch(() => undefined);
    const uri = recorder.uri;
    if (!keep || !uri) return;
    if (secs < 1) return notify('Hold on a little longer', 'Voice notes need to be at least a second.');
    void send('audio', { upload: { uri, type: recordingType() }, duration: secs });
  };

  const pick = async (kind: 'image' | 'video') => {
    setAttachOpen(false);
    try {
      const res = await ImagePicker.launchImageLibraryAsync({ mediaTypes: [kind === 'image' ? 'images' : 'videos'], quality: 0.8, videoMaxDuration: 180 });
      if (res.canceled || !res.assets[0]) return;
      const a = res.assets[0];
      const fallback = kind === 'image' ? 'image/jpeg' : 'video/mp4';
      const type = a.mimeType ?? fallback;
      void send(kind, { upload: { uri: a.uri, type }, duration: a.duration ? Math.round(a.duration / 1000) : undefined });
    } catch (e) {
      notify("Couldn't open your photos", errorText(e));
    }
  };

  const toggleReaction = async (m: Shown, emoji: string) => {
    setPickerFor(null);
    if (m.pending || m.failed) return;
    const had = m.reactions.find((r) => r.emoji === emoji)?.mine ?? false;
    // Show it straight away.
    setMessages((cur) =>
      cur.map((x) => {
        if (x.id !== m.id) return x;
        const others = x.reactions.filter((r) => r.emoji !== emoji);
        const r = x.reactions.find((y) => y.emoji === emoji);
        const count = (r?.count ?? 0) + (had ? -1 : 1);
        return { ...x, reactions: count > 0 ? [...others, { emoji, count, mine: !had, names: r?.names ?? [] }] : others };
      }),
    );
    try {
      const saved = await react(m.id, emoji, !had);
      setMessages((cur) => merge(cur, [saved]));
    } catch (e) {
      notify("Couldn't react", errorText(e));
    }
  };

  const remove = async () => {
    const m = confirmDelete;
    setConfirmDelete(null);
    if (!m) return;
    if (m.failed) return setMessages((cur) => cur.filter((x) => x.id !== m.id));
    try {
      await deleteMessage(m.id);
      setMessages((cur) => cur.map((x) => (x.id === m.id ? { ...x, deleted: true, body: null, attachment_url: null, reactions: [] } : x)));
    } catch (e) {
      notify("Couldn't delete", errorText(e));
    }
  };

  const isDm = chat?.kind === 'direct';
  const subtitle = !chat ? '' : isDm ? (chat.other?.subtitle ?? 'CYC member') : `${chat.member_count.toLocaleString()} ${chat.member_count === 1 ? 'member' : 'members'} · ${chat.subtitle}`;

  return (
    <KeyboardAvoidingView style={{ flex: 1, backgroundColor: p.bg }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      {/* Header */}
      <View
        style={{
          flexDirection: 'row',
          alignItems: 'center',
          paddingTop: insets.top + 8,
          paddingBottom: 10,
          paddingHorizontal: 12,
          borderBottomWidth: 1,
          borderBottomColor: p.border,
          backgroundColor: p.bg,
        }}
      >
        <RoundIconButton icon="chevron-back" onPress={() => nav.goBack()} size={36} />
        <Pressable
          disabled={!isDm || !chat?.other}
          onPress={() => chat?.other && nav.push('Person', { userId: chat.other.user_id })}
          style={{ flex: 1, flexDirection: 'row', alignItems: 'center' }}
        >
          <View style={{ marginLeft: 10 }}>{chat ? <ChatThumb chat={chat} size={40} /> : <View style={{ width: 40, height: 40 }} />}</View>
          <View style={{ flex: 1, marginLeft: 10 }}>
            <Txt size={16} weight="bold" numberOfLines={1}>
              {chat?.title ?? 'Chat'}
            </Txt>
            <Txt size={11.5} color={p.muted} numberOfLines={1}>
              {subtitle}
            </Txt>
          </View>
        </Pressable>
      </View>

      {/* Messages */}
      <ScrollView
        ref={scrollRef}
        style={{ flex: 1 }}
        contentContainerStyle={{ padding: 14, paddingBottom: 18, flexGrow: 1 }}
        onContentSizeChange={() => stick.current && scrollRef.current?.scrollToEnd({ animated: true })}
        onScroll={(e) => {
          const { contentOffset, contentSize, layoutMeasurement } = e.nativeEvent;
          stick.current = contentOffset.y + layoutMeasurement.height >= contentSize.height - 80;
        }}
        scrollEventThrottle={100}
        keyboardShouldPersistTaps="handled"
      >
        {hasMore ? (
          <Pressable onPress={loadOlder} style={{ alignSelf: 'center', padding: 8, marginBottom: 6 }}>
            <Txt size={12} weight="semibold" color={p.link}>
              {loadingOlder ? 'Loading…' : 'Load earlier messages'}
            </Txt>
          </Pressable>
        ) : null}
        {error && !chat ? <EmptyState icon="cloud-offline-outline" tone="red" title="Couldn’t load the chat" body={error} primary={{ label: 'Try again', icon: 'refresh', onPress: loadFirst }} /> : null}
        {!chat && !error ? <ActivityIndicator style={{ marginTop: 40 }} color={p.primary} /> : null}
        {chat && !messages.length ? (
          <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center' }}>
            <Txt size={13} color={p.muted} style={{ textAlign: 'center' }}>
              No messages yet. Say hello 👋
            </Txt>
          </View>
        ) : null}
        {messages.map((m, i) => {
          const prev = messages[i - 1];
          const newDay = !prev || dayLabel(prev.created_at) !== dayLabel(m.created_at);
          const sameSender = prev && !newDay && prev.sender?.user_id === m.sender?.user_id && prev.mine === m.mine;
          return (
            <View key={m.id}>
              {newDay ? <DayDivider label={dayLabel(m.created_at)} /> : null}
              <Bubble
                msg={m}
                showName={!isDm && !m.mine && !sameSender}
                direct={isDm}
                pickerOpen={pickerFor === m.id}
                onOpenPicker={() => setPickerFor(pickerFor === m.id ? null : m.id)}
                onReact={(e) => toggleReaction(m, e)}
                onDelete={m.can_delete || m.failed ? () => setConfirmDelete(m) : undefined}
                onPerson={() => m.sender && nav.push('Person', { userId: m.sender.user_id })}
              />
            </View>
          );
        })}
      </ScrollView>

      {/* Attach menu */}
      {attachOpen && (
        <View style={{ flexDirection: 'row', gap: 10, paddingHorizontal: 12, paddingTop: 10, backgroundColor: p.bg }}>
          <AttachOption icon="image" label="Photo" color={GREEN} onPress={() => pick('image')} />
          <AttachOption icon="videocam" label="Video" color={RED} onPress={() => pick('video')} />
          <AttachOption
            icon="mic"
            label="Voice note"
            color={GOLD}
            onPress={() => {
              setAttachOpen(false);
              void startRecording();
            }}
          />
        </View>
      )}

      {/* Input bar */}
      <View
        style={{
          flexDirection: 'row',
          alignItems: 'center',
          paddingHorizontal: 12,
          paddingTop: 8,
          paddingBottom: Math.max(insets.bottom, 10),
          borderTopWidth: attachOpen ? 0 : 1,
          borderTopColor: p.border,
          backgroundColor: p.bg,
        }}
      >
        <RoundIconButton icon={attachOpen ? 'close' : 'add'} size={38} onPress={() => setAttachOpen((o) => !o)} />
        <View
          style={{
            flex: 1,
            flexDirection: 'row',
            alignItems: 'center',
            marginHorizontal: 8,
            backgroundColor: recording ? alpha(brand.red, 0.1) : p.surface,
            borderRadius: 22,
            borderWidth: 1,
            borderColor: recording ? brand.red : p.border,
            paddingHorizontal: 14,
            minHeight: 42,
          }}
        >
          {recording ? (
            <>
              <View style={{ width: 9, height: 9, borderRadius: 5, backgroundColor: brand.red, marginRight: 8 }} />
              <Txt size={13.5} weight="semibold" color={brand.red} style={{ flex: 1 }}>
                Recording {clock((recState.durationMillis ?? 0) / 1000)} · tap send
              </Txt>
              <Pressable onPress={() => stopRecording(false)} hitSlop={8} accessibilityLabel="Discard voice note">
                <Icon name="trash-outline" size={18} color={brand.red} />
              </Pressable>
            </>
          ) : (
            <>
              <TextInput
                value={draft}
                onChangeText={setDraft}
                onSubmitEditing={sendText}
                placeholder="Type a message"
                placeholderTextColor={p.muted}
                returnKeyType="send"
                multiline
                maxLength={2000}
                style={{ flex: 1, color: p.text, fontSize: 14, maxHeight: 110, paddingVertical: 10 }}
              />
              <Pressable onPress={sendLike} hitSlop={8} accessibilityLabel="Send a thumbs up">
                <Icon name="thumbs-up-outline" size={20} color={p.muted} />
              </Pressable>
            </>
          )}
        </View>
        <Pressable
          onPress={draft.trim() ? sendText : recording ? () => stopRecording(true) : startRecording}
          accessibilityLabel={draft.trim() || recording ? 'Send' : 'Record a voice note'}
          style={{ width: 42, height: 42, borderRadius: 21, backgroundColor: brand.red, alignItems: 'center', justifyContent: 'center' }}
        >
          <Icon name={draft.trim() || recording ? 'send' : 'mic'} size={18} color="#FFFFFF" />
        </Pressable>
      </View>

      <Dialog
        visible={Boolean(confirmDelete)}
        icon="trash-outline"
        tone="red"
        title="Delete this message?"
        body={confirmDelete?.mine ? 'It will show as “Message removed” for everyone.' : 'You are removing someone else’s message as a moderator.'}
        confirmLabel="Delete"
        danger
        onConfirm={remove}
        onCancel={() => setConfirmDelete(null)}
      />
    </KeyboardAvoidingView>
  );
}

// ------------------------------------------------------------------ pieces

function DayDivider({ label }: { label: string }) {
  const { p } = useTheme();
  return (
    <View style={{ alignSelf: 'center', backgroundColor: p.surfaceAlt, borderRadius: 999, paddingHorizontal: 12, paddingVertical: 4, marginVertical: 8 }}>
      <Txt size={11} weight="semibold" color={p.muted}>
        {label}
      </Txt>
    </View>
  );
}

type BubbleProps = {
  msg: Shown;
  showName: boolean;
  pickerOpen: boolean;
  onOpenPicker: () => void;
  onReact: (emoji: string) => void;
  onDelete?: () => void;
  onPerson: () => void;
  /** One-to-one chat: no names or avatars next to the other person's messages. */
  direct?: boolean;
};

function Bubble({ msg, showName, pickerOpen, onOpenPicker, onReact, onDelete, onPerson, direct }: BubbleProps) {
  const { p } = useTheme();
  const mine = msg.mine;
  const lastTap = useRef(0);
  const fg = mine ? '#FFFFFF' : p.text;
  const media = msg.kind === 'video' || msg.kind === 'image';
  const name = msg.sender?.display_name ?? 'Member';
  const color = colorFor(name);

  // Double tap = quick ❤️.
  const onPress = () => {
    const now = Date.now();
    if (now - lastTap.current < 300) onReact('❤️');
    lastTap.current = now;
  };

  if (msg.deleted) {
    return (
      <View style={{ marginTop: 5, flexDirection: 'row', justifyContent: mine ? 'flex-end' : 'flex-start', paddingLeft: !mine && !direct ? 36 : 0 }}>
        <View style={{ borderRadius: 18, borderWidth: 1, borderColor: p.border, paddingHorizontal: 12, paddingVertical: 8 }}>
          <Txt size={12.5} color={p.muted} style={{ fontStyle: 'italic' }}>
            Message removed
          </Txt>
        </View>
      </View>
    );
  }

  return (
    <View style={{ marginTop: showName ? 12 : 5 }}>
      <View style={{ flexDirection: 'row', justifyContent: mine ? 'flex-end' : 'flex-start', alignItems: 'flex-end' }}>
        {!mine && !direct && (
          <Pressable onPress={onPerson} style={{ width: 30, marginRight: 6 }}>
            {showName && <PersonAvatar name={name} uri={msg.sender?.avatar_url} size={30} />}
          </Pressable>
        )}
        <View style={{ maxWidth: '78%', alignItems: mine ? 'flex-end' : 'flex-start' }}>
          {pickerOpen && (
            <View
              style={{
                flexDirection: 'row',
                alignItems: 'center',
                backgroundColor: p.surface,
                borderRadius: 999,
                borderWidth: 1,
                borderColor: p.border,
                paddingHorizontal: 6,
                paddingVertical: 4,
                marginBottom: 6,
                shadowColor: '#000',
                shadowOpacity: 0.12,
                shadowRadius: 8,
                shadowOffset: { width: 0, height: 3 },
                elevation: 4,
              }}
            >
              {REACTIONS.map((e) => (
                <Pressable key={e} onPress={() => onReact(e)} style={{ paddingHorizontal: 5, paddingVertical: 2 }} accessibilityLabel={`React ${e}`}>
                  <Txt size={22}>{e}</Txt>
                </Pressable>
              ))}
              {onDelete ? (
                <Pressable onPress={onDelete} style={{ paddingHorizontal: 6, paddingVertical: 2 }} accessibilityLabel="Delete message">
                  <Icon name="trash-outline" size={20} color={p.red.strong} />
                </Pressable>
              ) : null}
            </View>
          )}
          <Pressable
            onPress={onPress}
            onLongPress={onOpenPicker}
            delayLongPress={300}
            style={{
              backgroundColor: mine ? brand.red : p.surface,
              borderRadius: 18,
              borderBottomRightRadius: mine ? 6 : 18,
              borderBottomLeftRadius: mine ? 18 : 6,
              borderWidth: mine ? 0 : 1,
              borderColor: p.border,
              paddingHorizontal: media ? 4 : 12,
              paddingVertical: media ? 4 : 8,
              opacity: msg.pending ? 0.7 : 1,
            }}
          >
            {showName && (
              <Txt size={12} weight="bold" color={color} style={{ marginBottom: 2, paddingHorizontal: media ? 8 : 0, paddingTop: media ? 4 : 0 }}>
                {name}
                {msg.sender?.subtitle ? <Txt size={11} color={p.muted}>{`  ${msg.sender.subtitle}`}</Txt> : null}
              </Txt>
            )}
            {msg.kind === 'text' && (
              <Txt size={msg.body === '👍' ? 34 : 14} color={fg} selectable>
                {msg.body}
              </Txt>
            )}
            {msg.kind === 'audio' && <VoiceNote uri={msg.attachment_url} duration={msg.duration_seconds ?? 0} mine={mine} />}
            {msg.kind === 'image' && <Photo uri={msg.attachment_url} caption={msg.body} mine={mine} />}
            {msg.kind === 'video' && <VideoCard uri={msg.attachment_url} duration={msg.duration_seconds} caption={msg.body} mine={mine} />}
            <Txt size={10} color={mine ? alpha('#FFFFFF', 0.75) : p.muted} style={{ alignSelf: 'flex-end', marginTop: 2, paddingRight: media ? 8 : 0, paddingBottom: media ? 2 : 0 }}>
              {msg.failed ? 'Not sent · long-press to remove' : msg.pending ? 'Sending…' : chatTime(msg.created_at)}
              {mine && !msg.pending && !msg.failed ? '  ✓' : ''}
            </Txt>
          </Pressable>

          {/* Reaction chips: tap one to add / remove your own */}
          {msg.reactions.length > 0 && (
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 4, marginTop: -6, paddingHorizontal: 8 }}>
              {msg.reactions.map((r) => (
                <Pressable
                  key={r.emoji}
                  onPress={() => onReact(r.emoji)}
                  accessibilityLabel={`${r.emoji} ${r.count}${r.names.length ? `: ${r.names.join(', ')}` : ''}`}
                  style={{
                    flexDirection: 'row',
                    alignItems: 'center',
                    backgroundColor: r.mine ? '#FFE5E0' : p.bg,
                    borderWidth: 1,
                    borderColor: r.mine ? brand.red : p.border,
                    borderRadius: 999,
                    paddingHorizontal: 7,
                    paddingVertical: 1,
                  }}
                >
                  <Txt size={12}>{r.emoji}</Txt>
                  <Txt size={11} weight="semibold" color={r.mine ? brand.red : p.muted} style={{ marginLeft: 3 }}>
                    {r.count}
                  </Txt>
                </Pressable>
              ))}
            </View>
          )}
        </View>
        {!mine && (
          <Pressable onPress={onOpenPicker} hitSlop={6} style={{ marginLeft: 6, marginBottom: 8 }} accessibilityLabel="React">
            <Icon name="happy-outline" size={18} color={p.muted} />
          </Pressable>
        )}
      </View>
    </View>
  );
}

/** Voice note with play/pause and a filling waveform. */
function VoiceNote({ uri, duration, mine }: { uri: string | null; duration: number; mine: boolean }) {
  const { p } = useTheme();
  const player = useAudioPlayer(uri ? { uri } : null, { updateInterval: 250 });
  const status = useAudioPlayerStatus(player);
  const fg = mine ? '#FFFFFF' : p.text;
  const bars = [6, 12, 18, 10, 22, 14, 8, 16, 20, 12, 7, 15, 19, 11, 6, 13, 17, 9, 14, 8];
  const length = status.duration || duration || 1;
  const done = status.currentTime / length;
  const toggle = () => {
    if (!uri) return;
    if (status.playing) player.pause();
    else {
      if (status.duration && status.currentTime >= status.duration - 0.3) void player.seekTo(0);
      player.play();
    }
  };
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', width: 220, paddingVertical: 2 }}>
      <Pressable
        onPress={toggle}
        accessibilityLabel={status.playing ? 'Pause voice note' : 'Play voice note'}
        style={{ width: 36, height: 36, borderRadius: 18, backgroundColor: mine ? '#FFFFFF' : brand.red, alignItems: 'center', justifyContent: 'center' }}
      >
        <Icon name={status.playing ? 'pause' : 'play'} size={18} color={mine ? brand.red : '#FFFFFF'} />
      </Pressable>
      <View style={{ flex: 1, flexDirection: 'row', alignItems: 'center', gap: 2, marginHorizontal: 10, height: 24 }}>
        {bars.map((h, i) => (
          <View
            key={i}
            style={{ width: 3, height: h, borderRadius: 2, backgroundColor: status.currentTime > 0 && i / bars.length < done ? fg : alpha(mine ? '#FFFFFF' : '#888888', 0.5) }}
          />
        ))}
      </View>
      <Txt size={11.5} weight="semibold" color={fg}>
        {clock(status.playing || status.currentTime > 0 ? status.currentTime : duration)}
      </Txt>
    </View>
  );
}

function Photo({ uri, caption, mine }: { uri: string | null; caption: string | null; mine: boolean }) {
  return (
    <View style={{ width: 240 }}>
      <Pressable onPress={() => uri && WebBrowser.openBrowserAsync(uri)} accessibilityLabel="Open photo">
        {uri ? (
          <Image source={{ uri }} resizeMode="cover" style={{ width: 240, height: 180, borderRadius: 14, backgroundColor: '#00000022' }} />
        ) : (
          <View style={{ width: 240, height: 180, borderRadius: 14, backgroundColor: '#00000022' }} />
        )}
      </Pressable>
      {caption ? (
        <Txt size={13.5} color={mine ? '#FFFFFF' : undefined} style={{ paddingHorizontal: 8, paddingTop: 6 }}>
          {caption}
        </Txt>
      ) : null}
    </View>
  );
}

function VideoCard({ uri, duration, caption, mine }: { uri: string | null; duration: number | null; caption: string | null; mine: boolean }) {
  return (
    <View style={{ width: 240 }}>
      <Pressable onPress={() => uri && WebBrowser.openBrowserAsync(uri)} accessibilityLabel="Play video" style={{ borderRadius: 14, overflow: 'hidden', height: 150, backgroundColor: '#1B1815' }}>
        <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center' }}>
          <View style={{ width: 48, height: 48, borderRadius: 24, backgroundColor: alpha('#FFFFFF', 0.9), alignItems: 'center', justifyContent: 'center' }}>
            <Icon name="play" size={24} color={brand.red} />
          </View>
        </View>
        <View style={{ position: 'absolute', left: 8, bottom: 8, flexDirection: 'row', alignItems: 'center' }}>
          <Icon name="videocam" size={13} color="#FFFFFF" />
          <Txt size={11} weight="semibold" color="#FFFFFF" style={{ marginLeft: 4 }}>
            {duration ? clock(duration) : 'Video'}
          </Txt>
        </View>
      </Pressable>
      {caption ? (
        <Txt size={13.5} color={mine ? '#FFFFFF' : undefined} style={{ paddingHorizontal: 8, paddingTop: 6 }}>
          {caption}
        </Txt>
      ) : null}
    </View>
  );
}

function AttachOption({ icon, label, color, onPress }: { icon: IconName; label: string; color: string; onPress: () => void }) {
  const { p } = useTheme();
  return (
    <Pressable
      onPress={onPress}
      style={{ flex: 1, alignItems: 'center', paddingVertical: 10, borderRadius: 16, backgroundColor: p.surface, borderWidth: 1, borderColor: p.border }}
    >
      <View style={{ width: 40, height: 40, borderRadius: 20, backgroundColor: color, alignItems: 'center', justifyContent: 'center' }}>
        <Icon name={icon} size={20} color="#FFFFFF" />
      </View>
      <Txt size={12} weight="semibold" style={{ marginTop: 6 }}>
        {label}
      </Txt>
    </Pressable>
  );
}
