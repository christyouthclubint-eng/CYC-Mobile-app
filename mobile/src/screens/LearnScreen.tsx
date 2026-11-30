import React, { useEffect, useState } from 'react';
import { Pressable, ScrollView, View } from 'react-native';

import { CourseCard as CourseCardLarge } from '../components/CourseCard';
import { Icon } from '../components/Icon';
import { Screen } from '../components/Screen';
import { BrowseTile, Grid2, SermonTile } from '../components/tiles';
import { Overline, Txt } from '../components/Txt';
import { Card, RoundIconButton, ScreenTitle, SectionHeader, ThinProgress } from '../components/ui';
import { Course, toCourse, toSermon } from '../data/models';
import { api, ApiError } from '../lib/api';
import { Download, listDownloads } from '../lib/downloads';
import type { Course as ApiCourse, Page, Resource } from '../lib/types';
import { useApi } from '../lib/useApi';
import { useNav } from '../navigation/types';
import { EmptyState, OfflineTag, Skeleton } from '../components/states';
import { tone as toneOf } from '../theme/palette';
import { useTheme } from '../theme/ThemeContext';

export default function LearnScreen() {
  const nav = useNav();
  const [offline, setOffline] = useState(false);
  const q = useApi(async () => {
    try {
      const [res, co] = await Promise.all([
        api<Page<Resource>>('/resources', { query: { limit: 5 } }),
        api<Page<ApiCourse>>('/courses', { query: { limit: 8 } }),
      ]);
      setOffline(false);
      return { sermons: res.items.map((r) => toSermon(r)), courses: co.items.map(toCourse) };
    } catch (e) {
      if (e instanceof ApiError && e.code === 'network') setOffline(true);
      throw e;
    }
  });
  if (offline && !q.data) return <OfflineLearn onRetry={q.reload} />;
  const courses = q.data?.courses ?? [];
  const featured = courses.find((c) => c.enrolled && !c.done) ?? courses[0];
  return (
    <Screen onRefresh={q.refresh} refreshing={q.refreshing}>
      <ScreenTitle
        title="Learn"
        subtitle="Sermons, courses and resources in one place."
        right={<RoundIconButton icon="search" onPress={() => nav.push('Search')} />}
      />
      {!q.data && !q.error ? <Skeleton style={{ height: 230, borderRadius: 22 }} /> : null}
      {featured ? <CourseCardLarge course={featured} width="100%" /> : null}

      <SectionHeader title="Browse" />
      <Grid2>
        <BrowseTile icon="headset-outline" title="Sermons" subtitle="Listen or watch, by speaker or topic." tone="red" onPress={() => nav.push('SermonLibrary')} />
        <BrowseTile icon="book-outline" title="Courses" subtitle="Learn step by step, at your own pace." tone="green" onPress={() => nav.push('Courses')} />
        <BrowseTile icon="document-text-outline" title="Resources" subtitle="Notes, guides and downloads." tone="neutral" onPress={() => nav.push('Downloads')} />
        <BrowseTile icon="ribbon-outline" title="Certificates" subtitle="Earned when you finish a course." tone="neutral" onPress={() => nav.push('Certificates')} />
      </Grid2>

      {q.error && !q.data ? (
        <EmptyState icon="cloud-offline-outline" tone="red" title="Couldn’t load Learn" body={q.error} primary={{ label: 'Try again', icon: 'refresh', onPress: q.reload }} />
      ) : null}

      {q.data?.sermons.length ? (
        <>
          <SectionHeader title="Latest sermons" action="See all" onAction={() => nav.push('SermonLibrary')} />
          {q.data.sermons.map((s) => (
            <SermonTile key={s.id} sermon={s} />
          ))}
        </>
      ) : null}

      {courses.length > 1 ? (
        <>
          <SectionHeader title="Courses for you" action="See all" onAction={() => nav.push('Courses')} />
          <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginHorizontal: -16 }}>
            <View style={{ flexDirection: 'row', gap: 10, paddingHorizontal: 16 }}>
              {courses.filter((c) => c.id !== featured?.id).map((c) => (
                <CourseCard key={c.id} course={c} />
              ))}
            </View>
          </ScrollView>
        </>
      ) : null}
    </Screen>
  );
}

