import React from 'react';
import { KeyboardAvoidingView, Platform, ScrollView, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { useNav } from '../navigation/types';
import { useTheme } from '../theme/ThemeContext';
import { Icon } from './Icon';
import { Display, Txt } from './Txt';
import { RoundIconButton } from './ui';

type Props = {
  title: string;
  subtitle?: string;
  /** "Step 2 of 5" dots. */
  step?: { at: number; of: number };
  onBack?: () => void;
  back?: boolean;
  children: React.ReactNode;
  footer?: React.ReactNode;
};

/** Page layout for sign-in, sign-up, codes and onboarding. */
export function AuthPage({ title, subtitle, step, onBack, back = true, children, footer }: Props) {
  const { p } = useTheme();
  const nav = useNav();
  const insets = useSafeAreaInsets();
  const goBack = onBack ?? (() => (nav.canGoBack() ? nav.goBack() : nav.reset({ index: 0, routes: [{ name: 'Welcome' }] })));
  return (
    <KeyboardAvoidingView style={{ flex: 1, backgroundColor: p.bg }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <ScrollView
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={{ flexGrow: 1, paddingTop: insets.top + 8, paddingHorizontal: 20, paddingBottom: 20 }}
      >
        <View style={{ flexDirection: 'row', alignItems: 'center', minHeight: 40 }}>
          {back ? <RoundIconButton icon="arrow-back" background="transparent" onPress={goBack} /> : null}
          {step ? (
            <View style={{ flex: 1, flexDirection: 'row', justifyContent: 'flex-end', alignItems: 'center', gap: 5 }}>
              {Array.from({ length: step.of }, (_, i) => (
                <View
                  key={i}
                  style={{ width: i + 1 === step.at ? 22 : 8, height: 8, borderRadius: 4, backgroundColor: i < step.at ? p.primary : p.border }}
                />
              ))}
              <Txt size={11.5} color={p.muted} style={{ marginLeft: 6 }}>
                Step {step.at} of {step.of}
              </Txt>
            </View>
          ) : null}
        </View>
        <Display size={27} style={{ marginTop: 22 }} accessibilityRole="header">
          {title}
        </Display>
        {subtitle ? (
          <Txt size={13.5} color={p.muted} style={{ marginTop: 6, lineHeight: 19 }}>
            {subtitle}
          </Txt>
        ) : null}
        <View style={{ marginTop: 22, flexGrow: 1 }}>{children}</View>
      </ScrollView>
      {footer ? <View style={{ paddingHorizontal: 20, paddingTop: 8, paddingBottom: Math.max(insets.bottom, 14) }}>{footer}</View> : null}
    </KeyboardAvoidingView>
  );
}

/** Red box for a problem the person needs to fix. */
export function ErrorBox({ text }: { text: string }) {
  const { p } = useTheme();
  if (!text) return null;
  return (
    <View accessibilityRole="alert" style={{ flexDirection: 'row', alignItems: 'flex-start', marginVertical: 8, backgroundColor: p.red.soft, borderRadius: 12, padding: 12 }}>
      <Icon name="alert-circle" size={18} color={p.red.onSoft} />
      <Txt size={12.5} color={p.red.onSoft} style={{ marginLeft: 8, flex: 1, lineHeight: 18 }}>
        {text}
      </Txt>
    </View>
  );
}
