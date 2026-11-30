import React, { useState } from 'react';
import { Pressable, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Icon } from '../components/Icon';
import { PageHeader } from '../components/PageHeader';
import { Screen } from '../components/Screen';
import { EmptyState, Skeleton } from '../components/states';
import { Display, Overline, Txt } from '../components/Txt';
import { Card, DecorCircle, notify, OutlineButton, PrimaryButton, RoundIconButton } from '../components/ui';
import { api, errorText } from '../lib/api';
import { useAuth } from '../lib/auth';
import { modulesOf, orderedLessons } from '../lib/course';
import type { AnswerResult, CourseDetail, Lesson, Quiz, QuizAttempt } from '../lib/types';
import { useApi } from '../lib/useApi';
import { ScreenProps } from '../navigation/types';
import { brand } from '../theme/palette';
import { useTheme } from '../theme/ThemeContext';

const isTrueFalse = (options: string[]) => options.length === 2 && options.every((o) => /^(true|false)$/i.test(o.trim()));

/**
 * Quiz: each answer is checked straight away with the reason, then all
 * answers are submitted together for the score.
 */
export default function QuizScreen({ route, navigation }: ScreenProps<'Quiz'>) {
  const { p, isDark } = useTheme();
  const insets = useSafeAreaInsets();
  const { courseId, quizId } = route.params;
  const q = useApi(
    async () => {
      const [quiz, course] = await Promise.all([api<Quiz>(`/course-quizzes/${quizId}`), api<CourseDetail>(`/courses/${courseId}`).catch(() => null)]);
      return { quiz, course };
    },
    [quizId],
    { refetchOnFocus: false },
  );
  const [index, setIndex] = useState(0);
  const [choice, setChoice] = useState<number | null>(null);
  const [answers, setAnswers] = useState<number[]>([]);
  const [checked, setChecked] = useState<Record<number, AnswerResult>>({});
  const [result, setResult] = useState<QuizAttempt | null>(null);
  const [reviewing, setReviewing] = useState(false);
  const [busy, setBusy] = useState(false);

  const quiz = q.data?.quiz;
  const course = q.data?.course ?? null;
  const close = () => (navigation.canGoBack() ? navigation.goBack() : navigation.replace('CourseDetail', { courseId }));

  if (!quiz) {
    return (
      <Screen>
        <PageHeader title="Quiz" backIcon="close" />
        {q.error ? (
          <EmptyState icon="help-circle-outline" tone="red" title="Couldn’t load the quiz" body={q.error} primary={{ label: 'Try again', icon: 'refresh', onPress: q.reload }} />
        ) : (
          <>
            <Skeleton style={{ height: 30, width: '80%', borderRadius: 8, marginTop: 10 }} />
            {[0, 1, 2, 3].map((i) => (
              <Skeleton key={i} style={{ height: 52, borderRadius: 14, marginTop: 12 }} />
            ))}
          </>
        )}
      </Screen>
    );
  }
  if (!quiz.questions.length) {
    return (
      <Screen>
        <PageHeader title={quiz.title} backIcon="close" />
        <EmptyState icon="help-circle-outline" tone="amber" title="No questions yet" body="This quiz is still being written. Check back soon." />
      </Screen>
    );
  }

  const total = quiz.questions.length;
  const question = quiz.questions[index];
  const feedback = checked[index];
  const tf = isTrueFalse(question.options);
  const trueIndex = tf ? question.options.findIndex((o) => /^true$/i.test(o.trim())) : -1;

  const restart = () => {
    setIndex(0);
    setChoice(null);
    setAnswers([]);
    setChecked({});
    setResult(null);
    setReviewing(false);
  };

  if (result) {
    const lessons = course ? orderedLessons(course) : [];
    const nextLesson = lessons.find((l) => !l.completed);
    const modules = course ? modulesOf(course) : [];
    const moduleNo = modules.findIndex((m) => m.quizzes.some((x) => x.id === quiz.id)) + 1;
    const nextModule = nextLesson ? modules.find((m) => m.lessons.some((x) => x.lesson.id === nextLesson.id)) : undefined;
    const otherQuiz = course?.quizzes.find((x) => x.id !== quiz.id && (x.my_best_score === null || x.my_best_score < x.pass_mark));
    const finished = !nextLesson && !otherQuiz;
    return (
      <QuizResult
        quiz={quiz}
        result={result}
        moduleLabel={moduleNo > 0 && modules.some((m) => m.title) ? `MODULE ${moduleNo} QUIZ` : 'QUIZ'}
        nextLesson={nextLesson ? { lesson: nextLesson, n: lessons.indexOf(nextLesson) + 1, module: nextModule?.title ?? null } : null}
        finished={finished}
        checked={checked}
        answers={answers}
        reviewing={reviewing}
        onClose={close}
        onRetry={restart}
        onReview={() => setReviewing((v) => !v)}
        onContinue={() => {
          if (!result.passed) return restart();
          if (nextLesson) navigation.replace('Lesson', { courseId, lessonId: nextLesson.id });
          else if (otherQuiz) navigation.replace('Quiz', { courseId, quizId: otherQuiz.id });
          else navigation.replace('CourseComplete', { courseId });
        }}
      />
    );
  }

  const check = async () => {
    if (choice === null) return;
    setBusy(true);
    try {
      const r = await api<AnswerResult>(`/course-quizzes/${quiz.id}/check`, { method: 'POST', body: { question_index: index, answer: choice } });
      setChecked((c) => ({ ...c, [index]: r }));
      setAnswers((a) => Object.assign([...a], { [index]: choice }));
    } catch (err) {
      notify("Couldn't check your answer", errorText(err));
    } finally {
      setBusy(false);
    }
  };

  const nextQ = async () => {
    if (index < total - 1) {
      setIndex(index + 1);
      setChoice(null);
      return;
    }
    setBusy(true);
    try {
      setResult(await api<QuizAttempt>(`/course-quizzes/${quiz.id}/attempts`, { method: 'POST', body: { answers } }));
    } catch (err) {
      notify("Couldn't submit your answers", errorText(err));
    } finally {
      setBusy(false);
    }
  };

  const correct = Boolean(feedback?.correct);
  const stateOf = (i: number): OptState => (!feedback ? 'idle' : i === feedback.correct_index ? 'right' : choice === i ? 'wrong' : 'idle');

  // colours for the feedback panel
  const wrongBg = isDark ? '#7A2E00' : '#FFD9C7';
  const wrongBtn = isDark ? p.primary : '#B23A00';
  const panelBg = correct ? p.green.soft : wrongBg;
  const panelFg = correct ? p.green.onSoft : isDark ? '#FFE5D8' : '#5A1D00';

  const footer = !feedback ? (
    <View style={{ paddingHorizontal: 16, paddingTop: 12, paddingBottom: Math.max(insets.bottom, 12), borderTopWidth: 1, borderTopColor: p.border }}>
      <PrimaryButton label="Check answer" height={46} onPress={check} loading={busy} disabled={choice === null} />
    </View>
  ) : (
    <View style={{ backgroundColor: panelBg, padding: 16, paddingBottom: Math.max(insets.bottom, 16), borderTopLeftRadius: 20, borderTopRightRadius: 20 }}>
      <View style={{ flexDirection: 'row', alignItems: 'center' }}>
        <View
          style={{
            width: 22,
            height: 22,
            borderRadius: 11,
            backgroundColor: correct ? p.green.strong : wrongBtn,
            alignItems: 'center',
            justifyContent: 'center',
          }}
        >
          <Icon name={correct ? 'checkmark' : 'close'} size={14} color={correct ? p.green.onStrong : p.onPrimary} />
        </View>
        <Display size={18} color={panelFg} style={{ marginLeft: 8 }}>
          {correct ? 'That’s right' : 'Not quite'}
        </Display>
      </View>
      {feedback.explanation ? (
        <Txt size={12.5} color={panelFg} style={{ marginTop: 6, lineHeight: 18 }}>
          {feedback.explanation}
        </Txt>
      ) : !correct ? (
        <Txt size={12.5} color={panelFg} style={{ marginTop: 6, lineHeight: 18 }}>
          The right answer is “{question.options[feedback.correct_index]}”.
        </Txt>
      ) : null}
      <PrimaryButton
        label={index === total - 1 ? 'See results' : 'Next question'}
        height={44}
        background={correct ? p.green.strong : wrongBtn}
        foreground={correct ? p.green.onStrong : p.onPrimary}
        onPress={nextQ}
        loading={busy}
        style={{ marginTop: 12 }}
      />
    </View>
  );

  return (
    <Screen footer={footer}>
      <View style={{ flexDirection: 'row', alignItems: 'center' }}>
        <Pressable hitSlop={12} onPress={close} accessibilityLabel="Close quiz">
          <Icon name="close" size={22} color={p.text} />
        </Pressable>
        <View style={{ flex: 1, marginLeft: 14 }}>
          <Txt size={11.5} weight="semibold" numberOfLines={1}>
            {quiz.title} · Question {index + 1} of {total}
          </Txt>
          <View style={{ flexDirection: 'row', gap: 3, marginTop: 5 }}>
            {quiz.questions.map((_, i) => (
              <View key={i} style={{ flex: 1, height: 3, borderRadius: 2, backgroundColor: i <= index ? p.primary : p.border }} />
            ))}
          </View>
        </View>
      </View>

      <Overline color={p.link} style={{ marginTop: 22 }}>
        {tf ? 'TRUE OR FALSE' : 'MULTIPLE CHOICE'}
      </Overline>
      <Display size={22} style={{ marginTop: 6 }}>
        {question.prompt}
      </Display>

      <View style={{ marginTop: 18 }}>
        {!tf ? (
          question.options.map((opt, i) => (
            <ChoiceOption
              key={`${i}-${opt}`}
              letter={String.fromCharCode(65 + i)}
              text={opt}
              selected={choice === i}
              state={stateOf(i)}
              onPress={() => !feedback && setChoice(i)}
            />
          ))
        ) : (
          <View style={{ flexDirection: 'row', gap: 10 }}>
            {[true, false].map((v) => {
              const i = v ? trueIndex : 1 - trueIndex;
              return <TrueFalseOption key={String(v)} value={v} selected={choice === i} state={stateOf(i)} onPress={() => !feedback && setChoice(i)} />;
            })}
          </View>
        )}
      </View>
    </Screen>
  );
}

