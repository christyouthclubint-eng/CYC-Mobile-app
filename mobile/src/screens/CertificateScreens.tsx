import * as Clipboard from 'expo-clipboard';
import * as Print from 'expo-print';
import * as Sharing from 'expo-sharing';
import React, { useEffect, useRef, useState } from 'react';
import { Platform, Pressable, Share, View } from 'react-native';
import QRCode from 'react-native-qrcode-svg';

import { ErrorBox } from '../components/AuthPage';
import { TextField } from '../components/forms';
import { Icon } from '../components/Icon';
import { PageHeader } from '../components/PageHeader';
import { Screen } from '../components/Screen';
import { EmptyState, Skeleton } from '../components/states';
import { Display, Overline, Txt } from '../components/Txt';
import { Card, DecorCircle, GroupedCard, notify, PrimaryButton } from '../components/ui';
import { api, ApiError, errorText } from '../lib/api';
import { certificateHtml, SIGNATORY, verifyLink } from '../lib/certificate';
import { longDate } from '../lib/format';
import type { Certificate, CertificateCheck } from '../lib/types';
import { useApi } from '../lib/useApi';
import { ScreenProps, useNav } from '../navigation/types';
import { brand } from '../theme/palette';
import { useTheme } from '../theme/ThemeContext';

type QrHandle = { toDataURL?: (cb: (d: string) => void) => void };

/** The certificate itself, with Download / Share / Verify. */
export function CertificateScreen({ route }: ScreenProps<'Certificate'>) {
  const { p } = useTheme();
  const nav = useNav();
  const courseId = route.params.certId;
  const q = useApi(() => api<Certificate[]>('/certificates/mine'), [courseId]);
  const cert = q.data?.find((c) => c.course_id === courseId);
  const qrRef = useRef<QrHandle | null>(null);
  const [busy, setBusy] = useState(false);

  const download = async () => {
    if (!cert) return;
    setBusy(true);
    try {
      const qr = await new Promise<string | undefined>((resolve) => {
        if (!qrRef.current?.toDataURL) return resolve(undefined);
        qrRef.current.toDataURL((d) => resolve(`data:image/png;base64,${d}`));
        setTimeout(() => resolve(undefined), 1500);
      });
      const html = certificateHtml(cert, qr);
      if (Platform.OS === 'web') {
        await Print.printAsync({ html });
        return;
      }
      const { uri } = await Print.printToFileAsync({ html, width: 842, height: 595 });
      if (await Sharing.isAvailableAsync()) {
        await Sharing.shareAsync(uri, { mimeType: 'application/pdf', UTI: 'com.adobe.pdf', dialogTitle: 'Save your certificate' });
      } else notify('PDF saved');
    } catch (err) {
      notify("Couldn't make the PDF", errorText(err));
    } finally {
      setBusy(false);
    }
  };

  const share = async () => {
    if (!cert?.certificate_number) return;
    const message = `I completed “${cert.course_title}” with Christ Youth Club. Certificate ${cert.certificate_number}: ${verifyLink(cert.certificate_number)}`;
    if (Platform.OS === 'web') {
      await Clipboard.setStringAsync(message);
      notify('Link copied');
    } else await Share.share({ message });
  };

  return (
    <Screen onRefresh={q.refresh} refreshing={q.refreshing}>
      <PageHeader title="Certificate" />
      {!q.data ? (
        q.error ? (
          <EmptyState icon="ribbon-outline" tone="red" title="Couldn’t load the certificate" body={q.error} primary={{ label: 'Try again', icon: 'refresh', onPress: q.reload }} />
        ) : (
          <Skeleton style={{ height: 330, borderRadius: 16 }} />
        )
      ) : !cert ? (
        <EmptyState
          icon="ribbon-outline"
          tone="amber"
          title="No certificate yet"
          body="Finish every lesson and pass the quizzes to earn this certificate."
          primary={{ label: 'Go to the course', onPress: () => nav.replace('CourseDetail', { courseId }) }}
        />
      ) : (
        <>
          <CertificateCard cert={cert} qrRef={qrRef} />
          <View style={{ flexDirection: 'row', gap: 10, marginTop: 14 }}>
            <ActionBox icon="download-outline" label={busy ? 'Making PDF…' : 'Download PDF'} onPress={busy ? () => undefined : download} />
            <ActionBox icon="share-social-outline" label="Share" onPress={share} />
            <ActionBox icon="shield-checkmark-outline" label="Verify" onPress={() => nav.push('VerifyCertificate', { number: cert.certificate_number ?? undefined })} />
          </View>
          <Txt size={11.5} color={p.muted} style={{ marginTop: 14, lineHeight: 17 }}>
            Anyone can check this certificate is real by scanning the code or entering its number in the CYC app.
          </Txt>
        </>
      )}
    </Screen>
  );
}

