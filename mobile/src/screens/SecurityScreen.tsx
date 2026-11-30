import * as Clipboard from 'expo-clipboard';
import { useFocusEffect } from '@react-navigation/native';
import React, { useCallback, useState } from 'react';
import { Linking, Platform, Pressable, View } from 'react-native';

import { ErrorBox } from '../components/AuthPage';
import { GroupTitle, InfoBanner, OptionRow, TextField, Toggle } from '../components/forms';
import { Icon } from '../components/Icon';
import { Dialog } from '../components/overlays';
import { PageHeader } from '../components/PageHeader';
import { Screen } from '../components/Screen';
import { Txt } from '../components/Txt';
import { Card, GroupedCard, notify, OutlineButton, PrimaryButton, StatusPill } from '../components/ui';
import { api, errorText } from '../lib/api';
import { useAuth } from '../lib/auth';
import { useNav } from '../navigation/types';
import { useTheme } from '../theme/ThemeContext';

type MfaStatus = { enabled: boolean; required: boolean; recovery_codes_left: number };
type Setup = { secret: string; otpauth_uri: string };
type Ask = 'disable' | 'codes' | 'everywhere';

const mono = Platform.select({ ios: 'Menlo', default: 'monospace' });

/** Sign-in & security: password, Google, two-step sign-in, devices. */
export default function SecurityScreen() {
  const { p } = useTheme();
  const nav = useNav();
  const { user, reload, signOut } = useAuth();
  const [status, setStatus] = useState<MfaStatus | null>(null);
  const [setup, setSetup] = useState<Setup | null>(null);
  const [codes, setCodes] = useState<string[] | null>(null);
  const [code, setCode] = useState('');
  const [asking, setAsking] = useState<Ask | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const load = useCallback(() => {
    api<MfaStatus>('/auth/mfa')
      .then(setStatus)
      .catch(() => undefined);
  }, []);
  useFocusEffect(load);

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

  const start = () =>
    run(async () => {
      setSetup(await api<Setup>('/auth/mfa/setup', { method: 'POST', body: {} }));
    });

  const enable = () =>
    run(async () => {
      const res = await api<{ recovery_codes: string[] }>('/auth/mfa/enable', { method: 'POST', body: { code: code.trim() } });
      setCodes(res.recovery_codes);
      setSetup(null);
      setCode('');
      load();
      await reload();
    });

  const confirmAsk = () =>
    run(async () => {
      if (asking === 'disable') {
        await api('/auth/mfa/disable', { method: 'POST', body: { code: code.trim() } });
        notify('Two-step sign-in is off');
        load();
        await reload();
      } else if (asking === 'codes') {
        const res = await api<{ recovery_codes: string[] }>('/auth/mfa/recovery-codes', { method: 'POST', body: { code: code.trim() } });
        setCodes(res.recovery_codes);
        load();
      } else if (asking === 'everywhere') {
        await api('/auth/logout-everywhere', { method: 'POST' });
        await signOut();
        return;
      }
      setAsking(null);
      setCode('');
    });

  const copy = (text: string, what: string) => Clipboard.setStringAsync(text).then(() => notify(`${what} copied`));
  const chevron = <Icon name="chevron-forward" size={17} color={p.muted} />;
  const noPassword = user?.has_password === false;

  return (
    <Screen>
      <PageHeader title="Sign-in & security" />

      <GroupTitle>How you sign in</GroupTitle>
      <GroupedCard>
        <OptionRow icon="mail-outline" title="Email" subtitle={user?.email} />
        <OptionRow
          icon="lock-closed-outline"
          title={noPassword ? 'Add a password' : 'Password'}
          subtitle={noPassword ? 'Also sign in with email and password' : 'Change your password'}
          onPress={() => nav.push('ChangePassword', noPassword ? { mode: 'set' } : undefined)}
          right={chevron}
        />
        <OptionRow
          icon="logo-google"
          title="Google"
          subtitle={user?.google_linked ? 'Connected. You can sign in with Google.' : 'Not connected. Sign in with Google using this email to connect it.'}
          right={user?.google_linked ? <StatusPill label="On" kind="success" /> : undefined}
        />
      </GroupedCard>

      <GroupTitle>Two-step sign-in</GroupTitle>
      <GroupedCard>
        <OptionRow
          icon="shield-checkmark-outline"
          title="Authenticator app code"
          subtitle={status?.enabled ? `On · ${status.recovery_codes_left} recovery codes left` : 'Ask for a code from your phone when you sign in'}
          right={
            <Toggle
              value={Boolean(status?.enabled) || setup !== null}
              disabled={busy || (status?.required && status.enabled)}
              onChange={(on) => (on ? void start() : status?.enabled ? setAsking('disable') : setSetup(null))}
            />
          }
        />
        {status?.enabled ? <OptionRow icon="list-outline" title="New recovery codes" onPress={() => setAsking('codes')} right={chevron} /> : null}
      </GroupedCard>
      {status?.required ? (
        <Txt size={11.5} color={p.muted} style={{ marginTop: 8 }}>
          Admins must keep two-step sign-in on.
        </Txt>
      ) : null}

      {setup ? (
        <Card style={{ marginTop: 14, gap: 10 }}>
          <Txt size={13.5} weight="bold">
            1. Add CYC to your authenticator app
          </Txt>
          <OutlineButton
            label="Open authenticator app"
            icon="open-outline"
            height={44}
            onPress={() => Linking.openURL(setup.otpauth_uri).catch(() => setError('No authenticator app found. Add the key by hand.'))}
          />
          <View style={{ flexDirection: 'row', alignItems: 'center' }}>
            <Txt size={14} weight="bold" selectable style={{ flex: 1, fontFamily: mono }}>
              {setup.secret.match(/.{1,4}/g)?.join(' ')}
            </Txt>
            <Pressable onPress={() => copy(setup.secret, 'Key')} hitSlop={8}>
              <Txt size={13} weight="bold" color={p.link}>
                Copy
              </Txt>
            </Pressable>
          </View>
          <Txt size={13.5} weight="bold">
            2. Enter the 6-digit code it shows
          </Txt>
          <TextField label="6-digit code" icon="keypad-outline" value={code} onChangeText={(v) => setCode(v.replace(/\D/g, ''))} keyboardType="number-pad" maxLength={6} />
          <PrimaryButton label="Turn on" onPress={enable} loading={busy} disabled={!/^\d{6}$/.test(code)} />
        </Card>
      ) : null}

      {codes ? (
        <Card style={{ marginTop: 14 }}>
          <InfoBanner icon="warning-outline" body="Save these recovery codes somewhere safe. Each one signs you in once if you lose your phone. They won't be shown again." />
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
            {codes.map((c) => (
              <Txt key={c} size={14} weight="bold" selectable style={{ width: '46%', fontFamily: mono }}>
                {c}
              </Txt>
            ))}
          </View>
          <View style={{ flexDirection: 'row', gap: 8, marginTop: 14 }}>
            <OutlineButton label="Copy" icon="copy-outline" height={44} style={{ flex: 1 }} onPress={() => copy(codes.join('\n'), 'Codes')} />
            <PrimaryButton label="Done" height={44} style={{ flex: 1 }} onPress={() => setCodes(null)} />
          </View>
        </Card>
      ) : null}

      <GroupTitle>Devices</GroupTitle>
      <GroupedCard>
        <OptionRow icon="log-out-outline" title="Sign out everywhere" subtitle="Every phone and browser, including this one" onPress={() => setAsking('everywhere')} right={chevron} />
      </GroupedCard>
      {!asking ? <ErrorBox text={error} /> : null}

      <Dialog
        visible={asking !== null}
        icon={asking === 'everywhere' ? 'log-out-outline' : 'shield-outline'}
        tone={asking === 'disable' ? 'red' : 'amber'}
        title={asking === 'disable' ? 'Turn off two-step sign-in?' : asking === 'codes' ? 'Get new recovery codes?' : 'Sign out everywhere?'}
        body={asking === 'everywhere' ? "You'll need to sign in again on every device." : asking === 'codes' ? 'Your old codes will stop working.' : 'Enter a code from your authenticator app to confirm.'}
        confirmLabel={asking === 'disable' ? 'Turn off' : asking === 'codes' ? 'Get codes' : 'Sign out'}
        danger={asking === 'disable'}
        busy={busy}
        onConfirm={confirmAsk}
        onCancel={() => {
          setAsking(null);
          setCode('');
          setError('');
        }}
      >
        {asking === 'everywhere' ? null : (
          <TextField label="Code from your authenticator app" icon="keypad-outline" value={code} onChangeText={setCode} keyboardType="number-pad" maxLength={11} />
        )}
        {asking ? <ErrorBox text={error} /> : null}
      </Dialog>
    </Screen>
  );
}
