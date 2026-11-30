import React, { useState } from 'react';
import { Pressable, View } from 'react-native';

import { Icon } from '../components/Icon';
import { PageHeader } from '../components/PageHeader';
import { Screen } from '../components/Screen';
import { Overline, Display, Txt } from '../components/Txt';
import { Card, DecorCircle, SectionHeader, ThinProgress } from '../components/ui';
import { EmptyState, Skeleton } from '../components/states';
import { toCourse } from '../data/models';
import { apiAll } from '../lib/api';
import type { Course as ApiCourse } from '../lib/types';
import { useApi } from '../lib/useApi';
import { useNav } from '../navigation/types';
import { alpha, tone as toneOf } from '../theme/palette';
import { useTheme } from '../theme/ThemeContext';

const TABS = ['All', 'In progress', 'Completed'];

export default function CoursesScreen() {
  const { p, isDark } = useTheme();
  const nav = useNav();
  const [tab, setTab] = useState(0);
  const q = useApi(async () => (await apiAll<ApiCourse>('/courses')).map(toCourse));
  const courses = q.data ?? [];
  const current = courses.find((c) => c.enrolled && !c.done);
  const t = p.green;

  const list = courses.filter((c) => (tab === 0 ? true : tab === 1 ? c.enrolled && !c.done : c.done));

  return (
    <Screen onRefresh={q.refresh} refreshing={q.refreshing}>
      <PageHeader title="Courses" />

      <View style={{ flexDirection: 'row', backgroundColor: p.surfaceAlt, borderRadius: 14, padding: 4 }}>
        {TABS.map((label, i) => (
          <Pressable
            key={label}
            onPress={() => setTab(i)}
            style={{
              flex: 1,
              height: 36,
              borderRadius: 11,
              alignItems: 'center',
              justifyContent: 'center',
              backgroundColor: i === tab ? (isDark ? p.bg : '#FFFFFF') : 'transparent',
            }}
          >
            <Txt size={12.5} weight={i === tab ? 'bold' : 'medium'} color={i === tab ? p.text : p.muted}>
              {label}
            </Txt>
          </Pressable>
        ))}
      </View>

      {tab !== 2 && current && (
        <>
          <SectionHeader title="Continue" />
          <Pressable
            onPress={() => nav.push('CourseDetail', { courseId: current.id })}
            style={{ backgroundColor: t.soft, borderRadius: 20, padding: 16, overflow: 'hidden' }}
          >
            <DecorCircle size={110} color={isDark ? '#5A4300' : '#FFE1A6'} top={-40} right={-30} />
            <Icon name="book-outline" size={22} color={t.onSoft} />
            <Overline color={t.onSoft} style={{ marginTop: 10 }}>
              COURSE · {current.completed} OF {current.lessons} LESSONS
            </Overline>
            <Display size={22} color={t.onSoft} style={{ marginTop: 4, marginBottom: 10 }}>
              {current.title}
            </Display>
            <ThinProgress value={current.lessons ? current.completed / current.lessons : 0} color={isDark ? '#FFFFFF' : '#1B1815'} track={alpha(t.onSoft, 0.2)} />
            <View style={{ flexDirection: 'row', alignItems: 'center', marginTop: 12 }}>
              <Txt size={11.5} color={t.onSoft} style={{ flex: 1 }}>
                {current.completed} of {current.lessons} lessons done
              </Txt>
              <Pressable
                onPress={() => nav.push('CourseDetail', { courseId: current.id })}
                style={{ flexDirection: 'row', alignItems: 'center', backgroundColor: isDark ? t.strong : '#1B1815', borderRadius: 18, paddingHorizontal: 12, paddingVertical: 7 }}
              >
                <Icon name="play-outline" size={13} color={isDark ? t.onStrong : '#FFFFFF'} />
                <Txt size={12} weight="semibold" color={isDark ? t.onStrong : '#FFFFFF'} style={{ marginLeft: 4 }}>
                  Continue
                </Txt>
              </Pressable>
            </View>
          </Pressable>
        </>
      )}

      <SectionHeader title={tab === 2 ? 'Completed' : 'All courses'} />
      {!q.data && !q.error ? [0, 1, 2].map((i) => <Skeleton key={i} style={{ height: 76, borderRadius: 18, marginBottom: 10 }} />) : null}
      {q.error && !q.data ? (
        <EmptyState icon="cloud-offline-outline" tone="red" title="Couldn’t load courses" body={q.error} primary={{ label: 'Try again', icon: 'refresh', onPress: q.reload }} />
      ) : null}
      {q.data && list.length === 0 && (
        <Txt size={13} color={p.muted}>
          {tab === 1 ? 'Start a course and it will show here.' : tab === 2 ? 'Finish a course to see it here.' : 'No courses yet.'}
        </Txt>
      )}
      {list.map((c) => {
        const ct = toneOf(p, c.tone);
        return (
          <Card key={c.id} style={{ marginBottom: 10 }} onPress={() => nav.push('CourseDetail', { courseId: c.id })}>
            <View style={{ flexDirection: 'row', alignItems: 'center' }}>
              <View style={{ width: 52, height: 52, borderRadius: 12, backgroundColor: ct.soft, alignItems: 'center', justifyContent: 'center' }}>
                <Icon name="book-outline" size={22} color={isDark ? ct.strong : ct.onSoft} />
              </View>
              <View style={{ flex: 1, marginLeft: 12 }}>
                <Overline color={p.muted}>
                  {c.tag.toUpperCase()} · {c.lessons} {c.lessons === 1 ? 'LESSON' : 'LESSONS'}
                </Overline>
                <Txt size={14.5} weight="bold" style={{ marginTop: 2 }}>
                  {c.title}
                </Txt>
                <Txt size={11} color={p.muted}>
                  {c.done ? 'Finished' : c.enrolled ? `In progress · ${c.completed} of ${c.lessons}` : 'Not started'} · {c.level}
                </Txt>
              </View>
              <Icon name="chevron-forward" size={18} color={p.muted} />
            </View>
          </Card>
        );
      })}
    </Screen>
  );
}
