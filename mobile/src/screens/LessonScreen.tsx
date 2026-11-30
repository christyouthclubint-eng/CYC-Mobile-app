import * as WebBrowser from 'expo-web-browser';
import { useVideoPlayer, VideoView } from 'expo-video';
import React, { useState } from 'react';
import { Pressable, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Icon } from '../components/Icon';
import { PageHeader } from '../components/PageHeader';
import { Screen } from '../components/Screen';
import { EmptyState, Skeleton } from '../components/states';
import { Display, Overline, Txt } from '../components/Txt';
import { Card, DecorCircle, notify, OutlineButton, PrimaryButton, StatusPill } from '../components/ui';
import { api, errorText } from '../lib/api';
import { formatMinutes, modulesOf, orderedLessons } from '../lib/course';
import type { CourseDetail } from '../lib/types';
import { useApi } from '../lib/useApi';
import { ScreenProps } from '../navigation/types';
import { brand } from '../theme/palette';
import { useTheme } from '../theme/ThemeContext';

const isFileVideo = (url: string) => /\.(mp4|m3u8|mov|webm)(\?|$)/i.test(url);

function LessonVideo({ uri }: { uri: string }) {
  const player = useVideoPlayer({ uri });
  return <VideoView player={player} nativeControls contentFit="contain" style={{ width: '100%', aspectRatio: 16 / 9, borderRadius: 18, backgroundColor: '#000' }} />;
}