type OptState = 'idle' | 'right' | 'wrong';

function useOptionColors(selected: boolean, state: OptState) {
  const { p, isDark } = useTheme();
  if (state === 'right') return { bg: p.green.soft, border: p.green.strong, fg: p.green.onSoft, badgeBg: p.green.strong, badgeFg: p.green.onStrong };
  if (state === 'wrong')
    return {
      bg: isDark ? '#7A2E00' : '#FFD9C7',
      border: isDark ? '#FF9A6B' : '#B23A00',
      fg: isDark ? '#FFE5D8' : '#5A1D00',
      badgeBg: isDark ? '#FF9A6B' : '#B23A00',
      badgeFg: isDark ? '#3D1400' : '#FFFFFF',
    };
  if (selected) return { bg: p.red.soft, border: p.link, fg: p.red.onSoft, badgeBg: p.red.strong, badgeFg: p.red.onStrong };
  return { bg: p.surface, border: p.border, fg: p.text, badgeBg: p.surfaceAlt, badgeFg: p.text };
}

function ChoiceOption({
  letter,
  text,
  selected,
  state,
  onPress,
}: {
  letter: string;
  text: string;
  selected: boolean;
  state: OptState;
  onPress: () => void;
}) {
  const c = useOptionColors(selected, state);
  return (
    <Pressable
      onPress={onPress}
      style={{
        flexDirection: 'row',
        alignItems: 'center',
        backgroundColor: c.bg,
        borderWidth: 1.2,
        borderColor: c.border,
        borderRadius: 14,
        padding: 12,
        marginBottom: 10,
      }}
    >
      <View style={{ width: 26, height: 26, borderRadius: 13, backgroundColor: c.badgeBg, alignItems: 'center', justifyContent: 'center' }}>
        {state === 'idle' ? (
          <Txt size={12} weight="bold" color={c.badgeFg}>
            {letter}
          </Txt>
        ) : (
          <Icon name={state === 'right' ? 'checkmark' : 'close'} size={14} color={c.badgeFg} />
        )}
      </View>
      <Txt size={13.5} weight="medium" color={c.fg} style={{ flex: 1, marginLeft: 12 }}>
        {text}
      </Txt>
      {state !== 'idle' && (
        <Txt size={10.5} weight="bold" color={c.fg}>
          {state === 'right' ? 'Right answer' : 'Your answer'}
        </Txt>
      )}
    </Pressable>
  );
}

