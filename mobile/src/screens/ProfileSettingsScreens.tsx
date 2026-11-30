import * as ImagePicker from 'expo-image-picker';
import { useFocusEffect } from '@react-navigation/native';
import React, { useCallback, useEffect, useState } from 'react';
import { Linking, Pressable, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { ErrorBox } from '../components/AuthPage';
import { GroupTitle, InfoBanner, OptionRow, Radio, SelectField, TextField, Toggle } from '../components/forms';
import { GoogleButton } from '../components/GoogleButton';
import { Icon, IconName } from '../components/Icon';
import { Dialog } from '../components/overlays';
import { PageHeader } from '../components/PageHeader';
import { PersonAvatar } from '../components/PersonAvatar';
import { Screen } from '../components/Screen';
import { EmptyState, OfflineTag, Skeleton } from '../components/states';
import { Txt } from '../components/Txt';
import { Card, GroupedCard, IconCircle, notify, OutlineButton, PrimaryButton, SectionHeader, StatusPill, ThinProgress } from '../components/ui';
import { api, apiAll, clearTokens, errorText } from '../lib/api';
import { useAuth } from '../lib/auth';
import { ABOUT, CYC_CONTACT } from '../lib/content';
import { Download, formatBytes, listDownloads, removeDownload } from '../lib/downloads';
import { dayDateTime, shortDate } from '../lib/format';
import { useInterestGroups } from '../lib/groups';
import { COUNTRIES, countryName, forgetPlace, locateMe, locationPermission } from '../lib/location';
import type { Certificate, Course, CourseDetail, EventItem, Page, Profile, Resource } from '../lib/types';
import { useApi } from '../lib/useApi';
import { ScreenProps, useNav } from '../navigation/types';
import { useTheme } from '../theme/ThemeContext';

/** Sticky bottom bar holding one primary button. */
function SaveBar({ label, onPress, loading, disabled }: { label: string; onPress: () => void; loading?: boolean; disabled?: boolean }) {
  const { p } = useTheme();
  const insets = useSafeAreaInsets();
  return (
    <View style={{ paddingHorizontal: 16, paddingTop: 12, paddingBottom: Math.max(insets.bottom, 12), borderTopWidth: 1, borderTopColor: p.border, backgroundColor: p.bg }}>
      <PrimaryButton label={label} height={46} onPress={onPress} loading={loading} disabled={disabled} />
    </View>
  );
}

const chevron = (color: string) => <Icon name="chevron-forward" size={17} color={color} />;
const countryNames = COUNTRIES.map((c) => c.name);
const codeOf = (name: string) => COUNTRIES.find((c) => c.name === name)?.code ?? null;
type Intent = { upload_url: string; method: 'PUT' | 'POST'; headers: Record<string, string>; object_key: string };

// ------------------------------------------------------------------ Edit profile

export function EditProfileScreen() {
  const { p } = useTheme();
  const nav = useNav();
  const { user, profile, membership, reload } = useAuth();
  const { mine } = useInterestGroups();
  const [name, setName] = useState(profile?.display_name ?? '');
  const [bio, setBio] = useState(profile?.bio ?? '');
  const [phone, setPhone] = useState((profile?.phone ?? '').replace(/^\+234/, ''));
  const [country, setCountry] = useState(profile?.country_code ?? 'NG');
  const [photo, setPhoto] = useState(profile?.avatar_url ?? null);
  const [uploading, setUploading] = useState(false);
  const [busy, setBusy] = useState(false);
  const [nameError, setNameError] = useState('');

  const pickPhoto = async () => {
    const res = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ['images'], allowsEditing: true, aspect: [1, 1], quality: 0.8 });
    if (res.canceled || !res.assets[0]) return;
    const asset = res.assets[0];
    const type = asset.mimeType && ['image/jpeg', 'image/png', 'image/webp'].includes(asset.mimeType) ? asset.mimeType : 'image/jpeg';
    setUploading(true);
    try {
      const blob = await (await fetch(asset.uri)).blob();
      const intent = await api<Intent>('/profiles/me/avatar/upload-intent', { method: 'POST', body: { content_type: type, size_bytes: blob.size || asset.fileSize || 1 } });
      const put = await fetch(intent.upload_url, { method: intent.method, headers: { 'Content-Type': type, ...intent.headers }, body: blob });
      if (!put.ok) throw new Error('The photo didn’t upload. Try again.');
      const updated = await api<Profile>('/profiles/me/avatar/confirm', { method: 'POST', body: { object_key: intent.object_key } });
      setPhoto(updated.avatar_url);
      await reload();
    } catch (err) {
      notify('Couldn’t change your photo', errorText(err));
    } finally {
      setUploading(false);
    }
  };

  const removePhoto = async () => {
    try {
      await api('/profiles/me/avatar', { method: 'DELETE' });
      setPhoto(null);
      await reload();
    } catch (err) {
      notify('Couldn’t remove your photo', errorText(err));
    }
  };

  const save = async () => {
    if (!name.trim()) return setNameError('Your name can’t be empty.');
    const digits = phone.replace(/[^\d]/g, '').replace(/^0/, '');
    if (digits && (digits.length < 7 || digits.length > 12)) return notify('Check your phone number', 'Enter it without the leading 0, e.g. 803 123 4567.');
    setBusy(true);
    try {
      await api('/profiles/me', {
        method: 'PATCH',
        body: { display_name: name.trim(), bio: bio.trim() || null, phone: digits ? `+234${digits}` : null, country_code: country || null },
      });
      await reload();
      nav.goBack();
    } catch (err) {
      notify('Couldn’t save', errorText(err));
      setBusy(false);
    }
  };

  return (
    <Screen footer={<SaveBar label="Save changes" onPress={save} loading={busy} />}>
      <PageHeader title="Edit profile" />
      <View style={{ alignItems: 'center', marginBottom: 10 }}>
        <Pressable onPress={pickPhoto} disabled={uploading} accessibilityLabel="Change photo">
          <PersonAvatar name={name || '?'} uri={photo} size={84} />
          <View style={{ position: 'absolute', right: 0, bottom: 2, width: 26, height: 26, borderRadius: 13, backgroundColor: p.primary, borderWidth: 2, borderColor: p.bg, alignItems: 'center', justifyContent: 'center' }}>
            <Icon name="pencil" size={12} color={p.onPrimary} />
          </View>
        </Pressable>
        <View style={{ flexDirection: 'row', gap: 16, marginTop: 8 }}>
          <Pressable onPress={pickPhoto} disabled={uploading}>
            <Txt size={12} weight="semibold" color={p.link} style={{ textDecorationLine: 'underline' }}>
              {uploading ? 'Uploading…' : 'Change photo'}
            </Txt>
          </Pressable>
          {photo ? (
            <Pressable onPress={removePhoto}>
              <Txt size={12} weight="semibold" color={p.muted} style={{ textDecorationLine: 'underline' }}>
                Remove
              </Txt>
            </Pressable>
          ) : null}
        </View>
      </View>

      <GroupTitle>Personal details</GroupTitle>
      <TextField label="Full name" value={name} onChangeText={(v) => (setName(v), setNameError(''))} autoCapitalize="words" errorText={nameError || undefined} />
      <TextField label="Email" value={user?.email ?? ''} editable={false} hint="Your sign-in email. Contact CYC support to change it." />
      <TextField label="Phone" prefix="+234" value={phone} onChangeText={setPhone} keyboardType="phone-pad" placeholder="803 123 4567" />
      <SelectField label="Country" value={countryName(country) ?? country} options={countryNames} onChange={(n) => setCountry(codeOf(n) ?? country)} />
      <TextField label="About you" value={bio} onChangeText={setBio} placeholder="A line about yourself (optional)" multiline maxLength={300} />

      <GroupTitle>Membership</GroupTitle>
      <GroupedCard>
        <MembershipRow
          icon="business-outline"
          label="Chapter"
          value={membership?.chapter_name ?? 'Not chosen yet'}
          action={membership?.chapter_id ? 'View' : 'Find'}
          onPress={() => nav.push(membership?.chapter_id ? 'Chapter' : 'FindChapter')}
        />
        <MembershipRow icon="people-outline" label="Department" value={membership?.department_name ?? 'None yet'} action="Manage" onPress={() => nav.push('Departments')} />
        <MembershipRow
          icon="sparkles-outline"
          label="Interest groups"
          value={mine.length ? mine.map((g) => g.name).join(' · ') : 'None yet'}
          action="Manage"
          onPress={() => nav.push('InterestGroups')}
        />
      </GroupedCard>
    </Screen>
  );
}