/** One lesson: video or reading, scripture, notes, then complete & next. */
export default function LessonScreen({ route, navigation }: ScreenProps<'Lesson'>) {
  const { p, isDark } = useTheme();
  const insets = useSafeAreaInsets();
  const { courseId, lessonId } = route.params;
  const q = useApi(() => api<CourseDetail>(`/courses/${courseId}`), [courseId], { refetchOnFocus: false });
  const [busy, setBusy] = useState(false);

  const c = q.data;
  const lessons = c ? orderedLessons(c) : [];
  const index = lessons.findIndex((l) => l.id === lessonId);
  const lesson = lessons[index];

  if (!c || !lesson) {
    return (
      <Screen>
        <PageHeader title="Lesson" backIcon="close" />
        {q.error || (c && !lesson) ? (
          <EmptyState
            icon="book-outline"
            tone="red"
            title="Couldn’t open this lesson"
            body={q.error || 'This lesson is no longer in the course.'}
            primary={{ label: 'Try again', icon: 'refresh', onPress: q.reload }}
          />
        ) : (
          <>
            <Skeleton style={{ aspectRatio: 16 / 9, borderRadius: 18 }} />
            <Skeleton style={{ height: 28, width: '70%', borderRadius: 8, marginTop: 16 }} />
            <Skeleton style={{ height: 90, borderRadius: 12, marginTop: 12 }} />
          </>
        )}
      </Screen>
    );
  }

  const prev = lessons[index - 1];
  const next = lessons[index + 1];
  const moduleIndex = modulesOf(c).findIndex((m) => m.lessons.some((x) => x.lesson.id === lessonId));
  const quizAfter = c.quizzes.find((x) => x.lesson_id === lessonId);
  const open = (id: string) => navigation.replace('Lesson', { courseId, lessonId: id });

  const complete = async () => {
    setBusy(true);
    try {
      if (!lesson.completed) await api(`/course-lessons/${lesson.id}/completion`, { method: 'PUT' });
      const remaining = lessons.filter((l) => !l.completed && l.id !== lesson.id).length;
      if (quizAfter) navigation.replace('Quiz', { courseId, quizId: quizAfter.id });
      else if (next) open(next.id);
      else if (!remaining) {
        const unpassed = c.quizzes.find((x) => x.my_best_score === null || x.my_best_score < x.pass_mark);
        if (unpassed) navigation.replace('Quiz', { courseId, quizId: unpassed.id });
        else navigation.replace('CourseComplete', { courseId });
      } else navigation.goBack();
    } catch (err) {
      notify("Couldn't save your progress", errorText(err));
      setBusy(false);
    }
  };

  const footer = (
    <View
      style={{
        flexDirection: 'row',
        gap: 10,
        paddingHorizontal: 16,
        paddingTop: 12,
        paddingBottom: Math.max(insets.bottom, 12),
        borderTopWidth: 1,
        borderTopColor: p.border,
        backgroundColor: p.bg,
      }}
    >
      <OutlineButton label="Previous" height={46} style={{ flex: 1 }} onPress={() => (prev ? open(prev.id) : navigation.goBack())} />
      <PrimaryButton
        label={quizAfter ? 'Complete & quiz' : next ? 'Complete & next' : 'Finish course'}
        icon="checkmark"
        height={46}
        style={{ flex: 1.3 }}
        loading={busy}
        onPress={complete}
      />
    </View>
  );

  return (
    <Screen footer={footer}>
      {/* top bar with progress */}
      <View style={{ flexDirection: 'row', alignItems: 'center' }}>
        <Pressable hitSlop={12} onPress={() => navigation.goBack()} accessibilityLabel="Close lesson">
          <Icon name="close" size={22} color={p.text} />
        </Pressable>
        <View style={{ flex: 1, marginHorizontal: 14 }}>
          <Txt size={11.5} weight="semibold">
            Lesson {index + 1} of {lessons.length}
          </Txt>
          <View style={{ flexDirection: 'row', gap: 3, marginTop: 5 }}>
            {lessons.map((l, i) => (
              <View key={l.id} style={{ flex: 1, height: 3, borderRadius: 2, backgroundColor: l.completed || i <= index ? p.primary : p.border }} />
            ))}
          </View>
        </View>
        {lesson.completed ? <StatusPill label="Done" icon="checkmark" kind="success" /> : null}
      </View>

      {/* video */}
      {lesson.video_url ? (
        <View style={{ marginTop: 16 }}>
          {isFileVideo(lesson.video_url) ? (
            <LessonVideo uri={lesson.video_url} />
          ) : (
            <Pressable
              onPress={() => WebBrowser.openBrowserAsync(lesson.video_url!)}
              accessibilityRole="button"
              accessibilityLabel="Play the lesson video"
              style={{ aspectRatio: 1.6, borderRadius: 18, backgroundColor: brand.red, overflow: 'hidden', alignItems: 'center', justifyContent: 'center' }}
            >
              <DecorCircle size={150} color={brand.gold} right={-40} bottom={-60} />
              <View style={{ width: 54, height: 54, borderRadius: 27, backgroundColor: '#FFFFFF', alignItems: 'center', justifyContent: 'center' }}>
                <Icon name="play" size={24} color={brand.red} />
              </View>
              {lesson.duration_minutes ? (
                <Txt size={10.5} color="#FFFFFF" style={{ position: 'absolute', left: 12, bottom: 10 }}>
                  {formatMinutes(lesson.duration_minutes)}
                </Txt>
              ) : null}
            </Pressable>
          )}
        </View>
      ) : null}

      <Overline color={p.green.strong} style={{ marginTop: 16 }}>
        {c.title.toUpperCase()}
        {lesson.module_title ? ` · MODULE ${moduleIndex + 1}` : ''}
      </Overline>
      <Display size={24} style={{ marginTop: 4 }}>
        {lesson.title}
      </Display>
      {lesson.duration_minutes && !lesson.video_url ? (
        <Txt size={11.5} color={p.muted} style={{ marginTop: 4 }}>
          About {formatMinutes(lesson.duration_minutes)} to read
        </Txt>
      ) : null}

      {lesson.scripture_reference || lesson.scripture_text ? (
        <View style={{ backgroundColor: p.amber.soft, borderRadius: 14, padding: 14, marginTop: 14 }}>
          <View style={{ flexDirection: 'row', alignItems: 'center' }}>
            <Icon name="book-outline" size={14} color={p.amber.onSoft} />
            <Overline color={p.amber.onSoft} style={{ marginLeft: 6 }}>
              SCRIPTURE{lesson.scripture_reference ? ` · ${lesson.scripture_reference.toUpperCase()}` : ''}
            </Overline>
          </View>
          {lesson.scripture_text ? (
            <Txt size={13} weight="medium" color={p.amber.onSoft} style={{ marginTop: 6, lineHeight: 19 }}>
              {lesson.scripture_text}
            </Txt>
          ) : null}
        </View>
      ) : null}

      {lesson.body ? (
        <Txt size={14} style={{ marginTop: 14, lineHeight: 22 }} selectable>
          {lesson.body}
        </Txt>
      ) : null}

      {lesson.notes_url ? (
        <Card style={{ marginTop: 14 }} onPress={() => WebBrowser.openBrowserAsync(lesson.notes_url!)}>
          <View style={{ flexDirection: 'row', alignItems: 'center' }}>
            <View style={{ width: 38, height: 38, borderRadius: 19, backgroundColor: p.red.soft, alignItems: 'center', justifyContent: 'center' }}>
              <Icon name="document-text-outline" size={18} color={isDark ? '#FFFFFF' : p.red.strong} />
            </View>
            <View style={{ flex: 1, marginLeft: 12 }}>
              <Txt size={13.5} weight="semibold">
                Lesson notes
              </Txt>
              <Txt size={11} color={p.muted}>
                Open or download
              </Txt>
            </View>
            <Icon name="open-outline" size={19} color={p.text} />
          </View>
        </Card>
      ) : null}
    </Screen>
  );
}