/** Printed-looking certificate card (always light, like paper). */
function CertificateCard({ cert, qrRef }: { cert: Certificate; qrRef?: React.MutableRefObject<QrHandle | null> }) {
  const ink = '#1B1815';
  const muted = '#6F6860';
  return (
    <View style={{ backgroundColor: '#FFFDF8', borderRadius: 16, borderWidth: 2, borderColor: brand.gold, padding: 10 }}>
      <View style={{ backgroundColor: brand.red, borderRadius: 10, paddingVertical: 12, alignItems: 'center', overflow: 'hidden' }}>
        <DecorCircle size={60} color={brand.gold} right={-20} top={-25} />
        <Display size={22} color="#FFFFFF">
          CYC
        </Display>
        <Overline color="#FFFFFF" style={{ fontSize: 8.5 }}>
          CHRIST YOUTH CLUB
        </Overline>
      </View>
      <View style={{ alignItems: 'center', paddingVertical: 14 }}>
        <Overline color={brand.red}>CERTIFICATE OF COMPLETION</Overline>
        <Txt size={11} color={muted} style={{ marginTop: 6 }}>
          This certifies that
        </Txt>
        <Display size={24} color={ink} style={{ marginTop: 2 }}>
          {cert.user_name ?? 'CYC member'}
        </Display>
        <Txt size={11} color={muted} style={{ marginTop: 4 }}>
          has completed the course
        </Txt>
        <Display size={20} color={brand.red} style={{ marginTop: 2 }}>
          {cert.course_title}
        </Display>
      </View>
      <View style={{ height: 1, backgroundColor: '#E8E2D6', marginHorizontal: 6 }} />
      <View style={{ flexDirection: 'row', padding: 8, marginTop: 4 }}>
        <View style={{ flex: 1 }}>
          <Overline color={muted} style={{ fontSize: 8.5 }}>
            COMPLETED
          </Overline>
          <Txt size={12} weight="semibold" color={ink}>
            {longDate(cert.completed_at)}
          </Txt>
        </View>
        <View style={{ flex: 1 }}>
          <Overline color={muted} style={{ fontSize: 8.5 }}>
            CERTIFICATE NO.
          </Overline>
          <Txt size={12} weight="semibold" color={ink}>
            {cert.certificate_number ?? '—'}
          </Txt>
        </View>
      </View>
      <View style={{ flexDirection: 'row', alignItems: 'flex-end', padding: 8 }}>
        <View style={{ flex: 1 }}>
          <View style={{ height: 1, backgroundColor: ink, width: 130, marginVertical: 4 }} />
          <Txt size={10.5} color={muted}>
            {SIGNATORY.name}, {SIGNATORY.role}
          </Txt>
          <Txt size={9.5} color={muted}>
            Authorised signatory
          </Txt>
        </View>
        <View style={{ alignItems: 'center' }}>
          {cert.certificate_number ? (
            <QRCode
              value={verifyLink(cert.certificate_number)}
              size={56}
              color={ink}
              backgroundColor="#FFFDF8"
              getRef={qrRef ? (r: QrHandle) => (qrRef.current = r) : undefined}
            />
          ) : null}
          <Txt size={9} color={muted} style={{ marginTop: 3 }}>
            Scan to verify
          </Txt>
        </View>
      </View>
    </View>
  );
}

