import React, { useState } from 'react';
import { Pressable, Share, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Icon, IconName } from '../components/Icon';
import { Screen } from '../components/Screen';
import { Display, Overline, Txt } from '../components/Txt';
import { useAccountGate } from '../components/AccountGate';
import { PageHeader } from '../components/PageHeader';
import { EmptyState, Skeleton } from '../components/states';
import { DecorCircle, notify, PrimaryButton, RoundIconButton, SectionHeader, ThinProgress } from '../components/ui';
import { api, errorText } from '../lib/api';
import { formatMinutes, modulesOf, orderedLessons, quizPassed, totalMinutes } from '../lib/course';
import { plural } from '../lib/format';
import type { CourseDetail, Lesson } from '../lib/types';
import { useApi } from '../lib/useApi';
import { ScreenProps } from '../navigation/types';
import { alpha, brand } from '../theme/palette';
import { useTheme } from '../theme/ThemeContext';

const KIND_ICON: Record<'video' | 'reading' | 'quiz', IconName> = {
  video: 'play-circle-outline',
  reading: 'reader-outline',
  quiz: 'help-circle-outline',
};

export default function CourseDetailScreen({ route, navigation }: ScreenProps<'CourseDetail'>) {
  const { p, isDark } = useTheme();
  const insets = useSafeAreaInsets();
  const gate = useAccountGate();
  const { courseId } = route.params;
  const q = useApi(() => api<CourseDetail>(`/courses/${courseId}`), [courseId]);
  const [busy, setBusy] = useState(false);
  const [closed, setClosed] = useState<Record<number, boolean>>({});
  const t = p.green;
  const heroBtn = { background: isDark ? '#000000' : '#FFFFFF', foreground: isDark ? '#FFFFFF' : brand.ink };
  const c = q.data;

  if (!c) {
    return (
      <Screen>
        <PageHeader title="Course" />
        {q.error ? (
          <EmptyState icon="book-outline" tone="red" title="Couldn’t load this course" body={q.error} primary={{ label: 'Try again', icon: 'refresh', onPress: q.reload }} />
        ) : (
          <>
            <Skeleton style={{ height: 200, borderRadius: 20 }} />
            <Skeleton style={{ height: 46, borderRadius: 23, marginTop: 14 }} />
            <Skeleton style={{ height: 120, borderRadius: 16, marginTop: 14 }} />
          </>
        )}
      </Screen>
    );
  }

  const lessons = orderedLessons(c);
  const done = lessons.filter((l) => l.completed).length;
  const minutes = totalMinutes(c);
  const next = lessons.find((l) => !l.completed);
  const nextIndex = next ? lessons.indexOf(next) + 1 : lessons.length;
  const modules = modulesOf(c);
  const hasModules = modules.some((m) => m.title);
  const allQuizzesPassed = c.quizzes.every(quizPassed);

  const openLesson = (l: Lesson) => navigation.push('Lesson', { courseId: c.id, lessonId: l.id });

  const enrol = async () => {
    if (!gate({ title: 'Create an account to take courses', text: "Your progress is saved as you go, and you'll earn a certificate when you finish." })) return false;
    if (c.enrolled) return true;
    setBusy(true);
    try {
      await api(`/courses/${c.id}/enrollment`, { method: 'PUT' });
      q.setData({ ...c, enrolled: true });
      return true;
    } catch (err) {
      notify("Couldn't start the course", errorText(err));
      return false;
    } finally {
      setBusy(false);
    }
  };

  const start = async () => {
    if (!(await enrol())) return;
    const target = next ?? lessons[0];
    if (target) openLesson(target);
  };

  const meta = [hasModules ? plural(modules.length, 'module') : null, plural(lessons.length, 'lesson'), minutes ? `about ${formatMinutes(minutes)}` : null]
    .filter(Boolean)
    .join(' · ');

  return (
    <Screen edgeToEdge padded={false} onRefresh={q.refresh} refreshing={q.refreshing}>
      {/* hero */}
      <View style={{ backgroundColor: t.soft, paddingTop: insets.top + 8, paddingHorizontal: 16, paddingBottom: 18, overflow: 'hidden' }}>
        <DecorCircle size={190} color={isDark ? '#5A4300' : '#FFE1A6'} right={-70} top={insets.top + 70} />
        <DecorCircle size={18} color={brand.red} right={110} top={insets.top + 40} />
        <View style={{ flexDirection: 'row' }}>
          <RoundIconButton icon="arrow-back" size={38} {...heroBtn} onPress={() => (navigation.canGoBack() ? navigation.goBack() : navigation.navigate('Courses'))} />
          <View style={{ flex: 1 }} />
          <RoundIconButton icon="share-social-outline" size={38} {...heroBtn} onPress={() => Share.share({ message: `Take “${c.title}” on the CYC app.` })} />
        </View>
        <Overline color={t.onSoft} style={{ marginTop: 34 }}>
          COURSE{c.category ? ` · ${c.category.toUpperCase()}` : ''}
        </Overline>
        <Display size={32} color={t.onSoft} style={{ marginTop: 4, maxWidth: 260 }}>
          {c.title}
        </Display>
        <Txt size={12} color={t.onSoft} style={{ marginTop: 8 }}>
          {meta}
        </Txt>
        {c.enrolled ? (
          <>
            <View style={{ marginTop: 10 }}>
              <ThinProgress value={lessons.length ? done / lessons.length : 0} color={isDark ? '#FFFFFF' : '#1B1815'} track={alpha(t.onSoft, 0.2)} />
            </View>
            <Txt size={11.5} weight="semibold" color={t.onSoft} style={{ marginTop: 6 }}>
              {c.completed_at ? 'Course complete' : `${done} of ${plural(lessons.length, 'lesson')} done · progress saved`}
            </Txt>
          </>
        ) : null}
      </View>

      <View style={{ paddingHorizontal: 16, paddingTop: 14 }}>
        {lessons.length ? (
          <PrimaryButton
            label={!c.enrolled ? 'Start course' : c.completed_at || !next ? 'Review course' : `Continue lesson ${nextIndex}`}
            icon="play-outline"
            height={46}
            loading={busy}
            onPress={start}
          />
        ) : null}

        {c.description || c.summary ? (
          <>
            <SectionHeader title="About this course" />
            <Txt size={13} color={p.muted} style={{ lineHeight: 19 }}>
              {c.description || c.summary}
            </Txt>
            {c.instructor_name ? (
              <Txt size={12.5} weight="semibold" style={{ marginTop: 8 }}>
                Taught by {c.instructor_name}
              </Txt>
            ) : null}
          </>
        ) : null}

        <SectionHeader title="What’s inside" />
        {!lessons.length && !c.quizzes.length ? (
          <Txt size={13} color={p.muted}>
            Lessons are on the way.
          </Txt>
        ) : null}
        {modules.map((m, mi) => {
          const allDone = m.lessons.length > 0 && m.lessons.every((x) => x.lesson.completed);
          const isOpen = !(closed[mi] ?? (hasModules && allDone && m.quizzes.every(quizPassed)));
          const summary = `${plural(m.lessons.length, 'lesson')}${m.quizzes.length ? ` and ${m.quizzes.length === 1 ? 'a quiz' : plural(m.quizzes.length, 'quiz', 'quizzes')}` : ''}${allDone ? ' · Done' : ''}`;
          return (
            <View key={mi} style={{ borderWidth: 1, borderColor: p.border, backgroundColor: p.surface, borderRadius: 16, marginBottom: 10, overflow: 'hidden' }}>
              <Pressable onPress={() => setClosed((o) => ({ ...o, [mi]: isOpen }))} style={{ flexDirection: 'row', alignItems: 'center', padding: 14 }}>
                <View style={{ flex: 1 }}>
                  <Txt size={14} weight="bold">
                    {m.title ? `Module ${mi + 1} · ${m.title}` : hasModules ? `Module ${mi + 1}` : 'Lessons'}
                  </Txt>
                  <Txt size={11} color={p.muted}>
                    {summary}
                  </Txt>
                </View>
                <Icon name={isOpen ? 'chevron-up' : 'chevron-down'} size={18} color={p.muted} />
              </Pressable>
              {isOpen ? (
                <>
                  {m.lessons.map(({ lesson: l, n }) => {
                    const current = c.enrolled && next?.id === l.id;
                    const kind = l.video_url ? 'video' : 'reading';
                    return (
                      <Pressable
                        key={l.id}
                        onPress={async () => (await enrol()) && openLesson(l)}
                        style={{
                          flexDirection: 'row',
                          alignItems: 'center',
                          paddingHorizontal: 14,
                          paddingVertical: 11,
                          borderTopWidth: 1,
                          borderTopColor: p.border,
                          backgroundColor: current ? p.green.soft : 'transparent',
                        }}
                      >
                        <LessonDot complete={l.completed} current={current} quiz={false} />
                        <View style={{ flex: 1, marginLeft: 12 }}>
                          <Txt size={13} weight="semibold" color={current ? p.green.onSoft : p.text}>
                            {n}. {l.title}
                          </Txt>
                          <Txt size={10.5} color={current ? p.green.onSoft : p.muted}>
                            {current ? 'Up next' : cap(kind)}
                            {l.duration_minutes ? ` · ${formatMinutes(l.duration_minutes)}` : ''}
                          </Txt>
                        </View>
                        <Icon name={KIND_ICON[kind]} size={16} color={current ? p.green.onSoft : p.muted} />
                      </Pressable>
                    );
                  })}
                  {m.quizzes.map((quiz) => (
                    <Pressable
                      key={quiz.id}
                      onPress={async () => (await enrol()) && navigation.push('Quiz', { courseId: c.id, quizId: quiz.id })}
                      style={{ flexDirection: 'row', alignItems: 'center', paddingHorizontal: 14, paddingVertical: 11, borderTopWidth: 1, borderTopColor: p.border }}
                    >
                      <LessonDot complete={quizPassed(quiz)} current={false} quiz={!quizPassed(quiz)} />
                      <View style={{ flex: 1, marginLeft: 12 }}>
                        <Txt size={13} weight="semibold">
                          {quiz.title}
                        </Txt>
                        <Txt size={10.5} color={p.muted}>
                          {quizPassed(quiz)
                            ? `Passed · best ${quiz.my_best_score}%`
                            : `${plural(quiz.question_count, 'question')} · pass mark ${quiz.pass_mark}%${quiz.my_best_score !== null ? ` · best ${quiz.my_best_score}%` : ''}`}
                        </Txt>
                      </View>
                      <Icon name={KIND_ICON.quiz} size={16} color={p.muted} />
                    </Pressable>
                  ))}
                </>
              ) : null}
            </View>
          );
        })}

        <Pressable
          onPress={() => (c.completed_at ? navigation.push('Certificate', { certId: c.id }) : undefined)}
          style={{ flexDirection: 'row', alignItems: 'center', backgroundColor: p.amber.soft, borderRadius: 16, padding: 14, marginTop: 4 }}
        >
          <View style={{ width: 34, height: 34, borderRadius: 17, backgroundColor: p.amber.strong, alignItems: 'center', justifyContent: 'center' }}>
            <Icon name="ribbon-outline" size={17} color={p.amber.onStrong} />
          </View>
          <View style={{ flex: 1, marginLeft: 12 }}>
            <Txt size={13} weight="bold" color={p.amber.onSoft}>
              {c.completed_at ? 'View your certificate' : 'Certificate on completion'}
            </Txt>
            <Txt size={11} color={p.amber.onSoft}>
              {c.completed_at
                ? 'Download it or share the link.'
                : c.quizzes.length
                  ? `Finish every lesson and pass ${c.quizzes.length === 1 ? 'the quiz' : 'every quiz'}.${allQuizzesPassed && c.quizzes.length ? ' Quizzes passed.' : ''}`
                  : 'Finish every lesson.'}
            </Txt>
          </View>
          {c.completed_at ? <Icon name="chevron-forward" size={17} color={p.amber.onSoft} /> : null}
        </Pressable>
      </View>
    </Screen>
  );
}

function cap(s: string) {
  return s.charAt(0).toUpperCase() + s.slice(1);
}

function LessonDot({ complete, current, quiz }: { complete: boolean; current: boolean; quiz: boolean }) {
  const { p } = useTheme();
  if (quiz) {
    return (
      <View style={{ width: 24, height: 24, borderRadius: 12, backgroundColor: p.amber.soft, alignItems: 'center', justifyContent: 'center' }}>
        <Icon name="list-outline" size={13} color={p.amber.onSoft} />
      </View>
    );
  }
  if (complete) {
    return (
      <View style={{ width: 24, height: 24, borderRadius: 12, backgroundColor: p.green.strong, alignItems: 'center', justifyContent: 'center' }}>
        <Icon name="checkmark" size={14} color={p.green.onStrong} />
      </View>
    );
  }
  if (current) {
    return (
      <View style={{ width: 24, height: 24, borderRadius: 12, backgroundColor: p.green.onSoft, alignItems: 'center', justifyContent: 'center' }}>
        <Icon name="play" size={11} color={p.green.soft} />
      </View>
    );
  }
  return <View style={{ width: 24, height: 24, borderRadius: 12, borderWidth: 1.5, borderColor: p.muted }} />;
}
