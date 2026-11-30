import React from 'react';
import { Linking, Pressable, TextInput, View } from 'react-native';

import { InfoBanner, SelectField } from '../components/forms';
import { Icon } from '../components/Icon';
import { PageHeader } from '../components/PageHeader';
import { Screen } from '../components/Screen';
import { EmptyState, Skeleton } from '../components/states';
import { Txt } from '../components/Txt';
import { Card, SectionHeader, StatusPill } from '../components/ui';
import { ChapterHit, codeOf, countryNames, openMap, useChapterSearch } from '../lib/chapters';
import { CYC_CONTACT } from '../lib/content';
import { countryName } from '../lib/location';
import type { Chapter } from '../lib/types';
import { useNav } from '../navigation/types';
import { fonts } from '../theme/fonts';
import { useTheme } from '../theme/ThemeContext';

/** Find a chapter — near you (location on) or by area (location off). */
export default function FindChapterScreen() {
  const { p } = useTheme();
  const nav = useNav();
  const s = useChapterSearch();
  const nearby = s.hits.some((h) => h.km != null);
  const areaLabel = s.city !== 'Any' ? s.city : s.state !== 'Any' ? s.state : countryName(s.country) ?? 'your area';

  return (
    <Screen>
      <PageHeader title="Find a chapter" />
      {s.locationOff ? (
        <InfoBanner
          icon="location-outline"
          title="Location is off"
          body="Choose your country, state and city below, or turn on location to see chapters near you."
          action={s.locating ? 'Finding you…' : 'Turn on location'}
          onAction={s.useMyLocation}
        />
      ) : null}

      <View style={{ height: 44, borderRadius: 22, backgroundColor: p.surfaceAlt, flexDirection: 'row', alignItems: 'center', paddingHorizontal: 14, marginBottom: 14 }}>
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
      <View style={{ flexDirection: 'row', gap: 8, marginBottom: 12 }}>
        <SelectField compact label="Country" value={countryName(s.country) ?? s.country} options={countryNames} onChange={(n) => s.setCountry(codeOf(n) ?? s.country)} />
        <SelectField compact label="State" value={s.state} options={s.states} onChange={s.setState} />
        <SelectField compact label="City" value={s.city} options={s.cities} onChange={s.setCity} />
      </View>

      {!s.locationOff ? (
        <Card padding={12} onPress={() => openMap()} style={{ marginBottom: 4 }}>
          <View style={{ flexDirection: 'row', alignItems: 'center' }}>
            <View style={{ width: 38, height: 38, borderRadius: 19, backgroundColor: p.green.soft, alignItems: 'center', justifyContent: 'center' }}>
              <Icon name="map-outline" size={18} color={p.green.strong} />
            </View>
            <Txt size={13.5} weight="semibold" style={{ flex: 1, marginLeft: 12 }}>
              See CYC chapters on the map
            </Txt>
            <Icon name="open-outline" size={17} color={p.muted} />
          </View>
        </Card>
      ) : null}

      <SectionHeader title={s.query ? 'Results' : nearby ? 'Near you' : `Chapters in ${areaLabel}`} />
      {s.error ? (
        <EmptyState icon="cloud-offline-outline" tone="red" title="Couldn’t load chapters" body={s.error} primary={{ label: 'Try again', icon: 'refresh', onPress: s.reload }} />
      ) : !s.chapters ? (
        [0, 1, 2].map((i) => <Skeleton key={i} style={{ height: 62, marginBottom: 10, borderRadius: 18 }} />)
      ) : s.hits.length === 0 ? (
        <EmptyState icon="business-outline" tone="amber" title="No chapters here yet" body="Try another area, or tell us where you are and we'll help you find one." />
      ) : (
        s.hits.map((h) => <ChapterRow key={h.c.id} hit={h} onPress={() => nav.push('Chapter', { chapterId: h.c.id })} />)
      )}
      <Pressable
        onPress={() => Linking.openURL(`mailto:${CYC_CONTACT.email}?subject=${encodeURIComponent("I can't find my chapter")}`)}
        style={{ alignSelf: 'center', marginTop: 8, padding: 6 }}
      >
        <Txt size={12} weight="semibold" color={p.link} style={{ textDecorationLine: 'underline' }}>
          I can’t find my chapter
        </Txt>
      </Pressable>
    </Screen>
  );
}

export function chapterSubtitle(c: Chapter, distance?: string | null) {
  const where = [c.city, c.state].filter(Boolean).join(', ') || countryName(c.country_code) || '';
  return [where, distance ?? `${c.member_count} members`].filter(Boolean).join(' · ');
}

export function ChapterRow({ hit, onPress, selected, right }: { hit: ChapterHit; onPress: () => void; selected?: boolean; right?: React.ReactNode }) {
  const { p } = useTheme();
  const c = hit.c;
  const strong = c.is_mine || selected;
  return (
    <Card style={{ marginBottom: 10, borderColor: selected ? p.primary : undefined, borderWidth: selected ? 1.5 : undefined }} padding={12} onPress={onPress}>
      <View style={{ flexDirection: 'row', alignItems: 'center' }}>
        <View style={{ width: 38, height: 38, borderRadius: 19, backgroundColor: strong ? p.green.strong : p.green.soft, alignItems: 'center', justifyContent: 'center' }}>
          <Icon name="business-outline" size={17} color={strong ? p.green.onStrong : p.green.strong} />
        </View>
        <View style={{ flex: 1, marginLeft: 12 }}>
          <Txt size={14} weight="bold">
            {c.name}
          </Txt>
          <Txt size={11} color={p.muted}>
            {chapterSubtitle(c, hit.distance)}
          </Txt>
        </View>
        {right ??
          (c.is_mine ? <StatusPill label="Your chapter" icon="checkmark" kind="success" /> : <Icon name="chevron-forward" size={18} color={p.muted} />)}
      </View>
    </Card>
  );
}