function MembershipRow({ icon, label, value, action, onPress }: { icon: IconName; label: string; value: string; action: string; onPress: () => void }) {
  const { p } = useTheme();
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', padding: 12 }}>
      <Icon name={icon} size={18} color={p.muted} />
      <View style={{ flex: 1, marginLeft: 12 }}>
        <Txt size={10.5} color={p.muted}>
          {label}
        </Txt>
        <Txt size={13.5} weight="semibold" numberOfLines={1}>
          {value}
        </Txt>
      </View>
      <Pressable onPress={onPress} hitSlop={8}>
        <Txt size={12} weight="bold" color={p.link} style={{ textDecorationLine: 'underline' }}>
          {action}
        </Txt>
      </Pressable>
    </View>
  );
}

// ------------------------------------------------------------------ My activity

export function MyActivityScreen() {
  const { p } = useTheme();
  const nav = useNav();
  const q = useApi(async () => {
    const [enrolled, certificates, saved, events] = await Promise.all([
      apiAll<Course>('/courses', { enrolled: true }).catch(() => [] as Course[]),
      api<Certificate[]>('/certificates/mine').catch(() => [] as Certificate[]),
      apiAll<Resource>('/resources/bookmarks').catch(() => [] as Resource[]),
      api<Page<EventItem>>('/events', { query: { mine: true, limit: 50 } })
        .then((x) => x.items)
        .catch(() => [] as EventItem[]),
    ]);
    const details = (await Promise.all(enrolled.slice(0, 20).map((c) => api<CourseDetail>(`/courses/${c.id}`).catch(() => null)))).filter(Boolean) as CourseDetail[];
    return { courses: details, certificates, saved, events };
  });
  const d = q.data;

  return (
    <Screen onRefresh={q.refresh} refreshing={q.refreshing}>
      <PageHeader title="My activity" />
      {!d ? (
        q.error ? (
          <EmptyState icon="cloud-offline-outline" tone="red" title="Couldn’t load your activity" body={q.error} primary={{ label: 'Try again', icon: 'refresh', onPress: q.reload }} />
        ) : (
          [0, 1, 2].map((i) => <Skeleton key={i} style={{ height: 70, borderRadius: 16, marginBottom: 10 }} />)
        )
      ) : (
        <>
          <Txt size={14} weight="bold" style={{ marginBottom: 10 }}>
            Courses
          </Txt>
          {d.courses.length ? (
            d.courses.map((c) => {
              const done = c.lessons.filter((l) => l.completed).length;
              return (
                <Card key={c.id} style={{ marginBottom: 10 }} onPress={() => nav.push('CourseDetail', { courseId: c.id })}>
                  <View style={{ flexDirection: 'row', alignItems: 'center' }}>
                    <IconCircle icon={c.completed_at ? 'ribbon-outline' : 'book-outline'} tone="green" strong size={38} />
                    <View style={{ flex: 1, marginLeft: 12, marginRight: 8 }}>
                      <Txt size={13.5} weight="bold">
                        {c.title}
                      </Txt>
                      <Txt size={11} color={p.muted} style={{ marginBottom: 6 }}>
                        {c.completed_at ? 'Finished' : `${done} of ${c.lessons.length} lessons done`}
                      </Txt>
                      <ThinProgress value={c.lessons.length ? done / c.lessons.length : 0} color={p.green.strong} track={p.surfaceAlt} />
                    </View>
                    <Icon name="chevron-forward" size={18} color={p.muted} />
                  </View>
                </Card>
              );
            })
          ) : (
            <EmptyRow icon="book-outline" text="You haven’t started a course yet." action="Browse courses" onPress={() => nav.push('Courses')} />
          )}

          <SectionHeader title="Quiz results" />
          {d.courses.some((c) => c.quizzes.some((x) => x.my_best_score !== null)) ? (
            <GroupedCard>
              {d.courses.flatMap((c) =>
                c.quizzes
                  .filter((x) => x.my_best_score !== null)
                  .map((x) => (
                    <Pressable key={x.id} onPress={() => nav.push('Quiz', { courseId: c.id, quizId: x.id })} style={{ flexDirection: 'row', alignItems: 'center', padding: 12 }}>
                      <View style={{ flex: 1 }}>
                        <Txt size={13.5} weight="bold">
                          {x.title}
                        </Txt>
                        <Txt size={11} color={p.muted}>
                          {c.title} · best {x.my_best_score}%
                        </Txt>
                      </View>
                      {x.my_best_score! >= x.pass_mark ? <StatusPill label="Passed" icon="checkmark" kind="success" /> : <StatusPill label="Not yet" kind="warning" />}
                    </Pressable>
                  )),
              )}
            </GroupedCard>
          ) : (
            <EmptyRow icon="list-outline" text="No quiz results yet. Your scores appear here after each quiz." />
          )}

          <SectionHeader title="Certificates" action={d.certificates.length ? 'See all' : undefined} onAction={() => nav.push('Certificates')} />
          {d.certificates.length ? (
            <GroupedCard>
              {d.certificates.map((c) => (
                <Pressable key={c.course_id} onPress={() => nav.push('Certificate', { certId: c.course_id })} style={{ flexDirection: 'row', alignItems: 'center', padding: 12 }}>
                  <IconCircle icon="ribbon-outline" tone="amber" size={36} />
                  <View style={{ flex: 1, marginLeft: 12 }}>
                    <Txt size={13.5} weight="bold">
                      {c.course_title}
                    </Txt>
                    <Txt size={11} color={p.muted}>
                      Completed {shortDate(c.completed_at)}
                    </Txt>
                  </View>
                  <Icon name="chevron-forward" size={18} color={p.muted} />
                </Pressable>
              ))}
            </GroupedCard>
          ) : (
            <EmptyRow icon="ribbon-outline" text="None yet. Finish a course to earn one." />
          )}

          <SectionHeader title="Saved" />
          {d.saved.length ? (
            <GroupedCard>
              {d.saved.map((s) => (
                <Pressable key={s.id} onPress={() => nav.push('SermonPlayer', { sermonId: s.id })} style={{ flexDirection: 'row', alignItems: 'center', padding: 12 }}>
                  <View style={{ width: 38, height: 38, borderRadius: 10, backgroundColor: p.red.strong, alignItems: 'center', justifyContent: 'center' }}>
                    <Icon name={s.kind === 'video' ? 'videocam-outline' : s.kind === 'audio' ? 'headset-outline' : 'document-text-outline'} size={18} color={p.red.onStrong} />
                  </View>
                  <View style={{ flex: 1, marginLeft: 12 }}>
                    <Txt size={13.5} weight="bold" numberOfLines={1}>
                      {s.title}
                    </Txt>
                    <Txt size={11} color={p.muted}>
                      {s.author_name ?? 'CYC'}
                    </Txt>
                  </View>
                  <Icon name="chevron-forward" size={18} color={p.muted} />
                </Pressable>
              ))}
            </GroupedCard>
          ) : (
            <EmptyRow icon="bookmark-outline" text="Tap the bookmark on a sermon to save it here." />
          )}

          <SectionHeader title="Events" />
          {d.events.length ? (
            <GroupedCard>
              {d.events.map((e) => (
                <Pressable key={e.id} onPress={() => nav.push('EventDetail', { eventId: e.id })} style={{ flexDirection: 'row', alignItems: 'center', padding: 12 }}>
                  <IconCircle icon="calendar-outline" tone="amber" size={38} />
                  <View style={{ flex: 1, marginLeft: 12 }}>
                    <Txt size={13.5} weight="bold" numberOfLines={1}>
                      {e.title}
                    </Txt>
                    <Txt size={11} color={p.muted}>
                      {dayDateTime(e.starts_at)}
                    </Txt>
                  </View>
                  {e.my_registration === 'waitlisted' ? <StatusPill label="Waitlist" kind="warning" /> : <StatusPill label="Going" icon="checkmark" kind="success" />}
                </Pressable>
              ))}
            </GroupedCard>
          ) : (
            <EmptyRow icon="calendar-outline" text="Events you register for show here." />
          )}
        </>
      )}
    </Screen>
  );
}