function TrueFalseOption({ value, selected, state, onPress }: { value: boolean; selected: boolean; state: OptState; onPress: () => void }) {
  const c = useOptionColors(selected, state);
  const { p } = useTheme();
  const filled = selected || state !== 'idle';
  return (
    <Pressable
      onPress={onPress}
      style={{
        flex: 1,
        height: 120,
        borderRadius: 16,
        borderWidth: 1.2,
        borderColor: c.border,
        backgroundColor: c.bg,
        alignItems: 'center',
        justifyContent: 'center',
      }}
    >
      <View
        style={{
          width: 44,
          height: 44,
          borderRadius: 22,
          backgroundColor: filled ? c.badgeBg : 'transparent',
          borderWidth: filled ? 0 : 1.4,
          borderColor: p.muted,
          alignItems: 'center',
          justifyContent: 'center',
        }}
      >
        <Icon name={value ? 'checkmark' : 'close'} size={22} color={filled ? c.badgeFg : p.muted} />
      </View>
      <Txt size={16} weight="bold" color={c.fg} style={{ marginTop: 10 }}>
        {value ? 'True' : 'False'}
      </Txt>
    </Pressable>
  );
}

function QuizResult({
  quiz,
  result,
  moduleLabel,
  nextLesson,
  finished,
  checked,
  answers,
  reviewing,
  onClose,
  onContinue,
  onRetry,
  onReview,
}: {
  quiz: Quiz;
  result: QuizAttempt;
  moduleLabel: string;
  nextLesson: { lesson: Lesson; n: number; module: string | null } | null;
  finished: boolean;
  checked: Record<number, AnswerResult>;
  answers: number[];
  reviewing: boolean;
  onClose: () => void;
  onContinue: () => void;
  onRetry: () => void;
  onReview: () => void;
}) {
  const { p, isDark } = useTheme();
  const insets = useSafeAreaInsets();
  const { profile } = useAuth();
  const first = (profile?.display_name ?? '').split(/\s+/)[0];
  const passed = result.passed;
  const t = passed ? p.green : p.amber;
  const attempts = quiz.attempt_count + 1;
  const footer = (
    <View style={{ paddingHorizontal: 16, paddingBottom: Math.max(insets.bottom, 14), gap: 10 }}>
      <PrimaryButton
        label={!passed ? 'Try again' : nextLesson ? `Continue to lesson ${nextLesson.n}` : finished ? 'See your certificate' : 'Next quiz'}
        icon={!passed ? 'refresh' : finished ? 'ribbon-outline' : undefined}
        height={46}
        onPress={onContinue}
      />
      <OutlineButton label={reviewing ? 'Hide answers' : 'Review answers'} height={46} onPress={onReview} />
    </View>
  );
  return (
    <Screen edgeToEdge padded={false} footer={footer}>
      <View style={{ backgroundColor: t.strong, paddingTop: insets.top + 8, paddingBottom: 26, paddingHorizontal: 16, overflow: 'hidden', alignItems: 'center' }}>
        <DecorCircle size={120} color={isDark ? '#5A4300' : '#FFE1A6'} left={-40} top={insets.top + 30} />
        <DecorCircle size={90} color={t.soft} right={-30} bottom={-30} />
        <DecorCircle size={14} color={brand.red} right={80} top={insets.top + 30} />
        <View style={{ alignSelf: 'flex-start' }}>
          <RoundIconButton icon="close" size={36} background={isDark ? '#000000' : '#FFFFFF'} foreground={isDark ? '#FFFFFF' : brand.ink} onPress={onClose} />
        </View>
        <Overline color={t.onStrong} style={{ marginTop: 10 }}>
          {moduleLabel} · {passed ? 'PASSED' : 'NOT PASSED YET'}
        </Overline>
        <Display size={52} color={t.onStrong} style={{ marginTop: 6, lineHeight: 56 }}>
          {result.correct_count}/{result.question_count}
        </Display>
        <Display size={20} color={t.onStrong} style={{ textAlign: 'center', marginTop: 6, alignSelf: 'stretch', paddingHorizontal: 12 }}>
          {passed ? `Well done${first ? `, ${first}` : ''}!` : `Almost there${first ? `, ${first}` : ''}.`}
        </Display>
      </View>
      <View style={{ padding: 16 }}>
        <View style={{ flexDirection: 'row', gap: 8 }}>
          <Stat value={`${Math.round(result.score)}%`} label="Your score" />
          <Stat value={`${quiz.pass_mark}%`} label="Needed to pass" />
          <Stat value={ordinal(attempts)} label="Attempt" />
        </View>
        <View style={{ flexDirection: 'row', alignItems: 'center', marginTop: 10 }}>
          <Icon name="checkmark" size={14} color={p.muted} />
          <Txt size={11.5} color={p.muted} style={{ marginLeft: 5 }}>
            Saved to your progress · today
          </Txt>
        </View>
        {passed && nextLesson ? (
          <Card style={{ marginTop: 14 }} onPress={onContinue}>
            <View style={{ flexDirection: 'row', alignItems: 'center' }}>
              <View style={{ width: 36, height: 36, borderRadius: 18, backgroundColor: p.green.soft, alignItems: 'center', justifyContent: 'center' }}>
                <Icon name="book-outline" size={17} color={isDark ? p.green.strong : p.green.onSoft} />
              </View>
              <View style={{ flex: 1, marginLeft: 12 }}>
                <Overline color={p.muted}>UP NEXT</Overline>
                <Txt size={13.5} weight="bold">
                  {nextLesson.n}. {nextLesson.lesson.title}
                </Txt>
                {nextLesson.module ? (
                  <Txt size={11} color={p.muted}>
                    {nextLesson.module}
                  </Txt>
                ) : null}
              </View>
              <Icon name="chevron-forward" size={18} color={p.muted} />
            </View>
          </Card>
        ) : null}
        {!passed ? (
          <Pressable onPress={onRetry} style={{ alignSelf: 'center', marginTop: 14, padding: 6 }}>
            <Txt size={12.5} weight="semibold" color={p.link}>
              Start again from question 1
            </Txt>
          </Pressable>
        ) : null}
        {reviewing
          ? quiz.questions.map((qq, i) => {
              const r = checked[i];
              const mine = answers[i];
              return (
                <Card key={i} style={{ marginTop: 10 }}>
                  <Txt size={12} color={p.muted}>
                    Question {i + 1}
                  </Txt>
                  <Txt size={14} weight="bold" style={{ marginTop: 2 }}>
                    {qq.prompt}
                  </Txt>
                  <View style={{ flexDirection: 'row', alignItems: 'center', marginTop: 8 }}>
                    <Icon name={r?.correct ? 'checkmark-circle' : 'close-circle'} size={16} color={r?.correct ? p.green.strong : p.red.strong} />
                    <Txt size={12.5} style={{ marginLeft: 6, flex: 1 }}>
                      Your answer: {mine !== undefined ? qq.options[mine] : '—'}
                    </Txt>
                  </View>
                  {r && !r.correct ? (
                    <Txt size={12.5} color={p.green.strong} style={{ marginTop: 4, marginLeft: 22 }}>
                      Right answer: {qq.options[r.correct_index]}
                    </Txt>
                  ) : null}
                </Card>
              );
            })
          : null}
      </View>
    </Screen>
  );
}

const ordinal = (n: number) => `${n}${n % 10 === 1 && n % 100 !== 11 ? 'st' : n % 10 === 2 && n % 100 !== 12 ? 'nd' : n % 10 === 3 && n % 100 !== 13 ? 'rd' : 'th'}`;

function Stat({ value, label }: { value: string; label: string }) {
  const { p } = useTheme();
  return (
    <Card padding={12} style={{ flex: 1 }}>
      <Display size={20}>{value}</Display>
      <Txt size={10.5} color={p.muted} style={{ marginTop: 2 }}>
        {label}
      </Txt>
    </Card>
  );
}
