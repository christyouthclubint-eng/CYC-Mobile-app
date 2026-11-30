import React, { useEffect, useState } from 'react';
import { Pressable, TextInput, View } from 'react-native';

import { AuthPage, ErrorBox } from '../components/AuthPage';
import { InfoBanner, SelectChip, SelectField, TextField } from '../components/forms';
import { Icon } from '../components/Icon';
import { EmptyState, Skeleton } from '../components/states';
import { Txt } from '../components/Txt';
import { Card, OutlineButton, PrimaryButton, SectionHeader } from '../components/ui';
import { api, errorText } from '../lib/api';
import { useAuth } from '../lib/auth';
import { codeOf, countryNames, useChapterSearch } from '../lib/chapters';
import { setFlash } from '../lib/flash';
import { INTEREST_GROUPS, saveInterests } from '../lib/groups';
import { countryName } from '../lib/location';
import type { Department, OnboardingStatus } from '../lib/types';
import { fonts } from '../theme/fonts';
import { useTheme } from '../theme/ThemeContext';
import { ChapterRow } from './FindChapterScreen';

type Step = 'location' | 'chapter' | 'department' | 'interests';
const ORDER: Step[] = ['location', 'chapter', 'department', 'interests'];

/**
 * Onboarding steps 2–5 (step 1 is creating the account):
 * where you are → your chapter → a department → interests → Home.
 */
