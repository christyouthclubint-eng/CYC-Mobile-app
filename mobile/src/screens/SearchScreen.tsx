import React, { useEffect, useRef, useState } from 'react';
import { ActivityIndicator, Pressable, TextInput, View } from 'react-native';

import { ChipRow } from '../components/forms';
import { Icon, IconName } from '../components/Icon';
import { Screen } from '../components/Screen';
import { EmptyState } from '../components/states';
import { Grid2 } from '../components/tiles';
import { Overline, Txt } from '../components/Txt';
import { Card, GroupedCard, IconCircle, SectionHeader, StatusPill } from '../components/ui';
import { api, apiAll } from '../lib/api';
import { useAuth } from '../lib/auth';
import { dayDateTime, duration, plural } from '../lib/format';
import { INTEREST_GROUPS } from '../lib/groups';
import { local } from '../lib/storage';
import type { Course, Department, Page, Resource, SearchOverview } from '../lib/types';
import { RootStackParamList, ScreenProps, useNav } from '../navigation/types';
import { fonts } from '../theme/fonts';
import type { ToneKey } from '../theme/palette';
import { useTheme } from '../theme/ThemeContext';

const RECENT_KEY = 'cyc.recentSearches';
const SUGGESTIONS = ['Prayer', 'Faith', 'Music', 'Bible study', 'Youth'];

type SectionKey = 'sermons' | 'courses' | 'chapters' | 'departments' | 'groups' | 'events' | 'people' | 'news' | 'resources';
const SECTIONS: { key: SectionKey; label: string; icon: IconName; tone: ToneKey }[] = [
  { key: 'sermons', label: 'Sermons', icon: 'headset-outline', tone: 'red' },
  { key: 'courses', label: 'Courses', icon: 'book-outline', tone: 'green' },
  { key: 'chapters', label: 'Chapters', icon: 'business-outline', tone: 'amber' },
  { key: 'departments', label: 'Departments', icon: 'people-outline', tone: 'red' },
  { key: 'groups', label: 'Groups', icon: 'sparkles-outline', tone: 'green' },
  { key: 'events', label: 'Events', icon: 'calendar-outline', tone: 'amber' },
  { key: 'people', label: 'People', icon: 'person-outline', tone: 'green' },
  { key: 'news', label: 'News', icon: 'megaphone-outline', tone: 'red' },
  { key: 'resources', label: 'Resources', icon: 'document-text-outline', tone: 'green' },
];
const FILTERS: (SectionKey | null)[] = [null, 'sermons', 'courses', 'chapters', 'departments', 'events', 'people'];

type Go = { [K in keyof RootStackParamList]: undefined extends RootStackParamList[K] ? [K, RootStackParamList[K]?] : [K, RootStackParamList[K]] }[keyof RootStackParamList];
type Result = { id: string; title: string; sub: string; badge?: string; go: Go };
type Results = Record<SectionKey, Result[]>;

const empty = (): Results => ({ sermons: [], courses: [], chapters: [], departments: [], groups: [], events: [], people: [], news: [], resources: [] });

