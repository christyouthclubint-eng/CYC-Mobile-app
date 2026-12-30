import React, { useState } from 'react';
import { Pressable, Share, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { useAccountGate } from '../components/AccountGate';
import { Icon } from '../components/Icon';
import { Dialog } from '../components/overlays';
import { PageHeader } from '../components/PageHeader';
import { PostCard } from '../components/PostCard';
import { Screen } from '../components/Screen';
import { EmptyState, Skeleton } from '../components/states';
import { Display, Overline, Txt } from '../components/Txt';
import { Card, DecorCircle, GroupedCard, notify, OutlineButton, PrimaryButton, RoundIconButton, SmallPillButton, StatusPill } from '../components/ui';
import { toneFor } from '../data/models';
import { api, errorText } from '../lib/api';
import { useAuth } from '../lib/auth';
import { isStaff } from '../lib/posts';
import type { Department, Page, Post } from '../lib/types';
import { useApi } from '../lib/useApi';
import { ScreenProps, useNav } from '../navigation/types';
import { brand, tone as toneOf, ToneKey } from '../theme/palette';
import { useTheme } from '../theme/ThemeContext';

const membersLabel = (n: number) => `${n} ${n === 1 ? 'member' : 'members'}`;

/** Join, switch or leave a department. Joining is instant; one department at a time. */
function useDepartmentActions() {
  const { membership, reload } = useAuth();
  const gate = useAccountGate();
  const [busy, setBusy] = useState<string | null>(null);
  const [switchTo, setSwitchTo] = useState<Department | null>(null);
  const [leaving, setLeaving] = useState(false);
  const current = membership?.department_id ?? null;

  const doJoin = async (d: Department) => {
    setBusy(d.id);
    try {
      await api('/me/department', { method: 'PUT', body: { department_id: d.id } });
      await reload();
      notify(`You joined ${d.name}`);
    } catch (e) {
      notify("Couldn't join", errorText(e));
    } finally {
      setBusy(null);
      setSwitchTo(null);
    }
  };

  const join = (d: Department) => {
    if (!gate({ title: 'Create an account to join', text: 'Departments are how members serve in CYC.' })) return;
    if (!membership?.chapter_id) return notify('Join a chapter first', 'Departments are for chapter members. Find your chapter, then join a department.');
    if (current && current !== d.id) setSwitchTo(d);
    else void doJoin(d);
  };

  const leave = async () => {
    setBusy('leave');
    try {
      await api('/me/department', { method: 'DELETE' });
      await reload();
      notify('You left the department');
    } catch (e) {
      notify("Couldn't leave", errorText(e));
    } finally {
      setBusy(null);
      setLeaving(false);
    }
  };

  const dialogs = (
    <>
      <Dialog
        visible={Boolean(switchTo)}
        icon="swap-horizontal"
        title={`Switch to ${switchTo?.name ?? ''}?`}
        body={`You can be in one department at a time, so you'll leave ${membership?.department_name ?? 'your current department'}.`}
        confirmLabel="Switch"
        busy={Boolean(busy)}
        onConfirm={() => switchTo && doJoin(switchTo)}
        onCancel={() => setSwitchTo(null)}
      />
      <Dialog
        visible={leaving}
        icon="exit-outline"
        tone="red"
        title={`Leave ${membership?.department_name ?? 'this department'}?`}
        body="You can join again, or join another department, any time."
        confirmLabel="Leave"
        danger
        busy={busy === 'leave'}
        onConfirm={leave}
        onCancel={() => setLeaving(false)}
      />
    </>
  );

  return { current, busy, join, askLeave: () => setLeaving(true), dialogs };
}

export function DepartmentsScreen() {
  const { p } = useTheme();
  const nav = useNav();
  const { membership } = useAuth();
  const q = useApi(() => api<Department[]>('/departments'));
  const a = useDepartmentActions();
  const list = q.data ?? [];
  const yours = list.find((d) => d.id === a.current);
  const others = list.filter((d) => d.id !== a.current);

  return (
    <Screen onRefresh={q.refresh} refreshing={q.refreshing}>
      <PageHeader title="Departments" subtitle="Departments are how members serve in CYC. Join one at a time, and switch whenever you like." />
      {!q.data && !q.error ? [0, 1, 2].map((i) => <Skeleton key={i} style={{ height: 64, borderRadius: 14, marginBottom: 8 }} />) : null}
      {q.error && !q.data ? (
        <EmptyState icon="cloud-offline-outline" tone="red" title="Couldn’t load departments" body={q.error} primary={{ label: 'Try again', icon: 'refresh', onPress: q.reload }} />
      ) : null}
      {q.data ? (
        <>
          <Txt size={14} weight="bold" style={{ marginBottom: 10 }}>
            Yours
          </Txt>
          {yours ? (
            <GroupedCard>
              <DeptRow d={yours} onPress={() => nav.push('DepartmentDetail', { deptId: yours.id })} right={<StatusPill label="Member" icon="checkmark" kind="success" />} />
            </GroupedCard>
          ) : (
            <Txt size={12.5} color={p.muted}>
              You haven’t joined a department yet.
            </Txt>
          )}

          {others.length ? (
            <>
              <Txt size={14} weight="bold" style={{ marginTop: 20, marginBottom: 10 }}>
                {membership?.chapter_name ? `In ${membership.chapter_name}` : 'All departments'}
              </Txt>
              <GroupedCard>
                {others.map((d) => (
                  <DeptRow
                    key={d.id}
                    d={d}
                    onPress={() => nav.push('DepartmentDetail', { deptId: d.id })}
                    right={<SmallPillButton label={a.busy === d.id ? 'Joining…' : 'Join'} foreground={p.link} onPress={() => a.join(d)} />}
                  />
                ))}
              </GroupedCard>
            </>
          ) : null}
        </>
      ) : null}
      {a.dialogs}
    </Screen>
  );
}

function DeptRow({ d, right, onPress }: { d: Department; right: React.ReactNode; onPress: () => void }) {
  const { p } = useTheme();
  return (
    <Pressable onPress={onPress} style={{ flexDirection: 'row', alignItems: 'center', padding: 12 }}>
      <DeptIcon tone={toneFor(d.id)} />
      <View style={{ flex: 1, marginLeft: 12, marginRight: 8 }}>
        <Txt size={14} weight="bold">
          {d.name}
        </Txt>
        <Txt size={11} color={p.muted} numberOfLines={2}>
          {[d.description, membersLabel(d.member_count)].filter(Boolean).join(' · ')}
        </Txt>
      </View>
      {right}
    </Pressable>
  );
}

function DeptIcon({ tone, size = 38 }: { tone: ToneKey; size?: number }) {
  const { p } = useTheme();
  const t = toneOf(p, tone);
  return (
    <View style={{ width: size, height: size, borderRadius: size / 2, backgroundColor: t.soft, alignItems: 'center', justifyContent: 'center' }}>
      <Icon name="people-outline" size={size * 0.46} color={t.strong} />
    </View>
  );
}

export function DepartmentDetailScreen({ route }: ScreenProps<'DepartmentDetail'>) {
  const { p, isDark } = useTheme();
  const nav = useNav();
  const insets = useSafeAreaInsets();
  const { membership, user } = useAuth();
  const { deptId } = route.params;
  const q = useApi(() => api<Department[]>('/departments'), [deptId]);
  const a = useDepartmentActions();
  const d = q.data?.find((x) => x.id === deptId);
  const t = p.red;
  const heroBtn = { background: isDark ? '#000000' : '#FFFFFF', foreground: isDark ? '#FFFFFF' : brand.ink };

  if (!d) {
    return (
      <Screen>
        <PageHeader title="Department" />
        {q.error || q.data ? (
          <EmptyState
            icon="people-outline"
            tone="red"
            title="Couldn’t load this department"
            body={q.error || 'This department is no longer available.'}
            primary={{ label: 'All departments', onPress: () => nav.replace('Departments') }}
          />
        ) : (
          <Skeleton style={{ height: 200, borderRadius: 20 }} />
        )}
      </Screen>
    );
  }

  const isMine = a.current === d.id;

  return (
    <Screen edgeToEdge padded={false} onRefresh={q.refresh} refreshing={q.refreshing}>
      <View style={{ backgroundColor: t.soft, paddingTop: insets.top + 8, paddingHorizontal: 16, paddingBottom: 20, overflow: 'hidden' }}>
        <DecorCircle size={170} color={isDark ? '#5A4300' : '#FFE1A6'} right={-60} top={insets.top + 60} />
        <View style={{ flexDirection: 'row', alignItems: 'center' }}>
          <RoundIconButton icon="arrow-back" size={38} {...heroBtn} onPress={() => nav.goBack()} />
          <View style={{ flex: 1 }} />
          <RoundIconButton icon="share-social-outline" size={38} {...heroBtn} onPress={() => Share.share({ message: `Serve with the ${d.name} department in CYC. Join on the CYC app.` })} />
        </View>
        <View style={{ width: 44, height: 44, borderRadius: 22, backgroundColor: t.strong, alignItems: 'center', justifyContent: 'center', marginTop: 26 }}>
          <Icon name="people-outline" size={21} color={t.onStrong} />
        </View>
        <Overline color={t.onSoft} style={{ marginTop: 12 }}>
          DEPARTMENT{membership?.chapter_name ? ` · ${membership.chapter_name.toUpperCase()}` : ''}
        </Overline>
        <Display size={32} color={t.onSoft} style={{ marginTop: 4 }}>
          {d.name}
        </Display>
        <Txt size={12} color={t.onSoft} style={{ marginTop: 6 }}>
          {membersLabel(d.member_count)}
        </Txt>
      </View>

      <View style={{ paddingHorizontal: 16, paddingTop: 16 }}>
        {isMine ? (
          <>
            <StatusPill label="You’re a member" icon="checkmark" kind="success" />
            <OutlineButton label="Leave department" icon="exit-outline" height={44} style={{ marginTop: 14 }} onPress={a.askLeave} />
          </>
        ) : (
          <>
            <PrimaryButton label="Join" icon="person-add-outline" height={46} loading={a.busy === d.id} onPress={() => a.join(d)} />
            {a.current ? (
              <Txt size={11.5} color={p.muted} style={{ marginTop: 8 }}>
                You’re in {membership?.department_name}. Joining this one switches you over.
              </Txt>
            ) : null}
          </>
        )}

        {d.description ? (
          <>
            <Txt size={15} weight="bold" style={{ marginTop: 22, marginBottom: 6 }}>
              About
            </Txt>
            <Txt size={13} color={p.muted} style={{ lineHeight: 19 }}>
              {d.description}
            </Txt>
          </>
        ) : null}

        {isMine || isStaff(user) ? <DepartmentPosts deptId={d.id} name={d.name} /> : null}

        <View style={{ backgroundColor: p.amber.soft, borderRadius: 16, padding: 14, marginTop: 20 }}>
          <Txt size={12.5} color={p.amber.onSoft} style={{ lineHeight: 18 }}>
            Your chapter leaders share when and where the team meets. Check your chapter page and chapter chat for updates.
          </Txt>
          <Pressable onPress={() => nav.push('Chapter')} style={{ marginTop: 8 }}>
            <Txt size={12} weight="bold" color={p.amber.onSoft} style={{ textDecorationLine: 'underline' }}>
              Open my chapter
            </Txt>
          </Pressable>
        </View>
      </View>
      {a.dialogs}
    </Screen>
  );
}

/** The latest department posts, for its Members and CYC staff. */
function DepartmentPosts({ deptId, name }: { deptId: string; name: string }) {
  const { p } = useTheme();
  const nav = useNav();
  const q = useApi(() => api<Page<Post>>(`/departments/${deptId}/posts`, { query: { limit: 3 } }), [deptId]);
  const open = () => nav.push('Posts', { scope: 'department', id: deptId, title: name });
  const posts = q.data?.items ?? [];
  return (
    <>
      <View style={{ flexDirection: 'row', alignItems: 'center', marginTop: 22, marginBottom: 10 }}>
        <Txt size={15} weight="bold" style={{ flex: 1 }}>
          Department posts
        </Txt>
        <Pressable onPress={open} hitSlop={8}>
          <Txt size={12.5} weight="bold" color={p.link} style={{ textDecorationLine: 'underline' }}>
            See all
          </Txt>
        </Pressable>
      </View>
      {q.loading ? <Skeleton style={{ height: 100, borderRadius: 18 }} /> : null}
      {!q.loading && !posts.length ? (
        <Card onPress={open}>
          <Txt size={13} color={p.muted}>
            {q.error ? q.error : 'No posts yet. Updates for this department will show here.'}
          </Txt>
        </Card>
      ) : null}
      {posts.map((post) => (
        <PostCard key={post.id} post={post} lines={4} fallbackAuthor="CYC International" onPress={() => nav.push('Post', { postId: post.id, title: name })} />
      ))}
    </>
  );
}