function EmptyRow({ icon, text, action, onPress }: { icon: IconName; text: string; action?: string; onPress?: () => void }) {
  const { p } = useTheme();
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', backgroundColor: p.surfaceAlt, borderRadius: 14, padding: 14 }}>
      <Icon name={icon} size={18} color={p.muted} />
      <Txt size={12} color={p.muted} style={{ flex: 1, marginLeft: 10 }}>
        {text}
      </Txt>
      {action ? (
        <Pressable onPress={onPress} hitSlop={8}>
          <Txt size={12} weight="bold" color={p.link}>
            {action}
          </Txt>
        </Pressable>
      ) : null}
    </View>
  );
}

// ------------------------------------------------------------------ Language

export function LanguageScreen() {
  return (
    <Screen>
      <PageHeader title="Language" subtitle="Choose the language for the app." />
      <GroupedCard>
        <OptionRow title="English" subtitle="Used across the app" right={<Radio selected />} />
      </GroupedCard>
      <View style={{ height: 12 }} />
      <InfoBanner body="English is the only language for now. More languages will be added later, and you’ll be able to switch here." />
    </Screen>
  );
}

// ------------------------------------------------------------------ Privacy

export function PrivacyScreen() {
  const { p } = useTheme();
  const nav = useNav();
  const [loc, setLoc] = useState(false);
  useFocusEffect(
    useCallback(() => {
      void locationPermission().then(setLoc);
    }, []),
  );
  const policy = () =>
    ABOUT.privacyPolicyUrl ? Linking.openURL(ABOUT.privacyPolicyUrl) : Linking.openURL(`mailto:${CYC_CONTACT.email}?subject=${encodeURIComponent('Privacy policy')}`);

  return (
    <Screen>
      <PageHeader title="Privacy" subtitle="What other members see, and what the app uses. We only collect what the app needs to work." />
      <GroupTitle>What other members see</GroupTitle>
      <GroupedCard>
        <OptionRow icon="person-outline" title="Your name, photo and bio" subtitle="Shown on your profile and in chats" />
        <OptionRow icon="business-outline" title="Your chapter and department" subtitle="Shown on your profile" />
        <OptionRow icon="mail-outline" title="Email and phone" subtitle="Never shown to other members. Only your chapter leaders can contact you." />
      </GroupedCard>

      <GroupTitle>On this phone</GroupTitle>
      <GroupedCard>
        <OptionRow
          icon="location-outline"
          title="Location access"
          subtitle="Used only to find chapters near you"
          onPress={() => nav.push('LocationSettings')}
          right={
            <View style={{ flexDirection: 'row', alignItems: 'center' }}>
              <Txt size={12} color={p.muted}>
                {loc ? 'On' : 'Off'}
              </Txt>
              {chevron(p.muted)}
            </View>
          }
        />
        <OptionRow icon="notifications-outline" title="Notifications" onPress={() => nav.push('NotificationSettings')} right={chevron(p.muted)} />
      </GroupedCard>

      <GroupTitle>More</GroupTitle>
      <GroupedCard>
        <OptionRow icon="document-lock-outline" title="Privacy policy" onPress={policy} right={chevron(p.muted)} />
        <OptionRow icon="trash-outline" title="Delete your account" subtitle="Profile → Account → Delete account" onPress={() => nav.push('Account')} right={chevron(p.muted)} />
      </GroupedCard>
    </Screen>
  );
}

