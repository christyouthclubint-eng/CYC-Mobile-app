import * as Linking from 'expo-linking';
import * as WebBrowser from 'expo-web-browser';
import React, { useState } from 'react';
import { Image, Pressable, TextInput, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { useAccountGate } from '../components/AccountGate';
import { Icon, IconName } from '../components/Icon';
import { Screen } from '../components/Screen';
import { Skeleton } from '../components/states';
import { Display, Overline, Txt } from '../components/Txt';
import { GroupedCard, notify, RoundIconButton, SectionHeader, StatusPill } from '../components/ui';
import { api, errorText } from '../lib/api';
import { useAuth } from '../lib/auth';
import { shortDate } from '../lib/format';
import type { MyPayments, Payment, PaymentPurpose, PaymentStart } from '../lib/types';
import { useApi } from '../lib/useApi';
import { useNav } from '../navigation/types';
import { alpha, brand } from '../theme/palette';
import { useTheme } from '../theme/ThemeContext';
import { naira, purposeLabel } from './PaymentResultScreen';

type CauseId = PaymentPurpose;
const amounts = [1000, 2000, 5000, 10000, 20000, 50000];
const dueMonths = [1, 3, 6, 12];
const monthName = (iso: string) => new Date(`${iso.slice(0, 10)}T12:00:00`).toLocaleDateString('en-GB', { month: 'long', year: 'numeric' });

/** Donate as a bottom tab: same screen, without the back button. */
export function DonateTab() {
  return <DonateScreen inTab />;
}

/** Dues and gifts, paid through Paystack (card, bank transfer or USSD). */
export default function DonateScreen({ inTab = false }: { inTab?: boolean }) {
  const { p } = useTheme();
  const nav = useNav();
  const insets = useSafeAreaInsets();
  const gate = useAccountGate();
  const { isGuest, membership } = useAuth();
  const q = useApi(() => (isGuest ? Promise.resolve<MyPayments | null>(null) : api<MyPayments>('/payments/me')), [isGuest]);
  const [cause, setCause] = useState<CauseId>('dues');
  const [months, setMonths] = useState(1);
  const [amount, setAmount] = useState(5000);
  const [custom, setCustom] = useState('');
  const [busy, setBusy] = useState(false);

  const info = q.data;
  const dues = info?.dues.monthly_naira ?? 2000;
  const minGift = info?.donation_min_naira ?? 100;
  const isDues = cause === 'dues';
  const total = isDues ? months * dues : custom ? Number(custom.replace(/\D/g, '')) || 0 : amount;
  const tooSmall = !isDues && total > 0 && total < minGift;
  const enabled = info?.payments_enabled !== false;

  const causes: { id: CauseId; icon: IconName; title: string; sub: string; color: string }[] = [
    { id: 'dues', icon: 'calendar', title: 'Pay monthly dues', sub: `${naira(dues)} a month · keeps your membership active`, color: brand.red },
    { id: 'orphanage', icon: 'heart', title: 'Give to the orphanage', sub: 'Food, school fees and care for children', color: brand.gold },
    { id: 'club', icon: 'people', title: 'Give to the club', sub: 'Events, outreach and running CYC', color: brand.green },
  ];

  const pay = async () => {
    if (!gate({ title: 'Create an account to give', text: 'Your dues and gifts are saved to your account, with a receipt by email.' })) return;
    if (isDues && !membership?.chapter_id) return notify('Join a chapter first', 'Dues are for chapter members. Find your chapter, then pay your dues here.');
    if (tooSmall) return notify('Amount too small', `The smallest gift is ${naira(minGift)}.`);
    setBusy(true);
    try {
      const returnUrl = Linking.createURL('payment-complete');
      const start = await api<PaymentStart>('/payments', {
        method: 'POST',
        body: isDues ? { purpose: 'dues', months, return_url: returnUrl } : { purpose: cause, amount_naira: total, return_url: returnUrl },
      });
      await WebBrowser.openAuthSessionAsync(start.authorization_url, returnUrl);
      // Paid, cancelled or closed: the result page asks CYC which.
      nav.push('PaymentResult', { reference: start.reference });
      q.reload();
    } catch (e) {
      notify("Couldn't start the payment", errorText(e));
    } finally {
      setBusy(false);
    }
  };

  return (
    <View style={{ flex: 1, backgroundColor: p.bg }}>
      <Screen edgeToEdge padded={false} onRefresh={q.refresh} refreshing={q.refreshing}>
        {/* Hero */}
        <View style={{ backgroundColor: brand.red, paddingTop: insets.top + 8, paddingHorizontal: 16, paddingBottom: 22, overflow: 'hidden' }}>
          <View style={{ position: 'absolute', width: 200, height: 200, borderRadius: 100, backgroundColor: brand.gold, right: -70, top: insets.top + 10 }} />
          <View style={{ position: 'absolute', width: 18, height: 18, borderRadius: 9, backgroundColor: brand.green, right: 130, top: insets.top + 40 }} />
          {inTab ? (
            <View style={{ height: 36 }} />
          ) : (
            <RoundIconButton icon="arrow-back" size={36} background="#FFFFFF" foreground={brand.ink} onPress={() => nav.goBack()} />
          )}
          <Overline color="#FFFFFF" style={{ marginTop: inTab ? 0 : 26 }}>
            GIVE TO CYC
          </Overline>
          <Display size={32} color="#FFFFFF" style={{ marginTop: 4, maxWidth: 260 }}>
            Give to CYC
          </Display>
          <Txt size={13} color="#FFFFFF" style={{ marginTop: 8, opacity: 0.92, maxWidth: 280 }}>
            Pay your monthly dues, support the orphanage or give to the club.
          </Txt>
          {/* Dues status */}
          {!isGuest ? (
            <View style={{ marginTop: 18, backgroundColor: alpha('#000000', 0.2), borderRadius: 16, padding: 14 }}>
              {!info ? (
                <Txt size={12.5} color="#FFFFFF">
                  {q.error ? 'Couldn’t load your dues.' : 'Checking your dues…'}
                </Txt>
              ) : (
                <>
                  <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
                    <Txt size={12.5} weight="bold" color="#FFFFFF">
                      Your dues
                    </Txt>
                    <Txt size={12.5} weight="bold" color="#FFFFFF">
                      {info.dues.up_to_date ? 'Up to date' : 'Due now'}
                    </Txt>
                  </View>
                  <Txt size={11.5} color={alpha('#FFFFFF', 0.85)} style={{ marginTop: 6 }}>
                    {info.dues.paid_through ? `Paid up to ${monthName(info.dues.paid_through)}.` : 'No dues paid yet.'} Next month to pay: {monthName(info.dues.next_month)}.
                  </Txt>
                </>
              )}
            </View>
          ) : (
            <View style={{ marginTop: 18, backgroundColor: alpha('#000000', 0.2), borderRadius: 16, padding: 14, flexDirection: 'row', alignItems: 'center' }}>
              <Icon name="lock-closed-outline" size={16} color="#FFFFFF" />
              <Txt size={12.5} color="#FFFFFF" style={{ marginLeft: 8, flex: 1 }}>
                Create a free account to pay dues and see your giving history.
              </Txt>
            </View>
          )}
        </View>

        <View style={{ padding: 16, paddingBottom: 120 }}>
          {info && !enabled ? (
            <View style={{ backgroundColor: p.amber.soft, borderRadius: 14, padding: 12, marginBottom: 14 }}>
              <Txt size={12.5} color={p.amber.onSoft} style={{ lineHeight: 18 }}>
                Online giving isn’t switched on yet. Please give through your chapter for now.
              </Txt>
            </View>
          ) : null}
          <Display size={18} style={{ marginBottom: 10 }}>
            What would you like to do?
          </Display>
          <View style={{ gap: 10 }}>
            {causes.map((c) => {
              const on = cause === c.id;
              return (
                <Pressable
                  key={c.id}
                  onPress={() => setCause(c.id)}
                  style={{
                    flexDirection: 'row',
                    alignItems: 'center',
                    padding: 14,
                    borderRadius: 18,
                    borderWidth: 2,
                    borderColor: on ? c.color : p.border,
                    backgroundColor: on ? alpha(c.color, 0.08) : p.surface,
                  }}
                >
                  <View style={{ width: 44, height: 44, borderRadius: 22, backgroundColor: c.color, alignItems: 'center', justifyContent: 'center' }}>
                    <Icon name={c.icon} size={20} color="#FFFFFF" />
                  </View>
                  <View style={{ flex: 1, marginLeft: 12 }}>
                    <Txt size={15} weight="bold">
                      {c.title}
                    </Txt>
                    <Txt size={12} color={p.muted}>
                      {c.sub}
                    </Txt>
                  </View>
                  <Icon name={on ? 'checkmark-circle' : 'ellipse-outline'} size={22} color={on ? c.color : p.muted} />
                </Pressable>
              );
            })}
          </View>

          {isDues ? (
            <>
              <Display size={18} style={{ marginTop: 22, marginBottom: 4 }}>
                How many months?
              </Display>
              <Txt size={12} color={p.muted} style={{ marginBottom: 10 }}>
                {info ? `Payment starts from ${monthName(info.dues.next_month)}.` : 'Pick how many months to pay.'}
              </Txt>
              <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 10 }}>
                {dueMonths.map((m) => {
                  const on = months === m;
                  return (
                    <Pressable
                      key={m}
                      onPress={() => setMonths(m)}
                      style={{
                        width: '47%',
                        flexGrow: 1,
                        paddingVertical: 12,
                        borderRadius: 14,
                        alignItems: 'center',
                        backgroundColor: on ? brand.gold : p.surface,
                        borderWidth: 1,
                        borderColor: on ? brand.gold : p.border,
                      }}
                    >
                      <Txt size={14} weight="bold" color={on ? brand.ink : p.text}>
                        {m} month{m > 1 ? 's' : ''}
                      </Txt>
                      <Txt size={12} color={on ? brand.ink : p.muted}>
                        {naira(m * dues)}
                      </Txt>
                    </Pressable>
                  );
                })}
              </View>
            </>
          ) : (
            <>
              <Display size={18} style={{ marginTop: 22, marginBottom: 10 }}>
                Amount
              </Display>
              <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 10 }}>
                {amounts.map((a) => {
                  const on = !custom && amount === a;
                  return (
                    <Pressable
                      key={a}
                      onPress={() => {
                        setAmount(a);
                        setCustom('');
                      }}
                      style={{
                        width: '31%',
                        flexGrow: 1,
                        height: 48,
                        borderRadius: 14,
                        alignItems: 'center',
                        justifyContent: 'center',
                        backgroundColor: on ? brand.gold : p.surface,
                        borderWidth: 1,
                        borderColor: on ? brand.gold : p.border,
                      }}
                    >
                      <Txt size={15} weight="bold" color={on ? brand.ink : p.text}>
                        {naira(a)}
                      </Txt>
                    </Pressable>
                  );
                })}
              </View>
              <View
                style={{
                  flexDirection: 'row',
                  alignItems: 'center',
                  marginTop: 10,
                  height: 50,
                  borderRadius: 14,
                  borderWidth: 1,
                  borderColor: custom ? brand.red : p.border,
                  backgroundColor: p.surface,
                  paddingHorizontal: 14,
                }}
              >
                <Txt size={16} weight="bold" color={p.muted}>
                  ₦
                </Txt>
                <TextInput
                  value={custom}
                  onChangeText={setCustom}
                  keyboardType="number-pad"
                  placeholder="Other amount"
                  placeholderTextColor={p.muted}
                  style={{ flex: 1, marginLeft: 8, fontSize: 15, color: p.text, height: 48 }}
                />
              </View>
              {tooSmall ? (
                <Txt size={11.5} color={p.red.strong} style={{ marginTop: 6 }}>
                  The smallest gift is {naira(minGift)}.
                </Txt>
              ) : null}
            </>
          )}

          <View style={{ flexDirection: 'row', alignItems: 'center', marginTop: 20 }}>
            <Image source={require('../../assets/cyc-crest.png')} style={{ width: 30, height: 30 }} />
            <Txt size={11.5} color={p.muted} style={{ flex: 1, marginLeft: 10 }}>
              Secure payment with Paystack: card, bank transfer or USSD. You’ll get a receipt by email.
            </Txt>
          </View>

          {info?.payments.length ? (
            <>
              <SectionHeader title="Your payments" />
              <GroupedCard>
                {info.payments.slice(0, 10).map((pay) => (
                  <PaymentRow key={pay.id} pay={pay} onPress={() => pay.status === 'pending' && nav.push('PaymentResult', { reference: pay.reference })} />
                ))}
              </GroupedCard>
            </>
          ) : !info && !isGuest && !q.error ? (
            <Skeleton style={{ height: 60, borderRadius: 14, marginTop: 20 }} />
          ) : null}
        </View>
      </Screen>

      {/* Give button */}
      <View
        style={{
          position: 'absolute',
          left: 0,
          right: 0,
          bottom: 0,
          paddingHorizontal: 16,
          paddingTop: 12,
          paddingBottom: Math.max(insets.bottom, 14),
          backgroundColor: p.bg,
          borderTopWidth: 1,
          borderTopColor: p.border,
        }}
      >
        <Pressable
          disabled={total <= 0 || busy || !enabled}
          onPress={pay}
          style={{
            height: 54,
            borderRadius: 999,
            backgroundColor: total > 0 && enabled ? brand.red : p.border,
            flexDirection: 'row',
            alignItems: 'center',
            justifyContent: 'center',
            opacity: busy ? 0.7 : 1,
          }}
        >
          <Icon name="heart" size={18} color="#FFFFFF" />
          <Txt size={15.5} weight="bold" color="#FFFFFF" style={{ marginLeft: 8 }}>
            {busy ? 'Opening Paystack…' : isDues ? `Pay ${naira(total)} dues` : `Give ${naira(total)}`}
          </Txt>
        </Pressable>
      </View>
    </View>
  );
}

function PaymentRow({ pay, onPress }: { pay: Payment; onPress: () => void }) {
  const { p } = useTheme();
  return (
    <Pressable onPress={onPress} style={{ flexDirection: 'row', alignItems: 'center', padding: 12 }}>
      <View style={{ flex: 1 }}>
        <Txt size={13.5} weight="bold">
          {naira(pay.amount_naira)} · {purposeLabel(pay)}
        </Txt>
        <Txt size={11} color={p.muted}>
          {shortDate(pay.paid_at ?? pay.created_at)}
        </Txt>
      </View>
      {pay.status === 'success' ? (
        <StatusPill label="Paid" icon="checkmark" kind="success" />
      ) : pay.status === 'pending' ? (
        <StatusPill label="Pending" icon="time-outline" kind="warning" />
      ) : (
        <StatusPill label={pay.status === 'abandoned' ? 'Not finished' : 'Failed'} />
      )}
    </Pressable>
  );
}