/** Search: start (recent + browse), results, and no results. */
export default function SearchScreen({ route }: ScreenProps<'Search'>) {
  const { p } = useTheme();
  const nav = useNav();
  const { membership } = useAuth();
  const [query, setQuery] = useState(route.params?.query ?? '');
  const [filter, setFilter] = useState(0);
  const [recent, setRecent] = useState<string[]>([]);
  const [results, setResults] = useState<Results | null>(null);
  const [loading, setLoading] = useState(false);
  const lists = useRef<{ courses: Course[]; departments: Department[] } | null>(null);
  const term = query.trim();

  useEffect(() => {
    local.getJSON<string[]>(RECENT_KEY, []).then(setRecent);
  }, []);
  const saveRecent = (list: string[]) => {
    setRecent(list);
    void local.setJSON(RECENT_KEY, list);
  };
  const remember = (v: string) => v && saveRecent([v, ...recent.filter((x) => x.toLowerCase() !== v.toLowerCase())].slice(0, 6));

  useEffect(() => {
    if (term.length < 2) return;
    let alive = true;
    const timer = setTimeout(async () => {
      setLoading(true);
      try {
        if (!lists.current) {
          const [courses, departments] = await Promise.all([
            apiAll<Course>('/courses').catch(() => [] as Course[]),
            api<Department[]>('/departments').catch(() => [] as Department[]),
          ]);
          lists.current = { courses, departments };
        }
        const [overview, resources] = await Promise.all([
          api<SearchOverview>('/search', { query: { q: term, limit: 10 } }).catch(() => null),
          api<Page<Resource>>('/resources', { query: { q: term, limit: 30 } }).catch(() => ({ items: [] as Resource[], next_cursor: null })),
        ]);
        if (!alive) return;
        const low = term.toLowerCase();
        const media = resources.items.filter((r) => r.kind === 'audio' || r.kind === 'video');
        const docs = resources.items.filter((r) => r.kind !== 'audio' && r.kind !== 'video');
        const r = empty();
        r.sermons = media.map((x) => ({
          id: x.id,
          title: x.title,
          sub: [x.author_name, x.kind === 'video' ? 'Video' : 'Audio', x.duration_seconds ? duration(x.duration_seconds) : null].filter(Boolean).join(' · '),
          go: ['SermonPlayer', { sermonId: x.id }],
        }));
        r.resources = docs.map((x) => ({ id: x.id, title: x.title, sub: [x.kind === 'document' ? 'Document' : 'Article', x.author_name].filter(Boolean).join(' · '), go: ['SermonPlayer', { sermonId: x.id }] }));
        r.courses = lists.current.courses
          .filter((c) => `${c.title} ${c.summary ?? ''} ${c.category ?? ''}`.toLowerCase().includes(low))
          .map((c) => ({ id: c.id, title: c.title, sub: `Course · ${plural(c.lesson_count, 'lesson')}`, badge: c.completed_at ? 'Done' : c.enrolled ? 'Started' : undefined, go: ['CourseDetail', { courseId: c.id }] }));
        r.departments = lists.current.departments
          .filter((d) => `${d.name} ${d.description ?? ''}`.toLowerCase().includes(low))
          .map((d) => ({ id: d.id, title: d.name, sub: `Department · ${plural(d.member_count, 'member')}`, badge: d.id === membership?.department_id ? 'Member' : undefined, go: ['DepartmentDetail', { deptId: d.id }] }));
        r.groups = INTEREST_GROUPS.filter((g) => `${g.name} ${g.description}`.toLowerCase().includes(low)).map((g) => ({
          id: g.id,
          title: g.name,
          sub: `Interest group · ${g.description}`,
          go: ['GroupDetail', { groupId: g.id }],
        }));
        if (overview) {
          r.chapters = overview.chapters.map((h) => ({ id: h.id, title: h.title, sub: h.snippet ?? 'Chapter', badge: h.id === membership?.chapter_id ? 'Yours' : undefined, go: ['Chapter', { chapterId: h.id }] }));
          r.events = overview.events.map((h) => ({ id: h.id, title: h.title, sub: h.starts_at ? dayDateTime(h.starts_at) : (h.snippet ?? 'Event'), go: ['EventDetail', { eventId: h.id }] }));
          r.people = overview.people.map((h) => ({ id: h.id, title: h.title, sub: h.snippet ?? 'CYC member', go: ['Person', { userId: h.id }] }));
          r.news = overview.posts.map((h) => ({
            id: h.id,
            title: h.title,
            sub: h.snippet ?? 'Chapter news',
            go: h.chapter_id ? ['Chapter', { chapterId: h.chapter_id }] : ['Notifications', undefined],
          }));
        }
        setResults(r);
      } finally {
        if (alive) setLoading(false);
      }
    }, 300);
    return () => {
      alive = false;
      clearTimeout(timer);
    };
  }, [term, membership?.chapter_id, membership?.department_id]);

  const only = FILTERS[filter];
  const shown = SECTIONS.filter((s) => (!only || s.key === only) && (results?.[s.key].length ?? 0) > 0);
  const total = shown.reduce((n, s) => n + results![s.key].length, 0);
  const open = (r: Result) => {
    remember(term);
    (nav.push as (...a: unknown[]) => void)(r.go[0], r.go[1]);
  };

  return (
    <Screen>
      {/* search bar */}
      <View style={{ flexDirection: 'row', alignItems: 'center' }}>
        <Pressable onPress={() => nav.goBack()} hitSlop={10} style={{ paddingRight: 10 }}>
          <Icon name="arrow-back" size={22} color={p.text} />
        </Pressable>
        <View
          style={{
            flex: 1,
            height: 48,
            borderRadius: 26,
            borderWidth: 1.4,
            borderColor: p.primary,
            backgroundColor: p.surface,
            flexDirection: 'row',
            alignItems: 'center',
            paddingHorizontal: 14,
          }}
        >
          <Icon name="search" size={19} color={p.muted} />
          <TextInput
            value={query}
            onChangeText={setQuery}
            onSubmitEditing={() => remember(term)}
            autoFocus={!route.params?.query}
            returnKeyType="search"
            placeholder="Search sermons, events, chapters..."
            placeholderTextColor={p.muted}
            style={{ flex: 1, marginLeft: 8, fontFamily: fonts.regular, fontSize: 14, color: p.text, padding: 0 }}
          />
          {loading ? <ActivityIndicator size="small" color={p.muted} /> : null}
          {query ? (
            <Pressable hitSlop={10} onPress={() => setQuery('')} style={{ marginLeft: 6 }}>
              <Icon name="close" size={18} color={p.muted} />
            </Pressable>
          ) : null}
        </View>
      </View>

      <View style={{ marginTop: 14 }}>
        <ChipRow items={FILTERS.map((f) => (f ? SECTIONS.find((s) => s.key === f)!.label : 'All'))} value={filter} onChange={setFilter} />
      </View>

      {term.length < 2 ? (
        <StartView recent={recent} onClear={() => saveRecent([])} onRemove={(r) => saveRecent(recent.filter((x) => x !== r))} onPick={setQuery} onType={(k) => setFilter(Math.max(0, FILTERS.indexOf(k)))} />
      ) : !results ? null : total === 0 ? (
        <NoResults term={term} onClear={() => setQuery('')} onPick={setQuery} />
      ) : (
        <View>
          <Txt size={12} color={p.muted} style={{ marginTop: 16, marginBottom: 4 }}>
            {plural(total, 'result')} for “{term}”
          </Txt>
          {shown.map((s) => (
            <ResultSection key={s.key} title={`${s.label.toUpperCase()} · ${results[s.key].length}`}>
              {results[s.key].map((r) => (
                <ResultRow
                  key={r.id}
                  left={<IconCircle icon={s.icon} tone={s.tone} strong={s.key === 'sermons'} size={38} />}
                  title={r.title}
                  term={term}
                  subtitle={r.sub}
                  right={r.badge ? <StatusPill label={r.badge} icon="checkmark" kind="success" /> : undefined}
                  onPress={() => open(r)}
                />
              ))}
            </ResultSection>
          ))}
        </View>
      )}
    </Screen>
  );
}