// ------------------------------------------------------------------ Change password

export function ChangePasswordScreen({ route }: ScreenProps<'ChangePassword'>) {
  const { p, isDark } = useTheme();
  const nav = useNav();
  const { reload } = useAuth();
  const adding = route.params?.mode === 'set';
  const [current, setCurrent] = useState('');
  const [next, setNext] = useState('');
  const [confirm, setConfirm] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<{ field: 'current' | 'next' | 'confirm'; text: string } | null>(null);
  const rules = [
    { label: 'At least 12 characters', ok: next.length >= 12 },
    { label: 'Letters and numbers', ok: /[A-Za-z]/.test(next) && /\d/.test(next) },
    ...(adding ? [] : [{ label: 'Different from your current password', ok: next.length > 0 && next !== current }]),
  ];
  const ready = (adding || current.length > 0) && rules.every((r) => r.ok) && confirm.length > 0;

  const save = async () => {
    if (next !== confirm) return setError({ field: 'confirm', text: 'The new passwords don’t match.' });
    setBusy(true);
    setError(null);
    try {
      if (adding) {
        await api('/auth/set-password', { method: 'POST', body: { new_password: next } });
        await reload();
        notify('Password added', 'You can now also sign in with your email and password.');
      } else {
        await api('/auth/change-password', { method: 'POST', body: { current_password: current, new_password: next } });
        notify('Password changed', 'You’ve been signed out on your other devices.');
      }
      nav.goBack();
    } catch (err) {
      const text = errorText(err);
      setError({ field: /current|wrong/i.test(text) ? 'current' : 'next', text });
      setBusy(false);
    }
  };

  return (
    <Screen footer={<SaveBar label={adding ? 'Add password' : 'Update password'} onPress={save} loading={busy} disabled={!ready} />}>
      <PageHeader title={adding ? 'Add a password' : 'Change password'} subtitle={adding ? 'Sign in with email and password as well as Google.' : 'Changing it signs you out on your other devices.'} />
      {adding ? null : (
        <TextField label="Current password" value={current} onChangeText={setCurrent} password autoComplete="current-password" errorText={error?.field === 'current' ? error.text : undefined} />
      )}
      <View style={{ marginBottom: -4 }}>
        <TextField
          label="New password"
          value={next}
          onChangeText={setNext}
          password
          autoComplete="new-password"
          placeholder="Create a new password"
          errorText={error?.field === 'next' ? error.text : undefined}
        />
      </View>
      {rules.map((r) => (
        <View key={r.label} style={{ flexDirection: 'row', alignItems: 'center', marginBottom: 6 }}>
          <View
            style={{
              width: 16,
              height: 16,
              borderRadius: 8,
              backgroundColor: r.ok ? p.green.strong : 'transparent',
              borderWidth: r.ok ? 0 : 1.4,
              borderColor: p.muted,
              alignItems: 'center',
              justifyContent: 'center',
            }}
          >
            {r.ok ? <Icon name="checkmark" size={11} color={p.green.onStrong} /> : null}
          </View>
          <Txt size={12} color={r.ok ? (isDark ? p.green.strong : p.green.onSoft) : p.muted} style={{ marginLeft: 8 }}>
            {r.label}
          </Txt>
        </View>
      ))}
      <View style={{ height: 10 }} />
      <TextField
        label="Confirm new password"
        value={confirm}
        onChangeText={setConfirm}
        password
        autoComplete="new-password"
        placeholder="Type it again"
        onSubmitEditing={ready ? save : undefined}
        errorText={error?.field === 'confirm' ? error.text : undefined}
        error={!!confirm && confirm !== next}
      />
      {!adding ? (
        <Txt size={12} color={p.muted}>
          Forgot your current password? Sign out, then tap “Forgot password?” on the sign-in screen.
        </Txt>
      ) : null}
    </Screen>
  );
}