function CourseCard({ course }: { course: Course }) {
  const { p, isDark } = useTheme();
  const nav = useNav();
  const t = toneOf(p, course.tone);
  const started = course.completed > 0;
  return (
    <Card padding={0} style={{ width: 230 }} onPress={() => nav.push('CourseDetail', { courseId: course.id })}>
      <View style={{ height: 82, backgroundColor: t.soft, alignItems: 'center', justifyContent: 'center' }}>
        <Icon name="book-outline" size={28} color={isDark ? t.strong : t.onSoft} />
      </View>
      <View style={{ padding: 12 }}>
        <Overline color={p.muted}>COURSE · {course.lessons} LESSONS</Overline>
        <Txt size={15} weight="bold" numberOfLines={1} style={{ marginTop: 4, marginBottom: 8 }}>
          {course.title}
        </Txt>
        <ThinProgress value={course.lessons ? course.completed / course.lessons : 0} color={p.green.strong} track={p.surfaceAlt} />
        <Txt size={11} color={p.muted} style={{ marginTop: 6 }}>
          {course.done ? 'Finished' : started || course.enrolled ? `In progress · ${course.completed} of ${course.lessons}` : 'Not started'}
        </Txt>
      </View>
    </Card>
  );
}

/** Learn tab with no internet: show what's saved on the phone. */
function OfflineLearn({ onRetry }: { onRetry: () => void }) {
  const { p, isDark } = useTheme();
  const nav = useNav();
  const [saved, setSaved] = useState<Download[] | null>(null);
  useEffect(() => {
    listDownloads().then(setSaved);
  }, []);
  return (
    <Screen>
      <ScreenTitle
        title="Learn"
        subtitle="Sermons, courses and resources in one place."
        right={<RoundIconButton icon="search" onPress={() => nav.push('Search')} />}
      />
      <View
        style={{
          flexDirection: 'row',
          alignItems: 'center',
          backgroundColor: isDark ? p.surfaceAlt : '#2A2622',
          borderRadius: 14,
          padding: 12,
        }}
      >
        <Icon name="cloud-offline-outline" size={20} color="#FFFFFF" />
        <View style={{ flex: 1, marginLeft: 10 }}>
          <Txt size={13} weight="bold" color="#FFFFFF">
            You’re offline
          </Txt>
          <Txt size={11} color="#FFFFFF" style={{ opacity: 0.8 }}>
            Showing what’s saved on this phone.
          </Txt>
        </View>
        <Pressable onPress={onRetry} style={{ flexDirection: 'row', alignItems: 'center', padding: 6 }}>
          <Icon name="refresh" size={14} color="#FFB4A8" />
          <Txt size={12} weight="semibold" color="#FFB4A8" style={{ marginLeft: 4 }}>
            Retry
          </Txt>
        </Pressable>
      </View>

      <SectionHeader title="Available offline" />
      {saved && !saved.length ? (
        <EmptyState icon="download-outline" tone="amber" title="Nothing saved yet" body="Download sermons when you're online and they'll play here without internet." />
      ) : null}
      {(saved ?? []).map((d) => (
        <Card key={d.resource_id} padding={10} style={{ marginBottom: 10 }} onPress={() => nav.push('SermonPlayer', { sermonId: d.resource_id })}>
          <View style={{ flexDirection: 'row', alignItems: 'center' }}>
            <View style={{ width: 44, height: 44, borderRadius: 11, backgroundColor: p.red.strong, alignItems: 'center', justifyContent: 'center' }}>
              <Icon name={d.kind === 'video' ? 'videocam-outline' : d.kind === 'document' ? 'document-text-outline' : 'headset-outline'} size={20} color={p.red.onStrong} />
            </View>
            <View style={{ flex: 1, marginLeft: 12 }}>
              <Txt size={13.5} weight="bold" numberOfLines={1}>
                {d.title}
              </Txt>
              <Txt size={11} color={p.muted}>
                {d.author_name ?? 'CYC'}
              </Txt>
              <OfflineTag />
            </View>
          </View>
        </Card>
      ))}
    </Screen>
  );
}
