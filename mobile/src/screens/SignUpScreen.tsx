import * as WebBrowser from 'expo-web-browser';
import React, { useState } from 'react';
import { Text } from 'react-native';

import { AuthPage, ErrorBox } from '../components/AuthPage';
import { TextField } from '../components/forms';
import { GoogleButton, OrDivider } from '../components/GoogleButton';
import { Txt } from '../components/Txt';
import { PrimaryButton } from '../components/ui';
import { errorText } from '../lib/api';
import { useAuth } from '../lib/auth';
import { goToStep } from '../lib/authFlow';
import { ABOUT } from '../lib/content';
import { useNav } from '../navigation/types';
import { useTheme } from '../theme/ThemeContext';

const EMAIL = /^\S+@\S+\.\S+$/;

/** Create account: step 1 of the sign-up flow (then the email code and onboarding). */
export default function SignUpScreen() {
  const { p } = useTheme();
  const nav = useNav();
  const { signUp, signInWithGoogle } = useAuth();
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [touched, setTouched] = useState(false);

  const nameError = touched && !name.trim() ? 'Tell us your name.' : undefined;
  const emailError = touched && !EMAIL.test(email.trim()) ? 'Enter a valid email address.' : undefined;
  const passwordError = touched && password.length < 12 ? 'Use at least 12 characters.' : undefined;

  const submit = async () => {
    setTouched(true);
    if (!name.trim() || !EMAIL.test(email.trim()) || password.length < 12) return;
    setBusy(true);
    setError('');
    try {
      const step = await signUp(name, email, password);
      if (step.kind !== 'done') setBusy(false);
      goToStep(step);
    } catch (err) {
      setError(errorText(err));
      setBusy(false);
    }
  };

  const link = (label: string, url: string | null) => (
    <Text style={{ color: p.link, textDecorationLine: 'underline' }} onPress={url ? () => WebBrowser.openBrowserAsync(url) : undefined}>
      {label}
    </Text>
  );

  return (
    <AuthPage
      title="Create your account"
      subtitle="It's free and takes a minute."
      step={{ at: 1, of: 5 }}
      footer={
        <>
          <PrimaryButton label="Create account" onPress={submit} loading={busy} />
          <Txt size={11.5} color={p.muted} style={{ textAlign: 'center', marginTop: 10, lineHeight: 16 }}>
            By continuing you agree to CYC&apos;s {link('Terms of use', ABOUT.termsUrl)} and {link('Privacy policy', ABOUT.privacyPolicyUrl)}.
          </Txt>
        </>
      }
    >
      <GoogleButton
        label="Sign up with Google"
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
      <TextField label="Full name" icon="person-outline" value={name} onChangeText={setName} autoCapitalize="words" autoComplete="name" errorText={nameError} />
      <TextField
        label="Email address"
        icon="mail-outline"
        value={email}
        onChangeText={setEmail}
        keyboardType="email-address"
        autoCapitalize="none"
        autoComplete="email"
        errorText={emailError}
      />
      <TextField
        label="Password"
        icon="lock-closed-outline"
        value={password}
        onChangeText={setPassword}
        password
        autoComplete="new-password"
        hint="At least 12 characters. A short sentence is easy to remember."
        errorText={passwordError}
        onSubmitEditing={submit}
      />
      <ErrorBox text={error} />
      <Txt size={13} weight="semibold" color={p.link} style={{ alignSelf: 'center', marginTop: 8 }} onPress={() => nav.replace('SignIn')}>
        Already have an account? Sign in
      </Txt>
    </AuthPage>
  );
}
