import React from 'react';
import { Pressable, View } from 'react-native';
import { StatusBar } from 'expo-status-bar';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Icon } from '../components/Icon';
import { Display, Overline, Txt } from '../components/Txt';
import { DecorCircle, RoundIconButton } from '../components/ui';
import { api } from '../lib/api';
import { plural } from '../lib/format';
import type { CourseDetail } from '../lib/types';
import { useApi } from '../lib/useApi';
import { ScreenProps } from '../navigation/types';
import { brand } from '../theme/palette';

/** Full-screen celebration after the last lesson + final quiz. */
export default function CourseCompleteScreen({ route, navigation }: ScreenProps<'CourseComplete'>) {
  const insets = useSafeAreaInsets();
  const { courseId } = route.params;
  const q = useApi(() => api<CourseDetail>(`/courses/${courseId}`), [courseId], { refetchOnFocus: false });
  const course = q.data;
  const complete = Boolean(course?.completed_at);
  return (
    <View style={{ flex: 1, backgroundColor: brand.red, overflow: 'hidden', paddingTop: insets.top + 8, paddingHorizontal: 18, paddingBottom: Math.max(insets.bottom, 16) }}>
      <StatusBar style="light" />
      <DecorCircle size={170} color={brand.gold} left={-90} top={110} />
      <DecorCircle size={190} color={brand.gold} right={-80} bottom={110} />
      <DecorCircle size={16} color={brand.green} right={70} top={170} />
      <DecorCircle size={10} color="#FFFFFF" right={130} top={90} />
      <DecorCircle size={12} color={brand.green} left={40} bottom={150} />
      <DecorCircle size={9} color="#FFFFFF" left={70} top={250} />

      <RoundIconButton icon="close" size={36} background="#FFFFFF" foreground={brand.ink} onPress={() => navigation.goBack()} />

      <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 8 }}>
        <View style={{ width: 86, height: 86, borderRadius: 43, backgroundColor: '#FFFFFF', alignItems: 'center', justifyContent: 'center' }}>
          <Icon name="ribbon-outline" size={38} color={brand.red} />
        </View>
        <Overline color="#FFFFFF" style={{ marginTop: 20 }}>
          {course && !complete ? 'ALMOST THERE' : 'COURSE COMPLETE'}
        </Overline>
        <Display size={34} color="#FFFFFF" style={{ textAlign: 'center', marginTop: 8, lineHeight: 37 }}>
          {course ? (complete ? `You finished ${course.title}` : `Nearly done with ${course.title}`) : 'Well done!'}
        </Display>
        <Txt size={13} color="#FFFFFF" style={{ textAlign: 'center', marginTop: 10, opacity: 0.9, lineHeight: 19 }}>
          {!course
            ? 'Checking your certificate…'
            : complete
              ? `${plural(course.lesson_count, 'lesson')}${course.quiz_count ? ' and every quiz' : ''} done. Your certificate is ready to view, download and share.`
              : 'Finish the remaining lessons and pass every quiz to get your certificate.'}
        </Txt>
      </View>

      <Pressable
        onPress={() => (complete ? navigation.replace('Certificate', { certId: courseId }) : navigation.replace('CourseDetail', { courseId }))}
        style={{ height: 48, borderRadius: 24, backgroundColor: '#FFFFFF', alignItems: 'center', justifyContent: 'center' }}
      >
        <Txt size={14} weight="semibold" color={brand.red}>
          {course && !complete ? 'Back to the course' : 'View certificate'}
        </Txt>
      </Pressable>
      <Pressable
        onPress={() => navigation.navigate('Courses')}
        style={{ height: 48, borderRadius: 24, borderWidth: 1.2, borderColor: '#FFFFFF', alignItems: 'center', justifyContent: 'center', marginTop: 10 }}
      >
        <Txt size={14} weight="semibold" color="#FFFFFF">
          Back to courses
        </Txt>
      </Pressable>
    </View>
  );
}