function ActionBox({ icon, label, onPress }: { icon: 'download-outline' | 'share-social-outline' | 'shield-checkmark-outline'; label: string; onPress: () => void }) {
  const { p } = useTheme();
  return (
    <Card padding={12} style={{ flex: 1, alignItems: 'center' }} onPress={onPress}>
      <Icon name={icon} size={19} color={p.text} />
      <Txt size={11.5} weight="semibold" style={{ marginTop: 4 }}>
        {label}
      </Txt>
    </Card>
  );
}

/** List of the member's certificates. */
export function CertificatesScreen() {
  const { p } = useTheme();
  const nav = useNav();
  const q = useApi(() => api<Certificate[]>('/certificates/mine'));
  return (
    <Screen onRefresh={q.refresh} refreshing={q.refreshing}>
      <PageHeader title="Certificates" subtitle="Certificates you’ve earned by finishing courses." />
      {!q.data && !q.error ? [0, 1].map((i) => <Skeleton key={i} style={{ height: 66, borderRadius: 18, marginBottom: 10 }} />) : null}
      {q.error && !q.data ? (
        <EmptyState icon="cloud-offline-outline" tone="red" title="Couldn’t load certificates" body={q.error} primary={{ label: 'Try again', icon: 'refresh', onPress: q.reload }} />
      ) : null}
      {q.data && !q.data.length ? (
        <Txt size={13} color={p.muted} style={{ marginBottom: 12 }}>
          You haven’t earned a certificate yet.
        </Txt>
      ) : null}
      {(q.data ?? []).map((c) => (
        <Card key={c.course_id} style={{ marginBottom: 10 }} onPress={() => nav.push('Certificate', { certId: c.course_id })}>
          <View style={{ flexDirection: 'row', alignItems: 'center' }}>
            <View style={{ width: 52, height: 40, borderRadius: 6, borderWidth: 1.5, borderColor: brand.gold, backgroundColor: '#FFFDF8', padding: 3 }}>
              <View style={{ height: 11, borderRadius: 2, backgroundColor: brand.red, alignItems: 'center', justifyContent: 'center' }}>
                <Txt size={6} weight="bold" color="#FFFFFF">
                  CYC
                </Txt>
              </View>
              <View style={{ height: 2, backgroundColor: '#E1DACC', marginTop: 4, marginHorizontal: 4 }} />
              <View style={{ height: 2, backgroundColor: '#E1DACC', marginTop: 3, marginHorizontal: 8 }} />
            </View>
            <View style={{ flex: 1, marginLeft: 12 }}>
              <Txt size={14} weight="bold">
                {c.course_title}
              </Txt>
              <Txt size={11} color={p.muted}>
                Completed {longDate(c.completed_at)}
                {c.certificate_number ? ` · ${c.certificate_number}` : ''}
              </Txt>
            </View>
            <Icon name="chevron-forward" size={18} color={p.muted} />
          </View>
        </Card>
      ))}
      <View style={{ backgroundColor: p.amber.soft, borderRadius: 16, padding: 14, marginTop: 4 }}>
        <Txt size={13.5} weight="bold" color={p.amber.onSoft}>
          Earn {q.data?.length ? 'another' : 'a'} certificate
        </Txt>
        <Txt size={11.5} color={p.amber.onSoft} style={{ marginTop: 3 }}>
          Finish every lesson in a course and pass its quizzes.
        </Txt>
        <Pressable onPress={() => nav.push('Courses')} style={{ marginTop: 8 }}>
          <Txt size={12} weight="bold" color={p.amber.onSoft} style={{ textDecorationLine: 'underline' }}>
            Browse courses
          </Txt>
        </Pressable>
      </View>
    </Screen>
  );
}

