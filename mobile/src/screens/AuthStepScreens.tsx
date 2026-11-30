import * as Clipboard from 'expo-clipboard';
import React, { useEffect, useState } from 'react';
import { Linking, Platform, Pressable, View } from 'react-native';

import { AuthPage, ErrorBox } from '../components/AuthPage';
import { InfoBanner, TextField } from '../components/forms';
import { StateIcon } from '../components/states';
import { Txt } from '../components/Txt';
import { Card, OutlineButton, PrimaryButton } from '../components/ui';
import { api, errorText } from '../lib/api';
import { useAuth } from '../lib/auth';
import { goToStep } from '../lib/authFlow';
import { ScreenProps, useNav } from '../navigation/types';
import { useTheme } from '../theme/ThemeContext';

const EMAIL = /^\S+@\S+\.\S+$/;
const mono = Platform.select({ ios: 'Menlo', default: 'monospace' });

function useRun() {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const run = async (fn: () => Promise<void>) => {
    setBusy(true);
    setError('');
    try {
      await fn();
    } catch (err) {
      setError(errorText(err));
    } finally {
      setBusy(false);
    }
  };
  return { busy, error, setError, run };
}

function SmallLink({ label, onPress }: { label: string; onPress: () => void }) {
  const { p } = useTheme();
  return (
    <Pressable onPress={onPress} hitSlop={8} style={{ alignSelf: 'center', padding: 10 }}>
      <Txt size={13} weight="semibold" color={p.link}>
        {label}
      </Txt>
    </Pressable>
  );
}

// ------------------------------------------------------------------ forgot password

type Step = 'email' | 'code' | 'password' | 'done';

/** Reset password → enter the emailed code → new password → done. */
export function ForgotPasswordScreen() {
  const { p } = useTheme();
  const nav = useNav();
  const { signIn } = useAuth();
  const [step, setStep] = useState<Step>('email');
  const [email, setEmail] = useState('');
  const [code, setCode] = useState('');
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [touched, setTouched] = useState(false);
  const { busy, error, run } = useRun();

  const sendCode = () =>
    run(async () => {
      if (!EMAIL.test(email.trim())) throw new Error('Enter the email address you signed up with.');
      await api('/auth/password-reset/request', { method: 'POST', body: { email: email.trim() }, auth: false });
      setStep('code');
    });

  const save = () =>
    run(async () => {
      setTouched(true);
      if (password.length < 12) throw new Error('Use at least 12 characters.');
      if (password !== confirm) throw new Error("The two passwords don't match.");
      await api('/auth/password-reset/confirm', {
        method: 'POST',
        body: { email: email.trim(), code: code.trim(), new_password: password },
        auth: false,
      });
      setStep('done');
    });

  const back = () => (step === 'email' ? nav.goBack() : setStep(step === 'password' ? 'code' : 'email'));
  const titles: Record<Step, [string, string]> = {
    email: ['Reset your password', "Enter your email and we'll send you a 6-digit code to choose a new password."],
    code: ['Check your email', `If ${email.trim()} has a CYC account, we've sent a 6-digit code. It works for 15 minutes.`],
    password: ['Create a new password', 'Type it twice so typos are caught.'],
    done: ['Password updated', "You're all set. For your security we've signed you out on your other devices."],
  };

  return (
    <AuthPage
      title={titles[step][0]}
      subtitle={titles[step][1]}
      onBack={back}
      back={step !== 'done'}
      footer={
        <>
          {step === 'email' ? <PrimaryButton label="Send reset code" onPress={sendCode} loading={busy} disabled={!email.trim()} /> : null}
          {step === 'code' ? (
            <>
              <PrimaryButton label="Continue" disabled={!/^\d{6}$/.test(code.trim())} onPress={() => setStep('password')} />
              <SmallLink label="Didn't get it? Send again" onPress={sendCode} />
            </>
          ) : null}
          {step === 'password' ? <PrimaryButton label="Update password" onPress={save} loading={busy} disabled={!password || !confirm} /> : null}
          {step === 'done' ? (
            <PrimaryButton
              label="Continue to Home"
              loading={busy}
              onPress={() =>
                run(async () => {
                  goToStep(await signIn(email, password), true);
                })
              }
            />
          ) : null}
        </>
      }
    >
      {step === 'email' ? (
        <TextField label="Email address" icon="mail-outline" value={email} onChangeText={setEmail} autoCapitalize="none" keyboardType="email-address" autoComplete="email" onSubmitEditing={sendCode} />
      ) : null}
      {step === 'code' ? (
        <>
          <View style={{ alignItems: 'center', marginBottom: 18 }}>
            <StateIcon icon="mail-open-outline" tone="green" size={84} />
          </View>
          <TextField
            label="6-digit code"
            icon="keypad-outline"
            value={code}
            onChangeText={(v) => setCode(v.replace(/\D/g, ''))}
            keyboardType="number-pad"
            maxLength={6}
            autoComplete="one-time-code"
            textContentType="oneTimeCode"
          />
          <Txt size={12} color={p.muted} style={{ textAlign: 'center' }}>
            Can&apos;t see it? Check your spam folder.
          </Txt>
        </>
      ) : null}
      {step === 'password' ? (
        <>
          <TextField
            label="New password"
            icon="lock-closed-outline"
            password
            value={password}
            onChangeText={setPassword}
            autoComplete="new-password"
            hint="At least 12 characters"
            errorText={touched && password.length < 12 ? 'Use at least 12 characters.' : undefined}
          />
          <TextField
            label="Confirm new password"
            icon="lock-closed-outline"
            password
            value={confirm}
            onChangeText={setConfirm}
            onSubmitEditing={save}
            errorText={touched && confirm && confirm !== password ? "The two passwords don't match." : undefined}
          />
        </>
      ) : null}
      {step === 'done' ? (
        <View style={{ alignItems: 'center', marginTop: 20 }}>
          <StateIcon icon="checkmark-circle-outline" tone="green" />
        </View>
      ) : null}
      <ErrorBox text={error} />
    </AuthPage>
  );
}