function StartView({
  recent,
  onClear,
  onRemove,
  onPick,
  onType,
}: {
  recent: string[];
  onClear: () => void;
  onRemove: (r: string) => void;
  onPick: (q: string) => void;
  onType: (k: SectionKey) => void;
}) {
  const { p } = useTheme();
  const nav = useNav();
  const browse: Partial<Record<SectionKey, () => void>> = {
    sermons: () => nav.push('SermonLibrary'),
    courses: () => nav.push('Courses'),
    chapters: () => nav.push('FindChapter'),
    departments: () => nav.push('Departments'),
    groups: () => nav.push('InterestGroups'),
    events: () => nav.navigate('Tabs', { screen: 'Events' }),
  };
  return (
    <View>
      <SectionHeader title="Recent" action={recent.length ? 'Clear' : undefined} onAction={onClear} />
      {recent.length === 0 && (
        <Txt size={13} color={p.muted}>
          No recent searches.
        </Txt>
      )}
      {recent.map((r) => (
        <Pressable key={r} onPress={() => onPick(r)} style={{ flexDirection: 'row', alignItems: 'center', paddingVertical: 11 }}>
          <Icon name="time-outline" size={20} color={p.muted} />
          <Txt size={14} style={{ flex: 1, marginLeft: 14 }}>
            {r}
          </Txt>
          <Pressable hitSlop={10} onPress={() => onRemove(r)}>
            <Icon name="close" size={18} color={p.muted} />
          </Pressable>
        </Pressable>
      ))}

      <SectionHeader title="Browse" />
      <Grid2>
        {SECTIONS.filter((s) => browse[s.key]).map((s) => (
          <Card key={s.key} padding={10} style={{ flex: 1 }} onPress={browse[s.key] ?? (() => onType(s.key))}>
            <View style={{ flexDirection: 'row', alignItems: 'center' }}>
              <IconCircle icon={s.icon} tone={s.tone} size={32} />
              <Txt size={13.5} weight="semibold" style={{ marginLeft: 10 }}>
                {s.label}
              </Txt>
            </View>
          </Card>
        ))}
      </Grid2>
    </View>
  );
}