// ------------------------------------------------------------------ Location

export function LocationSettingsScreen() {
  const nav = useNav();
  const { profile, reload } = useAuth();
  const [auto, setAuto] = useState(false);
  const [finding, setFinding] = useState(false);
  const [country, setCountry] = useState(profile?.country_code ?? 'NG');
  const [city, setCity] = useState(profile?.city ?? '');
  const [busy, setBusy] = useState(false);

  useFocusEffect(
    useCallback(() => {
      void locationPermission().then(setAuto);
    }, []),
  );

  const useMine = async (on: boolean) => {
    if (!on) {
      await forgetPlace();
      setAuto(false);
      return;
    }
    setFinding(true);
    try {
      const place = await locateMe();
      if (!place) return notify('Location is off', 'Allow location for CYC in your phone’s settings, or pick your country and city below.');
      setAuto(true);
      if (place.countryCode) setCountry(place.countryCode);
      if (place.city) setCity(place.city);
    } catch (err) {
      notify('Couldn’t find you', errorText(err));
    } finally {
      setFinding(false);
    }
  };

  const save = async () => {
    setBusy(true);
    try {
      await api('/profiles/me', {
        method: 'PATCH',
        body: { city: city.trim() || null, country_code: country || null, timezone: Intl.DateTimeFormat().resolvedOptions().timeZone },
      });
      await reload();
      nav.goBack();
    } catch (err) {
      notify('Couldn’t save', errorText(err));
      setBusy(false);
    }
  };

  return (
    <Screen footer={<SaveBar label="Save" onPress={save} loading={busy} />}>
      <PageHeader title="Location" />
      <GroupedCard>
        <OptionRow
          icon="location-outline"
          title={finding ? 'Finding you…' : 'Use my location'}
          subtitle="Shows chapters and events near you"
          right={<Toggle value={auto} disabled={finding} onChange={useMine} />}
        />
      </GroupedCard>
      <View style={{ height: 12 }} />
      <InfoBanner body="Location is optional. If you turn it off, you can still choose your area below and search for chapters by name." />
      <GroupTitle>Your area</GroupTitle>
      <SelectField label="Country" value={countryName(country) ?? country} options={countryNames} onChange={(n) => setCountry(codeOf(n) ?? country)} />
      <TextField label="City" value={city} onChangeText={setCity} autoCapitalize="words" placeholder="Abuja" />
    </Screen>
  );
}