// ------------------------------------------------------------------ confirm email

/** Enter the 6-digit code emailed after creating an account. */
export function VerifyEmailScreen({ route }: ScreenProps<'VerifyEmail'>) {
  const { p } = useTheme();
  const email = route.params.email;
  const { verifyEmail, resendCode } = useAuth();
  const [code, setCode] = useState('');
  const [sent, setSent] = useState(false);
  const { busy, error, run } = useRun();
  const ready = /^\d{6}$/.test(code.trim());

  const submit = () =>
    run(async () => {
      if (!ready) return;
      goToStep(await verifyEmail(email, code.trim()), true);
    });

  return (
    <AuthPage
      title="Confirm your email"
      subtitle={`We've sent a 6-digit code to ${email}. It works for 15 minutes.`}
      step={{ at: 2, of: 5 }}
      footer={
        <>
          <PrimaryButton label="Confirm email" onPress={submit} disabled={!ready} loading={busy} />
          <SmallLink
            label={sent ? 'New code sent' : "Didn't get it? Send again"}
            onPress={() =>
              run(async () => {
                await resendCode(email);
                setSent(true);
              })
            }
          />
        </>
      }
    >
      <View style={{ alignItems: 'center', marginBottom: 18 }}>
        <StateIcon icon="mail-unread-outline" tone="green" size={84} />
      </View>
      <TextField
        label="6-digit code"
        icon="keypad-outline"
        value={code}
        onChangeText={(v) => setCode(v.replace(/\D/g, ''))}
        keyboardType="number-pad"
        maxLength={6}
        autoComplete="one-time-code"
        textContentType="oneTimeCode"
        onSubmitEditing={submit}
      />
      <Txt size={12} color={p.muted} style={{ textAlign: 'center' }}>
        Can&apos;t see it? Check your spam or promotions folder.
      </Txt>
      <ErrorBox text={error} />
    </AuthPage>
  );
}

// ------------------------------------------------------------------ two-step sign-in

type Setup = { secret: string; otpauth_uri: string };
type Enabled = { access_token: string; refresh_token: string; recovery_codes: string[] };

