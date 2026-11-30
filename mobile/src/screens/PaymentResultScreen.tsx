import React, { useEffect, useState } from 'react';
import { View } from 'react-native';

import { Screen } from '../components/Screen';
import { StateIcon } from '../components/states';
import { Display, Txt } from '../components/Txt';
import { OutlineButton, PrimaryButton } from '../components/ui';
import { api, errorText } from '../lib/api';
import { longDate } from '../lib/format';
import type { Payment } from '../lib/types';
import { ScreenProps, useNav } from '../navigation/types';
import { useTheme } from '../theme/ThemeContext';

export const naira = (n: number) => `₦${n.toLocaleString('en-NG', { maximumFractionDigits: 2 })}`;

export const purposeLabel = (pay: Pick<Payment, 'purpose' | 'dues_months'>) =>
  pay.purpose === 'dues'
    ? `Monthly dues${pay.dues_months ? ` · ${pay.dues_months} ${pay.dues_months === 1 ? 'month' : 'months'}` : ''}`
    : pay.purpose === 'orphanage'
      ? 'Orphanage outreach'
      : 'Support the club';

/** Checks a Paystack payment with CYC and shows how it went. */
export default function PaymentResultScreen({ route }: ScreenProps<'PaymentResult'>) {
  const { p } = useTheme();
  const nav = useNav();
  const { reference } = route.params;
  const [payment, setPayment] = useState<Payment | null>(null);
  const [error, setError] = useState('');
  const [checking, setChecking] = useState(true);

  const check = async () => {
    setChecking(true);
    setError('');
    try {
      setPayment(await api<Payment>(`/payments/${encodeURIComponent(reference)}/verify`, { method: 'POST' }));
    } catch (e) {
      setError(errorText(e));
    } finally {
      setChecking(false);
    }
  };

  useEffect(() => {
    void Promise.resolve().then(check);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [reference]);

  const ok = payment?.status === 'success';
  const pending = payment?.status === 'pending';
  const icon = checking ? 'hourglass-outline' : ok ? 'checkmark-circle' : pending ? 'time-outline' : 'close-circle';
  const tone = checking || pending ? 'amber' : ok ? 'green' : 'red';
  const title = checking
    ? 'Checking your payment…'
    : error
      ? 'We couldn’t check this payment'
      : ok
        ? 'Thank you!'
        : pending
          ? 'Payment not finished yet'
          : 'Payment didn’t go through';
  const body = checking
    ? 'This takes a few seconds.'
    : error
      ? error
      : ok
        ? `${naira(payment!.amount_naira)} for ${purposeLabel(payment!).toLowerCase()} was received${payment!.paid_at ? ` on ${longDate(payment!.paid_at)}` : ''}. A receipt is on its way to your email.`
        : pending
          ? 'If you finished paying, give it a moment and check again. Nothing has been charged twice.'
          : 'No money was taken. You can try again from the Donate page.';

  return (
    <Screen>
      <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', paddingTop: 80 }}>
        <StateIcon icon={icon} tone={tone} />
        <Display size={23} style={{ marginTop: 18, textAlign: 'center' }} accessibilityRole="header">
          {title}
        </Display>
        <Txt size={13.5} color={p.muted} style={{ marginTop: 8, textAlign: 'center', lineHeight: 20, maxWidth: 320 }}>
          {body}
        </Txt>
        {payment ? (
          <Txt size={11} color={p.muted} style={{ marginTop: 14 }} selectable>
            Reference {payment.reference}
          </Txt>
        ) : null}
      </View>
      <View style={{ gap: 10, marginTop: 40 }}>
        {!checking && (pending || error) ? <PrimaryButton label="Check again" icon="refresh" onPress={check} /> : null}
        <OutlineButton
          label={ok ? 'Done' : 'Back to Donate'}
          onPress={() => (nav.canGoBack() ? nav.goBack() : nav.reset({ index: 0, routes: [{ name: 'Tabs' }] }))}
        />
      </View>
    </Screen>
  );
}