// ------------------------------------------------------------------ Downloads

export function DownloadsScreen() {
  const { p } = useTheme();
  const nav = useNav();
  const [items, setItems] = useState<Download[] | null>(null);
  const [clearing, setClearing] = useState(false);
  const load = useCallback(() => {
    listDownloads().then(setItems);
  }, []);
  useEffect(load, [load]);
  const total = (items ?? []).reduce((n, d) => n + (d.size || 0), 0);

  const remove = async (d: Download) => {
    await removeDownload(d.resource_id);
    load();
  };
  const clearAll = async () => {
    for (const d of items ?? []) await removeDownload(d.resource_id);
    setClearing(false);
    load();
  };

  return (
    <Screen>
      <PageHeader title="Downloads" />
      <Card>
        <View style={{ flexDirection: 'row' }}>
          <Txt size={12.5} weight="semibold" style={{ flex: 1 }}>
            Saved on this phone
          </Txt>
          <Txt size={12.5} weight="semibold">
            {formatBytes(total)}
          </Txt>
        </View>
        <Txt size={11} color={p.muted} style={{ marginTop: 4 }}>
          {items ? `${items.length} ${items.length === 1 ? 'item' : 'items'}` : 'Checking…'}
        </Txt>
      </Card>

      <View style={{ height: 14 }} />
      {items && !items.length ? (
        <EmptyState
          icon="download-outline"
          tone="amber"
          title="Nothing downloaded yet"
          body="Download sermons from the player and they’ll play here without internet."
          primary={{ label: 'Browse sermons', onPress: () => nav.push('SermonLibrary') }}
        />
      ) : null}
      {(items ?? []).map((d) => (
        <Card key={d.resource_id} padding={10} style={{ marginBottom: 10 }} onPress={() => nav.push('SermonPlayer', { sermonId: d.resource_id })}>
          <View style={{ flexDirection: 'row', alignItems: 'center' }}>
            <View style={{ width: 44, height: 44, borderRadius: 11, backgroundColor: p.red.strong, alignItems: 'center', justifyContent: 'center' }}>
              <Icon name={d.kind === 'video' ? 'videocam-outline' : d.kind === 'document' ? 'document-text-outline' : 'headset-outline'} size={20} color={p.red.onStrong} />
            </View>
            <View style={{ flex: 1, marginLeft: 12, marginRight: 6 }}>
              <Txt size={13.5} weight="bold" numberOfLines={1}>
                {d.title}
              </Txt>
              <Txt size={11} color={p.muted}>
                {[d.author_name ?? 'CYC', formatBytes(d.size), `Saved ${shortDate(d.saved_at)}`].join(' · ')}
              </Txt>
              <OfflineTag />
            </View>
            <Pressable hitSlop={10} onPress={() => remove(d)} accessibilityLabel={`Remove ${d.title}`}>
              <Icon name="trash-outline" size={18} color={p.muted} />
            </Pressable>
          </View>
        </Card>
      ))}
      {items?.length ? <OutlineButton label="Remove all downloads" icon="trash-outline" height={44} onPress={() => setClearing(true)} style={{ marginTop: 6 }} /> : null}
      <Txt size={11} color={p.muted} style={{ marginTop: 10, lineHeight: 16 }}>
        Downloads marked “Available offline” play without internet. Only approved content can be downloaded.
      </Txt>
      <Dialog
        visible={clearing}
        icon="trash-outline"
        tone="red"
        danger
        title="Remove all downloads?"
        body="They’ll be deleted from this phone. You can download them again any time."
        confirmLabel="Remove all"
        onConfirm={clearAll}
        onCancel={() => setClearing(false)}
      />
    </Screen>
  );
}