export default function OnboardingScreen() {
  const { p } = useTheme();
  const { profile, reload, signOut } = useAuth();
  const [step, setStep] = useState<Step>('location');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [city, setCity] = useState(profile?.city ?? '');
  const s = useChapterSearch(profile?.country_code ?? 'NG');

  const [chapterId, setChapterId] = useState<string | null>(null);
  const [joined, setJoined] = useState(false);
  const [departments, setDepartments] = useState<Department[] | null>(null);
  const [departmentId, setDepartmentId] = useState<string | null>(null);
  const [interests, setInterests] = useState<string[]>([]);

  useEffect(() => {
    if (step === 'department' && departments === null)
      api<Department[]>('/departments')
        .then(setDepartments)
        .catch((e) => setError(errorText(e)));
  }, [step, departments]);

  const run = async (fn: () => Promise<void>) => {
    setBusy(true);
    setError('');
    try {
      await fn();
    } catch (err) {
      setError(errorText(err));
    } finally {
      setBusy(false);
    }
  };

  const back = () => {
    const i = ORDER.indexOf(step);
    if (i <= 0 || joined) return;
    setError('');
    setStep(ORDER[i - 1]);
  };

  const findMe = async () => {
    const found = await s.useMyLocation();
    if (found?.city) setCity(found.city);
  };

  const saveLocation = () =>
    run(async () => {
      await api('/profiles/me', { method: 'PATCH', body: { country_code: s.country, city: city.trim() || null } });
      const match = s.cities.find((c) => c.toLowerCase() === city.trim().toLowerCase());
      if (match) s.setCity(match);
      setStep('chapter');
    });

  /** Join (or skip) a chapter and finish onboarding so membership starts. */
  const finishChapter = (chosen: string | null) =>
    run(async () => {
      if (chosen) await api('/me/chapter', { method: 'PUT', body: { chapter_id: chosen } });
      const status = await api<OnboardingStatus>('/onboarding/me');
      if (!status.is_complete) {
        for (const st of status.steps) {
          if (st.status !== 'pending') continue;
          if (st.step === 'chapter' && chosen) await api('/onboarding/me/steps/chapter/complete', { method: 'POST' });
          else if (st.required) await api(`/onboarding/me/steps/${st.step}/complete`, { method: 'POST' }).catch(() => undefined);
          else await api(`/onboarding/me/steps/${st.step}/skip`, { method: 'POST' });
        }
        await api('/onboarding/me/complete', { method: 'POST' });
      }
      setJoined(Boolean(chosen));
      setStep(chosen ? 'department' : 'interests');
    });

  const saveDepartment = (skip: boolean) =>
    run(async () => {
      if (!skip && departmentId) await api('/me/department', { method: 'PUT', body: { department_id: departmentId } });
      setStep('interests');
    });

  const finish = (skip: boolean) =>
    run(async () => {
      if (!skip) await saveInterests(interests);
      setFlash(skip ? "You're all set. Add interests any time from your profile." : "You're all set. Welcome to CYC!");
      await reload();
    });

  const stepAt = ORDER.indexOf(step) + 2;
  const canGoBack = step !== 'location' && !joined;

  const footer = (() => {
    if (step === 'location') return <PrimaryButton label="Continue" onPress={saveLocation} loading={busy} disabled={!s.country} />;
    if (step === 'chapter')
      return (
        <View style={{ gap: 8 }}>
          <PrimaryButton label="Join this chapter" onPress={() => chapterId && finishChapter(chapterId)} disabled={!chapterId} loading={busy && Boolean(chapterId)} />
          <OutlineButton label="I can't find my chapter" onPress={() => finishChapter(null)} disabled={busy} />
        </View>
      );
    if (step === 'department')
      return (
        <View style={{ gap: 8 }}>
          <PrimaryButton label={departmentId ? 'Join department' : 'Continue'} onPress={() => saveDepartment(false)} loading={busy} />
          <TextLink label="Skip for now" onPress={() => saveDepartment(true)} />
        </View>
      );
    return (
      <View style={{ gap: 8 }}>
        <PrimaryButton label="Show my home" onPress={() => finish(false)} disabled={!interests.length} loading={busy && interests.length > 0} />
        <TextLink label="Skip for now" onPress={() => finish(true)} />
      </View>
    );
  })();

  const titles: Record<Step, [string, string]> = {
    location: ['Where are you?', "We'll show chapters and events near you. Location is optional."],
    chapter: ['Choose your chapter', "You'll be a member straight away. You can only belong to one chapter, so pick the one you attend."],
    department: ['Join a department', 'Departments are how members serve in CYC. Pick one to join now. You can switch later.'],
    interests: ['What are you into?', "Pick a few. We'll suggest groups and content you'll enjoy."],
  };

  return (
    <AuthPage
      title={titles[step][0]}
      subtitle={titles[step][1]}
      step={{ at: stepAt, of: 5 }}
      back={canGoBack}
      onBack={back}
      footer={footer}
    >
      {step === 'location' ? (
        <>
          <Card padding={14} onPress={findMe} style={{ marginBottom: 8 }}>
            <View style={{ flexDirection: 'row', alignItems: 'center' }}>
              <View style={{ width: 40, height: 40, borderRadius: 20, backgroundColor: s.place ? p.green.soft : p.amber.soft, alignItems: 'center', justifyContent: 'center' }}>
                <Icon name={s.place ? 'checkmark-circle' : 'navigate'} size={19} color={s.place ? p.green.strong : p.amber.onSoft} />
              </View>
              <View style={{ flex: 1, marginLeft: 12 }}>
                <Txt size={14} weight="bold">
                  {s.locating ? 'Finding you…' : s.place ? 'Location found' : 'Use my location'}
                </Txt>
                <Txt size={11.5} color={p.muted}>
                  {s.place
                    ? `Near ${[s.place.city, s.place.region].filter(Boolean).join(', ') || 'you'}`
                    : 'Only used to find chapters near you.'}
                </Txt>
              </View>
            </View>
          </Card>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12, marginVertical: 18 }}>
            <View style={{ flex: 1, height: 1, backgroundColor: p.border }} />
            <Txt size={11.5} color={p.muted}>
              Or choose manually
            </Txt>
            <View style={{ flex: 1, height: 1, backgroundColor: p.border }} />
          </View>
          <SelectField
            label="Country"
            icon="globe-outline"
            value={countryName(s.country) ?? s.country}
            options={countryNames}
            onChange={(n) => s.setCountry(codeOf(n) ?? s.country)}
          />
          <TextField label="City" icon="location-outline" value={city} onChangeText={setCity} placeholder="Abuja" autoCapitalize="words" />
          <TextLink label="Sign out" onPress={signOut} muted />
        </>
      ) : null}

      {step === 'chapter' ? (
        <>
          <View style={{ height: 44, borderRadius: 22, backgroundColor: p.surfaceAlt, flexDirection: 'row', alignItems: 'center', paddingHorizontal: 14, marginBottom: 6 }}>
            <Icon name="search" size={17} color={p.muted} />
            <TextInput
              value={s.query}
              onChangeText={s.setQuery}
              placeholder="Search by chapter name or city"
              placeholderTextColor={p.muted}
              accessibilityLabel="Search chapters"
              style={{ flex: 1, marginLeft: 8, fontFamily: fonts.regular, fontSize: 13.5, color: p.text, padding: 0 }}
            />
          </View>
          <SectionHeader title={s.query ? 'Results' : s.hits.some((h) => h.km != null) ? 'Near you' : `Chapters in ${s.city !== 'Any' ? s.city : countryName(s.country)}`} />
          {s.error ? <ErrorBox text={s.error} /> : null}
          {!s.chapters && !s.error ? [0, 1, 2].map((i) => <Skeleton key={i} style={{ height: 62, marginBottom: 10, borderRadius: 18 }} />) : null}
          {s.chapters && !s.hits.length ? (
            <EmptyState icon="business-outline" tone="amber" title="No chapters found" body="Try another name or city, or tap “I can't find my chapter” to look around first." />
          ) : null}
          {s.hits.map((h) => (
            <ChapterRow
              key={h.c.id}
              hit={h}
              selected={h.c.id === chapterId}
              onPress={() => setChapterId(h.c.id === chapterId ? null : h.c.id)}
              right={
                <Icon name={h.c.id === chapterId ? 'radio-button-on' : 'radio-button-off'} size={20} color={h.c.id === chapterId ? p.primary : p.muted} />
              }
            />
          ))}
        </>
      ) : null}

      {step === 'department' ? (
        <>
          {!departments && !error ? [0, 1, 2].map((i) => <Skeleton key={i} style={{ height: 62, marginBottom: 10, borderRadius: 18 }} />) : null}
          {(departments ?? []).map((d) => {
            const on = d.id === departmentId;
            return (
              <Card key={d.id} padding={12} style={{ marginBottom: 10, borderColor: on ? p.primary : undefined, borderWidth: on ? 1.5 : undefined }} onPress={() => setDepartmentId(on ? null : d.id)}>
                <View style={{ flexDirection: 'row', alignItems: 'center' }}>
                  <View style={{ width: 38, height: 38, borderRadius: 19, backgroundColor: p.amber.soft, alignItems: 'center', justifyContent: 'center' }}>
                    <Icon name="people-outline" size={17} color={p.amber.onSoft} />
                  </View>
                  <View style={{ flex: 1, marginLeft: 12 }}>
                    <Txt size={14} weight="bold">
                      {d.name}
                    </Txt>
                    <Txt size={11} color={p.muted} numberOfLines={2}>
                      {[d.description, `${d.member_count} ${d.member_count === 1 ? 'member' : 'members'}`].filter(Boolean).join(' · ')}
                    </Txt>
                  </View>
                  <Icon name={on ? 'radio-button-on' : 'radio-button-off'} size={20} color={on ? p.primary : p.muted} />
                </View>
              </Card>
            );
          })}
          <InfoBanner body="You can be in one department at a time." />
        </>
      ) : null}

      {step === 'interests' ? (
        <>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
            {INTEREST_GROUPS.map((g) => (
              <SelectChip
                key={g.id}
                label={g.name}
                selected={interests.includes(g.id)}
                onPress={() => setInterests((cur) => (cur.includes(g.id) ? cur.filter((x) => x !== g.id) : [...cur, g.id]))}
              />
            ))}
          </View>
          <Txt size={12} color={p.muted} style={{ marginTop: 16 }}>
            {interests.length ? `${interests.length} selected` : 'Pick at least one, or skip for now.'}
          </Txt>
        </>
      ) : null}

      {error ? <ErrorBox text={error} /> : null}
    </AuthPage>
  );
}

function TextLink({ label, onPress, muted }: { label: string; onPress: () => void; muted?: boolean }) {
  const { p } = useTheme();
  return (
    <Pressable onPress={onPress} accessibilityRole="button" style={{ alignSelf: 'center', padding: 8 }}>
      <Txt size={13} weight="semibold" color={muted ? p.muted : p.link}>
        {label}
      </Txt>
    </Pressable>
  );
}
