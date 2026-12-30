/**
 * Post feeds (platform-wide, a Chapter or a department) and a single post
 * with its comments.
 *
 * - Platform posts: everyone reads and comments; admins post.
 * - Department posts: the department's Members read and comment; admins post.
 * - Chapter posts: the Chapter's Members post and comment; admins too.
 */
import React, { useCallback, useEffect, useRef, useState } from 'react';
import { ActivityIndicator, KeyboardAvoidingView, Pressable, ScrollView, type ScrollViewInstance, TextInput, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Icon } from '../components/Icon';
import { Dialog } from '../components/overlays';
import { PageHeader } from '../components/PageHeader';
import { PersonAvatar } from '../components/PersonAvatar';
import { PostCard } from '../components/PostCard';
import { Screen } from '../components/Screen';
import { EmptyState, Skeleton } from '../components/states';
import { Txt } from '../components/Txt';
import { Card, notify, PrimaryButton, RoundIconButton } from '../components/ui';
import { api, errorText } from '../lib/api';
import { useAuth } from '../lib/auth';
import { timeAgo } from '../lib/format';
import { useKeyboardVisible } from '../lib/keyboard';
import { authorName, canPostIn, feedPath, isStaff, type FeedTarget } from '../lib/posts';
import type { Comment, Page, Post } from '../lib/types';
import { useApi } from '../lib/useApi';
import { ScreenProps, useNav } from '../navigation/types';
import { alpha, brand } from '../theme/palette';
import { useTheme } from '../theme/ThemeContext';

const MAX_POST = 5000;
const MAX_COMMENT = 2000;

const EMPTY: Record<FeedTarget['scope'], { title: string; body: string }> = {
  platform: { title: 'No announcements yet', body: 'Updates from CYC International will show here.' },
  chapter: { title: 'No posts yet', body: 'Posts from your chapter will show here.' },
  department: { title: 'No posts yet', body: 'Updates for this department will show here.' },
};

// Feed

export function PostsScreen({ route }: ScreenProps<'Posts'>) {
  const target = route.params;
  const { p } = useTheme();
  const nav = useNav();
  const { user, membership } = useAuth();
  const path = feedPath(target);
  const q = useApi(() => api<Page<Post>>(path, { query: { limit: 20 } }), [path]);
  const [more, setMore] = useState(false);
  const canPost = canPostIn(target, user, membership);

  const loadMore = async () => {
    const cursor = q.data?.next_cursor;
    if (!cursor || more) return;
    setMore(true);
    try {
      const page = await api<Page<Post>>(path, { query: { limit: 20, cursor } });
      q.setData((cur) => ({ items: [...(cur?.items ?? []), ...page.items], next_cursor: page.next_cursor }));
    } catch (e) {
      notify('Couldn’t load more', errorText(e));
    } finally {
      setMore(false);
    }
  };

  const posts = q.data?.items ?? [];

  return (
    <Screen onRefresh={q.refresh} refreshing={q.refreshing}>
      <PageHeader title={target.title} subtitle={target.scope === 'platform' ? 'From CYC International' : undefined} />

      {canPost ? (
        <Composer
          path={path}
          placeholder={target.scope === 'platform' ? 'Share an update with every member…' : `Write to ${target.title}…`}
          onPosted={(post) => q.setData((cur) => ({ items: [post, ...(cur?.items ?? [])], next_cursor: cur?.next_cursor ?? null }))}
        />
      ) : null}

      {q.loading ? (
        <>
          <Skeleton style={{ height: 120, borderRadius: 18, marginBottom: 10 }} />
          <Skeleton style={{ height: 120, borderRadius: 18 }} />
        </>
      ) : q.error && !q.data ? (
        <EmptyState icon="cloud-offline-outline" tone="red" title="Couldn’t load posts" body={q.error} primary={{ label: 'Try again', icon: 'refresh', onPress: q.reload }} />
      ) : posts.length === 0 ? (
        <EmptyState icon="newspaper-outline" tone="amber" title={EMPTY[target.scope].title} body={EMPTY[target.scope].body} />
      ) : (
        posts.map((post) => (
          <PostCard key={post.id} post={post} lines={8} onPress={() => nav.push('Post', { postId: post.id, title: target.title })} />
        ))
      )}

      {q.data?.next_cursor ? (
        <Pressable onPress={loadMore} style={{ alignSelf: 'center', padding: 12 }}>
          <Txt size={13} weight="semibold" color={p.link}>
            {more ? 'Loading…' : 'Load older posts'}
          </Txt>
        </Pressable>
      ) : null}
    </Screen>
  );
}

