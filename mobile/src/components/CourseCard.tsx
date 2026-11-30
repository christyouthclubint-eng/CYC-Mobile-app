import React from 'react';
import { DimensionValue, Pressable, View } from 'react-native';

import type { Course } from '../data/models';
import { PersonAvatar } from './PersonAvatar';
import { useNav } from '../navigation/types';
import { alpha } from '../theme/palette';
import { useTheme } from '../theme/ThemeContext';
import { Icon } from './Icon';
import { Display, Txt } from './Txt';
import { DecorCircle } from './ui';

/** Course card with a cover, teacher, progress and the next lesson. Used on Home, Learn and Courses. */
export function CourseCard({ course: c, width = 280 }: { course: Course; width?: DimensionValue }) {
  const { p } = useTheme();
  const nav = useNav();
  const info = c;
  const started = c.completed > 0 || c.enrolled;
  const pct = c.lessons ? Math.round((c.completed / c.lessons) * 100) : 0;
  const next = c.done ? 'Course finished · view certificate' : c.completed < c.lessons ? `Lesson ${c.completed + 1} of ${c.lessons}` : 'Final quiz';
  return (
    <Pressable
      onPress={() => nav.push('CourseDetail', { courseId: c.id })}
      style={{ width, backgroundColor: p.surface, borderRadius: 22, borderWidth: 1, borderColor: p.border, overflow: 'hidden' }}
    >
      {/* Cover */}
      <View style={{ height: 120, backgroundColor: info.cover, padding: 12, overflow: 'hidden' }}>
        <DecorCircle size={150} color={alpha(info.accent, 0.35)} top={-40} right={-50} />
        <DecorCircle size={60} color={alpha('#FFFFFF', 0.1)} top={70} right={110} />
        <View style={{ position: 'absolute', right: 22, top: 26 }}>
          <Icon name={info.icon} size={58} color={alpha('#FFFFFF', 0.9)} />
        </View>
        <View style={{ flexDirection: 'row' }}>
          <View style={{ backgroundColor: alpha('#000000', 0.25), borderRadius: 999, paddingHorizontal: 10, paddingVertical: 4 }}>
            <Txt size={10.5} weight="bold" color="#FFFFFF">
              {info.tag.toUpperCase()}
            </Txt>
          </View>
        </View>
        <View style={{ flex: 1 }} />
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
          <View style={{ flexDirection: 'row', alignItems: 'center' }}>
            <Icon name="play-circle" size={14} color="#FFFFFF" />
            <Txt size={11.5} weight="semibold" color="#FFFFFF" style={{ marginLeft: 4 }}>
              {c.lessons} {c.lessons === 1 ? 'lesson' : 'lessons'}
            </Txt>
          </View>
          {c.api.quiz_count ? (
            <View style={{ flexDirection: 'row', alignItems: 'center' }}>
              <Icon name="help-circle" size={14} color="#FFFFFF" />
              <Txt size={11.5} weight="semibold" color="#FFFFFF" style={{ marginLeft: 4 }}>
                {c.api.quiz_count} {c.api.quiz_count === 1 ? 'quiz' : 'quizzes'}
              </Txt>
            </View>
          ) : null}
        </View>
      </View>

      {/* Body */}
      <View style={{ padding: 14 }}>
        <Txt size={11} weight="semibold" color={p.muted}>
          {info.level}
        </Txt>
        <Display size={18} numberOfLines={1} style={{ marginTop: 2 }}>
          {c.title}
        </Display>
        <View style={{ flexDirection: 'row', alignItems: 'center', marginTop: 8 }}>
          <PersonAvatar name={info.teacher} size={22} color={info.cover} />
          <Txt size={12} color={p.muted} style={{ marginLeft: 6 }}>
            {info.teacher}
          </Txt>
        </View>

        {started ? (
          <>
            <View style={{ flexDirection: 'row', justifyContent: 'space-between', marginTop: 12 }}>
              <Txt size={11.5} weight="semibold">
                {c.completed} of {c.lessons} lessons
              </Txt>
              <Txt size={11.5} weight="bold" color={info.cover}>
                {pct}%
              </Txt>
            </View>
            <View style={{ height: 6, borderRadius: 3, backgroundColor: p.surfaceAlt, marginTop: 6 }}>
              <View style={{ width: `${pct}%`, height: 6, borderRadius: 3, backgroundColor: info.cover }} />
            </View>
          </>
        ) : (
          <Txt size={11.5} color={p.muted} style={{ marginTop: 12 }}>
            New · start any time
          </Txt>
        )}

        {/* Next lesson */}
        <View
          style={{
            flexDirection: 'row',
            alignItems: 'center',
            marginTop: 12,
            backgroundColor: p.bg,
            borderRadius: 14,
            padding: 8,
          }}
        >
          <View style={{ width: 34, height: 34, borderRadius: 17, backgroundColor: info.cover, alignItems: 'center', justifyContent: 'center' }}>
            <Icon name="play" size={16} color="#FFFFFF" />
          </View>
          <View style={{ flex: 1, marginLeft: 10 }}>
            <Txt size={11} weight="bold" color={info.cover}>
              {c.done ? 'COMPLETED' : started ? 'CONTINUE' : 'START COURSE'}
            </Txt>
            <Txt size={12.5} weight="semibold" numberOfLines={1}>
              {next}
            </Txt>
          </View>
        </View>
      </View>
    </Pressable>
  );
}