/** The authenticator-app code, or (admins on first sign-in) setting it up. */
export function TwoStepScreen({ route }: ScreenProps<'TwoStep'>) {
  const { p } = useTheme();
  const { token, setup: settingUp } = route.params;
  const { verifyMfa, acceptTokens } = useAuth();
  const [code, setCode] = useState('');
  const [recovery, setRecovery] = useState(false);
  const [secret, setSecret] = useState<Setup | null>(null);
  const [done, setDone] = useState<Enabled | null>(null);
  const [copied, setCopied] = useState(false);
  const { busy, error, setError, run } = useRun();

  useEffect(() => {
    if (!settingUp) return;
    api<Setup>('/auth/mfa/setup', { method: 'POST', body: { mfa_token: token }, auth: false })
      .then(setSecret)
      .catch((err) => setError(errorText(err)));
  }, [settingUp, token, setError]);

  const valid = recovery ? code.trim().length >= 10 : /^\d{6}$/.test(code.trim());

  const submit = () =>
    run(async () => {
      if (!valid) return;
      if (settingUp) {
        setDone(await api<Enabled>('/auth/mfa/enable', { method: 'POST', body: { mfa_token: token, code: code.trim() }, auth: false }));
      } else {
        goToStep(await verifyMfa(token, code), true);
      }
    });

  if (done) {
    return (
      <AuthPage
        title="Save your recovery codes"
        back={false}
        footer={
          <>
            <OutlineButton
              label={copied ? 'Copied' : 'Copy codes'}
              icon="copy-outline"
              onPress={() => Clipboard.setStringAsync(done.recovery_codes.join('\n')).then(() => setCopied(true))}
            />
            <PrimaryButton label="I've saved them – continue" style={{ marginTop: 10 }} onPress={() => acceptTokens(done)} />
          </>
        }
      >
        <InfoBanner icon="warning-outline" body="If you lose your phone, each code signs you in once. Keep them somewhere safe – they won't be shown again." />
        <Card style={{ marginTop: 14, flexDirection: 'row', flexWrap: 'wrap', gap: 10 }}>
          {done.recovery_codes.map((c) => (
            <Txt key={c} size={15} weight="semibold" style={{ width: '46%', fontFamily: mono }}>
              {c}
            </Txt>
          ))}
        </Card>
      </AuthPage>
    );
  }

  return (
    <AuthPage
      title={settingUp ? 'Set up two-step sign-in' : 'Two-step sign-in'}
      subtitle={
        settingUp
          ? 'Admins protect their accounts with a code from an authenticator app (Google Authenticator, Microsoft Authenticator or similar).'
          : recovery
            ? 'Enter one of the recovery codes you saved when you turned on two-step sign-in.'
            : 'Enter the 6-digit code from your authenticator app.'
      }
      footer={
        <>
          <PrimaryButton label={settingUp ? 'Turn on and sign in' : 'Sign in'} onPress={submit} disabled={!valid} loading={busy} />
          {!settingUp ? (
            <SmallLink
              label={recovery ? 'Use my authenticator app' : 'Lost your phone? Use a recovery code'}
              onPress={() => {
                setRecovery((r) => !r);
                setCode('');
                setError('');
              }}
            />
          ) : null}
        </>
      }
    >
      {settingUp && secret ? (
        <Card style={{ gap: 10, marginBottom: 16 }}>
          <Txt size={13.5} weight="bold">
            1. Add CYC to your authenticator app
          </Txt>
          <OutlineButton
            label="Open authenticator app"
            icon="open-outline"
            height={44}
            onPress={() => Linking.openURL(secret.otpauth_uri).catch(() => setError('No authenticator app found. Add the key below by hand.'))}
          />
          <Txt size={12} color={p.muted}>
            Or add this key by hand (time-based):
          </Txt>
          <Pressable onPress={() => Clipboard.setStringAsync(secret.secret).then(() => setCopied(true))}>
            <Txt size={14} weight="semibold" selectable style={{ fontFamily: mono }}>
              {secret.secret.match(/.{1,4}/g)?.join(' ')}
            </Txt>
            <Txt size={11.5} color={p.link}>
              {copied ? 'Key copied' : 'Tap to copy'}
            </Txt>
          </Pressable>
          <Txt size={13.5} weight="bold" style={{ marginTop: 6 }}>
            2. Enter the 6-digit code it shows
          </Txt>
        </Card>
      ) : null}
      <TextField
        label={recovery ? 'Recovery code' : '6-digit code'}
        icon={recovery ? 'key-outline' : 'keypad-outline'}
        value={code}
        onChangeText={(v) => setCode(recovery ? v : v.replace(/\D/g, ''))}
        keyboardType={recovery ? 'default' : 'number-pad'}
        autoCapitalize="none"
        maxLength={recovery ? 11 : 6}
        autoComplete="one-time-code"
        textContentType="oneTimeCode"
        onSubmitEditing={submit}
      />
      <ErrorBox text={error} />
    </AuthPage>
  );
}