function Composer({ path, placeholder, onPosted }: { path: string; placeholder: string; onPosted: (post: Post) => void }) {
  const { p } = useTheme();
  const [body, setBody] = useState('');
  const [busy, setBusy] = useState(false);
  const text = body.trim();

  const send = async () => {
    if (!text || busy) return;
    setBusy(true);
    try {
      const post = await api<Post>(path, { method: 'POST', body: { body: text } });
      onPosted(post);
      setBody('');
    } catch (e) {
      notify('Couldn’t post', errorText(e));
    } finally {
      setBusy(false);
    }
  };

  return (
    <Card style={{ marginBottom: 14 }}>
      <TextInput
        value={body}
        onChangeText={setBody}
        placeholder={placeholder}
        placeholderTextColor={p.muted}
        multiline
        maxLength={MAX_POST}
        style={{ color: p.text, fontSize: 14, minHeight: 70, maxHeight: 200, textAlignVertical: 'top' }}
      />
      <View style={{ flexDirection: 'row', alignItems: 'center', marginTop: 8 }}>
        <Txt size={11} color={p.muted} style={{ flex: 1 }}>
          {body.length ? `${body.length}/${MAX_POST}` : ''}
        </Txt>
        <PrimaryButton label="Post" icon="send" height={40} loading={busy} disabled={!text} onPress={send} style={{ paddingHorizontal: 18 }} />
      </View>
    </Card>
  );
}

// One post with its comments

type Shown = Comment & { pending?: boolean };