// ------------------------------------------------------------------ Account

export function AccountScreen() {
  const { p } = useTheme();
  const nav = useNav();
  const { user, membership, signOut } = useAuth();
  const [confirmOut, setConfirmOut] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const googleOnly = user?.has_password === false;

  const remove = async (googleIdToken?: string) => {
    if (!googleIdToken && !password) return setError(googleOnly ? 'Confirm with Google.' : 'Enter your password to confirm.');
    setBusy(true);
    setError('');
    try {
      await api('/auth/delete-account', { method: 'POST', body: googleIdToken ? { google_id_token: googleIdToken } : { password } });
      await clearTokens();
      await signOut();
    } catch (err) {
      setError(errorText(err));
      setBusy(false);
    }
  };

  return (
    <Screen>
      <PageHeader title="Account" />
      <Txt size={14} weight="bold" style={{ marginBottom: 10 }}>
        Sign-in
      </Txt>
      <GroupedCard>
        <OptionRow icon="mail-outline" title={user?.email ?? 'Email'} subtitle="Your sign-in email" />
        <OptionRow
          icon="shield-checkmark-outline"
          title="Sign-in & security"
          subtitle={[user?.google_linked ? 'Google' : null, user?.mfa_enabled ? 'Two-step on' : 'Password, two-step sign-in'].filter(Boolean).join(' · ')}
          onPress={() => nav.push('Security')}
          right={chevron(p.muted)}
        />
      </GroupedCard>

      <Txt size={14} weight="bold" style={{ marginTop: 20, marginBottom: 10 }}>
        Membership
      </Txt>
      <GroupedCard>
        <OptionRow
          icon="business-outline"
          title={membership?.chapter_name ? `You’re in ${membership.chapter_name}` : 'No chapter yet'}
          subtitle={membership?.chapter_name ? 'Members belong to one chapter' : 'Find a chapter to join'}
          onPress={() => nav.push(membership?.chapter_id ? 'Chapter' : 'FindChapter')}
          right={chevron(p.muted)}
        />
        <OptionRow icon="shield-outline" title="Privacy" onPress={() => nav.push('Privacy')} right={chevron(p.muted)} />
      </GroupedCard>

      <Txt size={14} weight="bold" style={{ marginTop: 20, marginBottom: 10 }}>
        Leave
      </Txt>
      <GroupedCard>
        <Pressable onPress={() => setConfirmOut(true)} style={{ flexDirection: 'row', alignItems: 'center', padding: 14 }}>
          <Icon name="log-out-outline" size={19} color={p.link} />
          <Txt size={13.5} weight="medium" color={p.link} style={{ marginLeft: 12 }}>
            Sign out
          </Txt>
        </Pressable>
        <Pressable onPress={() => setDeleting(true)} style={{ flexDirection: 'row', alignItems: 'center', padding: 14 }}>
          <Icon name="warning-outline" size={19} color={p.link} />
          <View style={{ marginLeft: 12 }}>
            <Txt size={13.5} weight="medium" color={p.link}>
              Delete account
            </Txt>
            <Txt size={11} color={p.muted}>
              Permanently remove your account and data
            </Txt>
          </View>
        </Pressable>
      </GroupedCard>

      <Dialog
        visible={confirmOut}
        icon="log-out-outline"
        title="Sign out of CYC?"
        body="You can sign back in any time."
        confirmLabel="Sign out"
        onCancel={() => setConfirmOut(false)}
        onConfirm={() => {
          setConfirmOut(false);
          void signOut();
        }}
      />
      <Dialog
        visible={deleting}
        icon="warning-outline"
        tone="red"
        danger
        title="Delete your account?"
        body="This permanently deletes your profile, progress, certificates and saved items. Your posts stay, shown as “Deleted user”. This can’t be undone."
        confirmLabel={googleOnly ? 'Cancel' : 'Delete account'}
        busy={busy}
        onCancel={() => {
          setDeleting(false);
          setPassword('');
          setError('');
        }}
        onConfirm={() => (googleOnly ? setDeleting(false) : remove())}
      >
        {googleOnly ? (
          <GoogleButton label="Confirm with Google" disabled={busy} onError={setError} onIdToken={(token) => remove(token)} />
        ) : (
          <TextField label="Password" value={password} onChangeText={setPassword} password placeholder="Enter your password to confirm" />
        )}
        <ErrorBox text={error} />
      </Dialog>
    </Screen>
  );
}