function NoResults({ term, onClear, onPick }: { term: string; onClear: () => void; onPick: (q: string) => void }) {
  const { p } = useTheme();
  const nav = useNav();
  return (
    <View>
      <EmptyState
        icon="search"
        tone="amber"
        title={`No results for “${term}”`}
        body="Check the spelling, or try a broader word like a speaker, topic or chapter name."
      />
      <Pressable
        onPress={onClear}
        style={{
          alignSelf: 'center',
          marginTop: -8,
          backgroundColor: p.amber.soft,
          borderRadius: 20,
          paddingHorizontal: 16,
          paddingVertical: 9,
        }}
      >
        <Txt size={12.5} weight="semibold" color={p.amber.onSoft}>
          Clear search
        </Txt>
      </Pressable>

      <SectionHeader title="Try one of these" />
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
        {SUGGESTIONS.map((s) => (
          <Pressable
            key={s}
            onPress={() => onPick(s)}
            style={{ borderWidth: 1, borderColor: p.border, borderRadius: 18, paddingHorizontal: 12, paddingVertical: 7 }}
          >
            <Txt size={12}>{s}</Txt>
          </Pressable>
        ))}
      </View>
      <Card style={{ marginTop: 14 }} onPress={() => nav.push('FindChapter')}>
        <View style={{ flexDirection: 'row', alignItems: 'center' }}>
          <IconCircle icon="location-outline" tone="green" size={36} />
          <View style={{ flex: 1, marginLeft: 12 }}>
            <Txt size={13.5} weight="bold">
              Looking for a chapter?
            </Txt>
            <Txt size={11} color={p.muted}>
              Search by country, state or city instead.
            </Txt>
          </View>
          <Icon name="chevron-forward" size={18} color={p.muted} />
        </View>
      </Card>
    </View>
  );
}

function ResultSection({ title, children }: { title: string; children: React.ReactNode }) {
  const { p } = useTheme();
  return (
    <View style={{ marginTop: 14 }}>
      <Overline color={p.muted} style={{ marginBottom: 8 }}>
        {title}
      </Overline>
      <GroupedCard>{children}</GroupedCard>
    </View>
  );
}

function ResultRow({
  left,
  title,
  term,
  subtitle,
  right,
  onPress,
}: {
  left: React.ReactNode;
  title: string;
  term: string;
  subtitle: string;
  right?: React.ReactNode;
  onPress: () => void;
}) {
  const { p } = useTheme();
  return (
    <Pressable onPress={onPress} style={{ flexDirection: 'row', alignItems: 'center', padding: 12 }}>
      {left}
      <View style={{ flex: 1, marginLeft: 12, marginRight: 8 }}>
        <Highlight text={title} term={term} />
        <Txt size={11} color={p.muted} numberOfLines={1}>
          {subtitle}
        </Txt>
      </View>
      {right ?? <Icon name="chevron-forward" size={18} color={p.muted} />}
    </Pressable>
  );
}

/** Title with the search term shown in red. */
function Highlight({ text, term }: { text: string; term: string }) {
  const { p } = useTheme();
  const i = text.toLowerCase().indexOf(term.toLowerCase());
  if (!term || i < 0) {
    return (
      <Txt size={14} weight="bold" numberOfLines={1}>
        {text}
      </Txt>
    );
  }
  return (
    <Txt size={14} weight="bold" numberOfLines={1}>
      {text.slice(0, i)}
      <Txt size={14} weight="bold" color={p.link}>
        {text.slice(i, i + term.length)}
      </Txt>
      {text.slice(i + term.length)}
    </Txt>
  );
}
