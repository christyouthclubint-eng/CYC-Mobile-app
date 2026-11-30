import React, { useMemo, useState } from 'react';
import { Pressable, ScrollView, View } from 'react-native';

import { MiniPlayer } from '../components/MiniPlayer';
import { SelectChip, SelectField } from '../components/forms';
import { Icon } from '../components/Icon';
import { BottomSheet } from '../components/overlays';
import { PageHeader } from '../components/PageHeader';
import { Screen } from '../components/Screen';
import { EmptyState, Skeleton } from '../components/states';
import { SermonTile } from '../components/tiles';
import { Display, Overline, Txt } from '../components/Txt';
import { DecorCircle, PrimaryButton, RoundIconButton } from '../components/ui';
import { toSermon } from '../data/models';
import { api, apiAll } from '../lib/api';
import { duration } from '../lib/format';
import { applyFilters, BOOKS, bookOf, countFilters, DateRange, EMPTY_FILTERS, SermonFilters, SortOrder } from '../lib/sermons';
import type { Category, Resource } from '../lib/types';
import { useApi } from '../lib/useApi';
import { useNav } from '../navigation/types';
import { brand } from '../theme/palette';
import { useTheme } from '../theme/ThemeContext';

const DATES: { key: DateRange; label: string }[] = [
  { key: 'any', label: 'Any time' },
  { key: 'month', label: 'This month' },
  { key: '3months', label: 'Last 3 months' },
  { key: 'year', label: 'This year' },
];
const ANY_BOOK = 'Any book of the Bible';
const SORTS: { key: SortOrder; label: string }[] = [
  { key: 'newest', label: 'Newest first' },
  { key: 'oldest', label: 'Oldest first' },
  { key: 'title', label: 'A to Z' },
];