export function PostScreen({ route }: ScreenProps<'Post'>) {
  const { postId, title } = route.params;
  const { p } = useTheme();
  const nav = useNav();
  const insets = useSafeAreaInsets();
  const { user } = useAuth();
  const keyboardOpen = useKeyboardVisible();
  const scrollRef = useRef<ScrollViewInstance>(null);

  const [post, setPost] = useState<Post | null>(null);
  const [comments, setComments] = useState<Shown[]>([]);
  const [next, setNext] = useState<string | null>(null);
  const [error, setError] = useState('');
  const [draft, setDraft] = useState('');
  const [sending, setSending] = useState(false);
  const [confirm, setConfirm] = useState<{ kind: 'post' } | { kind: 'comment'; comment: Comment } | null>(null);
  const [deleting, setDeleting] = useState(false);

  const load = useCallback(async () => {
    setError('');
    try {
      const [pst, page] = await Promise.all([
        api<Post>(`/posts/${postId}`),
        api<Page<Comment>>(`/posts/${postId}/comments`, { query: { limit: 50 } }),
      ]);
      setPost(pst);
      setComments(page.items);
      setNext(page.next_cursor);
    } catch (e) {
      setError(errorText(e));
    }
  }, [postId]);

  useEffect(() => {
    void Promise.resolve().then(load);
  }, [load]);

  useEffect(() => {
    if (keyboardOpen) setTimeout(() => scrollRef.current?.scrollToEnd({ animated: true }), 60);
  }, [keyboardOpen]);

  const loadMore = async () => {
    if (!next) return;
    try {
      const page = await api<Page<Comment>>(`/posts/${postId}/comments`, { query: { limit: 50, cursor: next } });
      setComments((cur) => [...cur, ...page.items]);
      setNext(page.next_cursor);
    } catch (e) {
      notify('Couldn’t load more comments', errorText(e));
    }
  };

  const send = async () => {
    const body = draft.trim();
    if (!body || sending) return;
    setSending(true);
    const tempId = `tmp-${Date.now()}`;
    setComments((cur) => [
      ...cur,
      { id: tempId, post_id: postId, author_id: user?.id ?? '', author_name: 'You', body, created_at: new Date().toISOString(), pending: true },
    ]);
    setDraft('');
    setTimeout(() => scrollRef.current?.scrollToEnd({ animated: true }), 50);
    try {
      const created = await api<Comment>(`/posts/${postId}/comments`, { method: 'POST', body: { body } });
      setComments((cur) => cur.map((c) => (c.id === tempId ? created : c)));
      setPost((cur) => (cur ? { ...cur, comment_count: cur.comment_count + 1 } : cur));
    } catch (e) {
      setComments((cur) => cur.filter((c) => c.id !== tempId));
      setDraft(body);
      notify('Couldn’t send your comment', errorText(e));
    } finally {
      setSending(false);
    }
  };

  const remove = async () => {
    if (!confirm) return;
    setDeleting(true);
    try {
      if (confirm.kind === 'post') {
        await api(`/posts/${postId}`, { method: 'DELETE' });
        setConfirm(null);
        nav.goBack();
        return;
      }
      await api(`/comments/${confirm.comment.id}`, { method: 'DELETE' });
      setComments((cur) => cur.filter((c) => c.id !== confirm.comment.id));
      setPost((cur) => (cur ? { ...cur, comment_count: Math.max(0, cur.comment_count - 1) } : cur));
      setConfirm(null);
    } catch (e) {
      notify('Couldn’t delete', errorText(e));
    } finally {
      setDeleting(false);
    }
  };

  const staff = isStaff(user);
  const canDelete = (authorId: string) => authorId === user?.id || staff;

  if (!post) {
    return (
      <Screen>
        <PageHeader title={title ?? 'Post'} />
        {error ? (
          <EmptyState icon="cloud-offline-outline" tone="red" title="Couldn’t open this post" body={error} primary={{ label: 'Try again', icon: 'refresh', onPress: load }} />
        ) : (
          <ActivityIndicator style={{ marginTop: 60 }} color={p.primary} />
        )}
      </Screen>
    );
  }

  return (
    <KeyboardAvoidingView style={{ flex: 1, backgroundColor: p.bg }} behavior="padding">
      <View style={{ flexDirection: 'row', alignItems: 'center', paddingTop: insets.top + 8, paddingBottom: 10, paddingHorizontal: 12, borderBottomWidth: 1, borderBottomColor: p.border }}>
        <RoundIconButton icon="chevron-back" size={36} onPress={() => nav.goBack()} />
        <Txt size={16} weight="bold" style={{ flex: 1, marginLeft: 10 }} numberOfLines={1}>
          {title ?? 'Post'}
        </Txt>
        {canDelete(post.author_id) ? (
          <RoundIconButton icon="trash-outline" size={36} onPress={() => setConfirm({ kind: 'post' })} />
        ) : null}
      </View>

      <ScrollView ref={scrollRef} style={{ flex: 1 }} contentContainerStyle={{ padding: 16, paddingBottom: 20 }} keyboardShouldPersistTaps="handled">
        <PostCard post={post} />

        <Txt size={14} weight="bold" style={{ marginTop: 8, marginBottom: 10 }}>
          Comments
        </Txt>
        {comments.length === 0 ? (
          <Txt size={13} color={p.muted}>
            Be the first to comment.
          </Txt>
        ) : null}
        {comments.map((c) => (
          <Pressable
            key={c.id}
            onLongPress={() => !c.pending && canDelete(c.author_id) && setConfirm({ kind: 'comment', comment: c })}
            style={{ flexDirection: 'row', marginBottom: 12, opacity: c.pending ? 0.6 : 1 }}
          >
            <PersonAvatar name={authorName(c)} uri={c.author_avatar_url} size={30} />
            <View style={{ flex: 1, marginLeft: 10, backgroundColor: p.surface, borderRadius: 14, borderWidth: 1, borderColor: p.border, paddingHorizontal: 12, paddingVertical: 8 }}>
              <View style={{ flexDirection: 'row', alignItems: 'center' }}>
                <Txt size={12.5} weight="bold" style={{ flex: 1 }} numberOfLines={1}>
                  {c.author_id === user?.id ? 'You' : authorName(c)}
                </Txt>
                <Txt size={10.5} color={p.muted}>
                  {c.pending ? 'Sending…' : timeAgo(c.created_at)}
                </Txt>
              </View>
              <Txt size={13} style={{ marginTop: 2, lineHeight: 18 }}>
                {c.body}
              </Txt>
            </View>
          </Pressable>
        ))}
        {next ? (
          <Pressable onPress={loadMore} style={{ alignSelf: 'center', padding: 10 }}>
            <Txt size={12.5} weight="semibold" color={p.link}>
              Load more comments
            </Txt>
          </Pressable>
        ) : null}
        {comments.some((c) => canDelete(c.author_id)) ? (
          <Txt size={11} color={p.muted} style={{ textAlign: 'center', marginTop: 6 }}>
            Press and hold a comment to delete it.
          </Txt>
        ) : null}
      </ScrollView>

      <View
        style={{
          flexDirection: 'row',
          alignItems: 'flex-end',
          paddingHorizontal: 12,
          paddingTop: 8,
          paddingBottom: keyboardOpen ? 8 : Math.max(insets.bottom, 10),
          borderTopWidth: 1,
          borderTopColor: p.border,
          backgroundColor: p.bg,
        }}
      >
        <View style={{ flex: 1, backgroundColor: p.surface, borderRadius: 22, borderWidth: 1, borderColor: p.border, paddingHorizontal: 14, minHeight: 42, justifyContent: 'center' }}>
          <TextInput
            value={draft}
            onChangeText={setDraft}
            placeholder="Write a comment"
            placeholderTextColor={p.muted}
            multiline
            maxLength={MAX_COMMENT}
            style={{ color: p.text, fontSize: 14, maxHeight: 110, paddingVertical: 10 }}
          />
        </View>
        <Pressable
          onPress={send}
          disabled={!draft.trim() || sending}
          accessibilityLabel="Send comment"
          style={{ width: 42, height: 42, borderRadius: 21, marginLeft: 8, backgroundColor: draft.trim() ? brand.red : alpha(brand.red, 0.4), alignItems: 'center', justifyContent: 'center' }}
        >
          <Icon name="send" size={18} color="#FFFFFF" />
        </Pressable>
      </View>

      <Dialog
        visible={Boolean(confirm)}
        icon="trash-outline"
        tone="red"
        title={confirm?.kind === 'post' ? 'Delete this post?' : 'Delete this comment?'}
        body={
          confirm?.kind === 'post'
            ? 'The post and all its comments are deleted for everyone.'
            : confirm?.kind === 'comment' && confirm.comment.author_id !== user?.id
              ? 'You are removing someone else’s comment. They will be told.'
              : 'It is deleted for everyone.'
        }
        confirmLabel="Delete"
        danger
        busy={deleting}
        onConfirm={remove}
        onCancel={() => setConfirm(null)}
      />
    </KeyboardAvoidingView>
  );
}