/** Check a certificate number. Anyone can use this, signed in or not. */
export function VerifyCertificateScreen({ route }: ScreenProps<'VerifyCertificate'>) {
  const { p, isDark } = useTheme();
  const initial = route.params?.number ?? '';
  const [num, setNum] = useState(initial);
  const [result, setResult] = useState<CertificateCheck | null>(null);
  const [notFound, setNotFound] = useState(false);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const check = async (n = num) => {
    const clean = n.trim().toUpperCase();
    if (!clean) return;
    setBusy(true);
    setError('');
    setNotFound(false);
    setResult(null);
    try {
      const r = await api<CertificateCheck>(`/certificates/verify/${encodeURIComponent(clean)}`, { auth: false });
      if (r.valid) setResult(r);
      else setNotFound(true);
    } catch (e) {
      if (e instanceof ApiError && e.status === 404) setNotFound(true);
      else setError(errorText(e));
    } finally {
      setBusy(false);
    }
  };

  useEffect(() => {
    if (initial) void Promise.resolve().then(() => check(initial));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [initial]);

  return (
    <Screen>
      <PageHeader title="Verify a certificate" subtitle="Enter the number printed on the certificate, or scan its code." />
      <TextField
        label="Certificate number"
        value={num}
        placeholder="CYC-2026-XXXXXX"
        onChangeText={(v) => {
          setNum(v);
          setResult(null);
          setNotFound(false);
        }}
        autoCapitalize="characters"
        autoCorrect={false}
        returnKeyType="search"
        onSubmitEditing={() => check()}
        clearable
      />
      <PrimaryButton label="Verify" height={46} onPress={() => check()} loading={busy} disabled={!num.trim()} />
      <ErrorBox text={error} />

      {result && (
        <View style={{ backgroundColor: p.green.soft, borderRadius: 16, padding: 14, marginTop: 16 }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', marginBottom: 8 }}>
            <View style={{ width: 24, height: 24, borderRadius: 12, backgroundColor: p.green.strong, alignItems: 'center', justifyContent: 'center' }}>
              <Icon name="checkmark" size={15} color={p.green.onStrong} />
            </View>
            <Display size={17} color={p.green.onSoft} style={{ marginLeft: 8 }}>
              This certificate is valid
            </Display>
          </View>
          {[
            ['Number', result.certificate_number],
            ['Recipient', result.recipient_name ?? '—'],
            ['Course', result.course_title ?? '—'],
            ['Completed', result.completed_at ? longDate(result.completed_at) : '—'],
            ['Issued by', result.issued_by],
          ].map(([k, v]) => (
            <View key={k} style={{ flexDirection: 'row', paddingVertical: 6, borderTopWidth: 1, borderTopColor: isDark ? '#2D5E31' : '#A6DB9A' }}>
              <Txt size={12} color={p.green.onSoft} style={{ flex: 1, opacity: 0.8 }}>
                {k}
              </Txt>
              <Txt size={12} weight="semibold" color={p.green.onSoft} style={{ flex: 1.6, textAlign: 'right' }}>
                {v}
              </Txt>
            </View>
          ))}
        </View>
      )}
      {notFound && (
        <View style={{ marginTop: 16 }}>
          <GroupedCard>
            <View style={{ flexDirection: 'row', alignItems: 'center', padding: 14 }}>
              <Icon name="alert-circle-outline" size={20} color={p.link} />
              <Txt size={13} style={{ marginLeft: 10, flex: 1 }}>
                We couldn’t find a certificate with that number. Check it for typos. If it still doesn’t match, the certificate may not be genuine.
              </Txt>
            </View>
          </GroupedCard>
        </View>
      )}
    </Screen>
  );
}