export default function SermonLibraryScreen() {
  const { p } = useTheme();
  const nav = useNav();
  const q = useApi(async () => {
    const [audio, video, categories] = await Promise.all([
      apiAll<Resource>('/resources', { kind: 'audio' }),
      apiAll<Resource>('/resources', { kind: 'video' }),
      api<Category[]>('/resource-categories').catch(() => [] as Category[]),
    ]);
    return { sermons: [...audio, ...video], categories };
  });
  const [filters, setFilters] = useState<SermonFilters>(EMPTY_FILTERS);
  const [draft, setDraft] = useState<SermonFilters>(filters);
  const [sheet, setSheet] = useState(false);
  const [sort, setSort] = useState<SortOrder>('newest');

  const all = useMemo(() => q.data?.sermons ?? [], [q.data]);
  const categories = useMemo(() => q.data?.categories ?? [], [q.data]);
  const catName = (id: string | null) => categories.find((c) => c.id === id)?.name ?? null;
  const speakers = useMemo(() => Array.from(new Set(all.map((r) => r.author_name).filter(Boolean) as string[])).sort(), [all]);
  const books = useMemo(() => BOOKS.filter((b) => all.some((r) => bookOf(r.scripture_reference) === b)), [all]);
  const list = useMemo(() => applyFilters(all, filters, sort), [all, filters, sort]);
  const count = countFilters(filters);
  const featured = applyFilters(all, EMPTY_FILTERS, 'newest')[0];
  const toggle = (arr: string[], v: string) => (arr.includes(v) ? arr.filter((x) => x !== v) : [...arr, v]);
  const openSheet = () => {
    setDraft(filters);
    setSheet(true);
  };

  return (
    <View style={{ flex: 1, backgroundColor: p.bg }}>
      <Screen onRefresh={q.refresh} refreshing={q.refreshing}>
        <PageHeader title="Sermons" right={<RoundIconButton icon="search" size={36} onPress={() => nav.push('Search')} />} />

        {/* active filter chips */}
        <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginHorizontal: -16 }} contentContainerStyle={{ paddingHorizontal: 16, gap: 8 }}>
          <Pressable
            onPress={openSheet}
            style={{ flexDirection: 'row', alignItems: 'center', backgroundColor: p.primary, borderRadius: 18, paddingHorizontal: 12, height: 34 }}
          >
            <Icon name="options-outline" size={15} color={p.onPrimary} />
            <Txt size={12} weight="semibold" color={p.onPrimary} style={{ marginLeft: 5 }}>
              Filters
            </Txt>
            {count > 0 && (
              <View style={{ marginLeft: 6, backgroundColor: p.onPrimary, borderRadius: 8, minWidth: 16, height: 16, alignItems: 'center', justifyContent: 'center' }}>
                <Txt size={10} weight="bold" color={p.primary}>
                  {count}
                </Txt>
              </View>
            )}
          </Pressable>
          {filters.format.map((f) => (
            <RemovableChip key={f} label={f === 'audio' ? 'Audio' : 'Video'} onRemove={() => setFilters({ ...filters, format: filters.format.filter((x) => x !== f) })} />
          ))}
          {filters.speakers.map((sp) => (
            <RemovableChip key={sp} label={sp} onRemove={() => setFilters({ ...filters, speakers: filters.speakers.filter((x) => x !== sp) })} />
          ))}
          {filters.categoryIds.map((id) => (
            <RemovableChip key={id} label={catName(id) ?? 'Category'} onRemove={() => setFilters({ ...filters, categoryIds: filters.categoryIds.filter((x) => x !== id) })} />
          ))}
          {filters.book ? <RemovableChip label={filters.book} onRemove={() => setFilters({ ...filters, book: null })} /> : null}
          {filters.date !== 'any' ? (
            <RemovableChip label={DATES.find((d) => d.key === filters.date)!.label} onRemove={() => setFilters({ ...filters, date: 'any' })} />
          ) : null}
          {!count && categories.length ? (
            <Pressable onPress={openSheet} style={{ borderWidth: 1, borderColor: p.border, borderRadius: 18, paddingHorizontal: 12, height: 34, justifyContent: 'center' }}>
              <Txt size={12}>Topic</Txt>
            </Pressable>
          ) : null}
        </ScrollView>

        {!q.data && !q.error ? (
          <>
            <Skeleton style={{ height: 150, borderRadius: 22, marginTop: 14 }} />
            {[0, 1, 2].map((i) => (
              <Skeleton key={i} style={{ height: 70, borderRadius: 18, marginTop: 10 }} />
            ))}
          </>
        ) : null}
        {q.error && !q.data ? (
          <EmptyState icon="cloud-offline-outline" tone="red" title="Couldn’t load sermons" body={q.error} primary={{ label: 'Try again', icon: 'refresh', onPress: q.reload }} />
        ) : null}

        {/* featured */}
        {featured && !count ? (
          <View style={{ marginTop: 14, backgroundColor: brand.red, borderRadius: 22, padding: 16, overflow: 'hidden' }}>
            <DecorCircle size={130} color={brand.gold} top={-40} right={-40} />
            <DecorCircle size={18} color={brand.green} top={78} right={78} />
            <Overline color="#FFFFFF">NEWEST{catName(featured.category_id) ? ` · ${catName(featured.category_id)!.toUpperCase()}` : ''}</Overline>
            <Display size={26} color="#FFFFFF" style={{ marginTop: 8 }} numberOfLines={3}>
              {featured.title}
            </Display>
            <Txt size={12} color="#FFFFFF" style={{ marginTop: 4, opacity: 0.85 }}>
              {[featured.author_name ?? 'CYC', featured.scripture_reference].filter(Boolean).join(' · ')}
            </Txt>
            <View style={{ flexDirection: 'row', alignItems: 'center', marginTop: 14 }}>
              <Pressable
                onPress={() => nav.push('SermonPlayer', { sermonId: featured.id })}
                style={{ flexDirection: 'row', alignItems: 'center', backgroundColor: '#FFFFFF', borderRadius: 18, paddingHorizontal: 14, paddingVertical: 7 }}
              >
                <Icon name="play" size={14} color={brand.red} />
                <Txt size={12.5} weight="semibold" color={brand.red} style={{ marginLeft: 5 }}>
                  Play
                </Txt>
              </Pressable>
              <Txt size={11.5} color="#FFFFFF" style={{ marginLeft: 10 }}>
                {featured.kind === 'video' ? 'Video' : 'Audio'}
                {featured.duration_seconds ? ` · ${duration(featured.duration_seconds)}` : ''}
              </Txt>
            </View>
          </View>
        ) : null}

        {q.data ? (
          <View style={{ flexDirection: 'row', alignItems: 'center', marginTop: 18, marginBottom: 10 }}>
            <Txt size={12.5} color={p.muted} style={{ flex: 1 }}>
              {list.length} {list.length === 1 ? 'sermon' : 'sermons'}
            </Txt>
            <Pressable
              onPress={() => setSort(SORTS[(SORTS.findIndex((x) => x.key === sort) + 1) % SORTS.length].key)}
              style={{ flexDirection: 'row', alignItems: 'center' }}
            >
              <Txt size={12.5} weight="semibold">
                {SORTS.find((x) => x.key === sort)!.label}
              </Txt>
              <Icon name="swap-vertical" size={15} color={p.text} />
            </Pressable>
          </View>
        ) : null}
        {list.map((r) => (
          <SermonTile key={r.id} sermon={toSermon(r, catName(r.category_id))} />
        ))}
        {q.data && list.length === 0 && (
          <Txt size={13} color={p.muted} style={{ textAlign: 'center', marginTop: 20 }}>
            {all.length ? 'No sermons match these filters.' : 'No sermons yet.'}
          </Txt>
        )}
        <View style={{ height: 60 }} />
      </Screen>

      <MiniPlayer />

      {/* filter sheet */}
      <BottomSheet visible={sheet} onClose={() => setSheet(false)}>
        <ScrollView showsVerticalScrollIndicator={false}>
          <View style={{ flexDirection: 'row', alignItems: 'center', marginBottom: 6 }}>
            <Display size={19} style={{ flex: 1 }}>
              Filter sermons
            </Display>
            <Pressable onPress={() => setDraft(EMPTY_FILTERS)}>
              <Txt size={12.5} weight="bold" color={p.link} style={{ textDecorationLine: 'underline' }}>
                Reset
              </Txt>
            </Pressable>
          </View>

          <SheetLabel>Format</SheetLabel>
          <ChipWrap>
            {(['audio', 'video'] as const).map((f) => (
              <SelectChip
                key={f}
                label={f === 'audio' ? 'Audio' : 'Video'}
                selected={draft.format.includes(f)}
                onPress={() => setDraft({ ...draft, format: toggle(draft.format, f) as ('audio' | 'video')[] })}
              />
            ))}
          </ChipWrap>

          {speakers.length ? (
            <>
              <SheetLabel>Speaker</SheetLabel>
              <ChipWrap>
                {speakers.map((sp) => (
                  <SelectChip key={sp} label={sp} selected={draft.speakers.includes(sp)} onPress={() => setDraft({ ...draft, speakers: toggle(draft.speakers, sp) })} />
                ))}
              </ChipWrap>
            </>
          ) : null}

          {categories.length ? (
            <>
              <SheetLabel>Topic</SheetLabel>
              <ChipWrap>
                {categories.map((c) => (
                  <SelectChip key={c.id} label={c.name} selected={draft.categoryIds.includes(c.id)} onPress={() => setDraft({ ...draft, categoryIds: toggle(draft.categoryIds, c.id) })} />
                ))}
              </ChipWrap>
            </>
          ) : null}

          {books.length ? (
            <>
              <SheetLabel>Scripture</SheetLabel>
              <SelectField
                value={draft.book ?? ''}
                placeholder={ANY_BOOK}
                options={[ANY_BOOK, ...books]}
                icon="book-outline"
                onChange={(v) => setDraft({ ...draft, book: v === ANY_BOOK ? null : v })}
              />
            </>
          ) : null}

          <SheetLabel>Date</SheetLabel>
          <ChipWrap>
            {DATES.map((d) => (
              <SelectChip key={d.key} label={d.label} selected={draft.date === d.key} onPress={() => setDraft({ ...draft, date: d.key })} />
            ))}
          </ChipWrap>

          <PrimaryButton
            label={`Show ${applyFilters(all, draft).length} sermons`}
            onPress={() => {
              setFilters(draft);
              setSheet(false);
            }}
            style={{ marginTop: 16 }}
          />
        </ScrollView>
      </BottomSheet>
    </View>
  );
}

function RemovableChip({ label, onRemove }: { label: string; onRemove: () => void }) {
  const { p } = useTheme();
  return (
    <Pressable
      onPress={onRemove}
      style={{ flexDirection: 'row', alignItems: 'center', backgroundColor: p.amber.soft, borderRadius: 18, paddingHorizontal: 12, height: 34 }}
    >
      <Txt size={12} weight="semibold" color={p.amber.onSoft}>
        {label}
      </Txt>
      <View style={{ marginLeft: 5 }}>
        <Icon name="close" size={13} color={p.amber.onSoft} />
      </View>
    </Pressable>
  );
}

function SheetLabel({ children }: { children: React.ReactNode }) {
  return (
    <Txt size={12.5} weight="bold" style={{ marginTop: 14, marginBottom: 8 }}>
      {children}
    </Txt>
  );
}

function ChipWrap({ children }: { children: React.ReactNode }) {
  return <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>{children}</View>;
}
