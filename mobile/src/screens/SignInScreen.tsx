import React, { useState } from 'react';
import { KeyboardAvoidingView, Platform, Pressable, ScrollView, TextInput, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Icon, IconName } from '../components/Icon';
import { Display, Txt } from '../components/Txt';
import { GoogleButton, OrDivider } from '../components/GoogleButton';
import { PrimaryButton, RoundIconButton } from '../components/ui';
import { ApiError, errorText } from '../lib/api';
import { useAuth } from '../lib/auth';
import { goToStep } from '../lib/authFlow';
import { useNav } from '../navigation/types';
import { fonts } from '../theme/fonts';
import { alpha } from '../theme/palette';
import { useTheme } from '../theme/ThemeContext';

export default function SignInScreen() {
  const { p } = useTheme();
  const nav = useNav();
  const insets = useSafeAreaInsets();
  const { signIn: doSignIn, signInWithGoogle } = useAuth();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [hidden, setHidden] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const ready = /.+@.+\..+/.test(email.trim()) && password.length > 0;

  const signIn = async () => {
    if (!ready || busy) return;
    setBusy(true);
    setError('');
    try {
      const step = await doSignIn(email, password);
      if (step.kind !== 'done') setBusy(false);
      goToStep(step);
    } catch (err) {
      setBusy(false);
      if (err instanceof ApiError && err.status === 401) setError('That email and password don’t match. Check them and try again.');
      else setError(errorText(err));
    }
  };

  return (
    <KeyboardAvoidingView
      style={{ flex: 1, backgroundColor: p.bg }}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
    >
      <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={{ flexGrow: 1, paddingTop: insets.top + 8, paddingHorizontal: 20, paddingBottom: insets.bottom + 20 }}>
        <RoundIconButton icon="arrow-back" background="transparent" onPress={() => (nav.canGoBack() ? nav.goBack() : nav.replace('Welcome'))} />

        <Display size={28} style={{ marginTop: 28 }}>
          Welcome back
        </Display>
        <Txt size={13.5} color={p.muted} style={{ marginTop: 6 }}>
          Sign in to pick up where you left off.
        </Txt>

        <View style={{ marginTop: 22 }}>
          <GoogleButton
            disabled={busy}
            onError={setError}
            onIdToken={async (idToken) => {
              setError('');
              try {
                goToStep(await signInWithGoogle(idToken));
              } catch (err) {
                setError(errorText(err));
              }
            }}
          />
          <OrDivider />
        </View>
        <View style={{ gap: 14 }}>
          <Field
            label="Email address"
            icon="mail-outline"
            value={email}
            onChangeText={setEmail}
            keyboardType="email-address"
            autoComplete="email"
          />
          <Field
            label="Password"
            icon="lock-closed-outline"
            value={password}
            onChangeText={setPassword}
            secure={hidden}
            autoComplete="current-password"
            onSubmitEditing={signIn}
            right={
              <Pressable onPress={() => setHidden((h) => !h)} hitSlop={10} style={{ padding: 8 }}>
                <Icon name={hidden ? 'eye-outline' : 'eye-off-outline'} size={20} color={p.text} />
              </Pressable>
            }
          />
        </View>

        {error ? (
          <View accessibilityRole="alert" style={{ flexDirection: 'row', alignItems: 'flex-start', marginTop: 14, backgroundColor: p.red.soft, borderRadius: 12, padding: 12 }}>
            <Icon name="alert-circle" size={18} color={p.red.onSoft} />
            <Txt size={12.5} color={p.red.onSoft} style={{ marginLeft: 8, flex: 1, lineHeight: 18 }}>
              {error}
            </Txt>
          </View>
        ) : null}

        <Pressable onPress={() => nav.push('ForgotPassword')} style={{ alignSelf: 'flex-end', marginTop: 18 }}>
          <Txt size={13} weight="semibold" color={p.link}>
            Forgot password?
          </Txt>
        </Pressable>

        <View style={{ flex: 1 }} />

        <PrimaryButton label="Sign in" onPress={signIn} loading={busy} disabled={!ready} />
        <Pressable onPress={() => nav.replace('SignUp')} style={{ alignSelf: 'center', marginTop: 18 }}>
          <Txt size={13} weight="semibold" color={p.link}>
            New to CYC? Create account
          </Txt>
        </Pressable>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

type FieldProps = {
  label: string;
  icon: IconName;
  value: string;
  onChangeText: (v: string) => void;
  secure?: boolean;
  right?: React.ReactNode;
  keyboardType?: 'default' | 'email-address';
  autoComplete?: 'email' | 'current-password';
  onSubmitEditing?: () => void;
};

function Field({ label, icon, value, onChangeText, secure, right, keyboardType = 'default', autoComplete, onSubmitEditing }: FieldProps) {
  const { p } = useTheme();
  return (
    <View
      style={{
        height: 58,
        borderRadius: 30,
        borderWidth: 1,
        borderColor: alpha(p.muted, 0.5),
        backgroundColor: p.surface,
        flexDirection: 'row',
        alignItems: 'center',
        paddingLeft: 16,
        paddingRight: 6,
      }}
    >
      <Icon name={icon} size={20} color={p.text} />
      <View style={{ flex: 1, marginLeft: 12 }}>
        <Txt size={10.5} color={p.muted}>
          {label}
        </Txt>
        <TextInput
          value={value}
          onChangeText={onChangeText}
          secureTextEntry={secure}
          keyboardType={keyboardType}
          autoComplete={autoComplete}
          onSubmitEditing={onSubmitEditing}
          accessibilityLabel={label}
          autoCapitalize="none"
          autoCorrect={false}
          style={{ fontFamily: fonts.medium, fontSize: 14.5, color: p.text, padding: 0 }}
          placeholderTextColor={p.muted}
        />
      </View>
      {right}
    </View>
  );
}
