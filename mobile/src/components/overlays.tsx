import React from 'react';
import { ActivityIndicator, KeyboardAvoidingView, Modal, Platform, Pressable, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { useTheme } from '../theme/ThemeContext';
import { tone as toneOf, ToneKey } from '../theme/palette';
import { Icon, IconName } from './Icon';
import { Display, Txt } from './Txt';

type DialogProps = {
  visible: boolean;
  icon: IconName;
  tone?: ToneKey;
  title: string;
  body?: string;
  confirmLabel: string;
  cancelLabel?: string;
  onConfirm: () => void;
  onCancel: () => void;
  danger?: boolean;
  /** Shows a spinner on the confirm button and ignores taps. */
  busy?: boolean;
  /** Extra content under the text (a password field, an error). */
  children?: React.ReactNode;
};

/** Centered confirm dialog (Sign out, Delete account). */
export function Dialog({ visible, icon, tone = 'amber', title, body, confirmLabel, cancelLabel = 'Cancel', onConfirm, onCancel, danger, busy, children }: DialogProps) {
  const { p, isDark } = useTheme();
  const t = toneOf(p, tone);
  const confirmBg = danger ? (isDark ? p.primary : '#B23A00') : p.primary;
  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onCancel}>
      <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <Pressable
        onPress={onCancel}
        style={{ flex: 1, backgroundColor: 'rgba(0,0,0,0.45)', justifyContent: 'center', padding: 32 }}
      >
        <Pressable
          onPress={() => {}}
          style={{ backgroundColor: isDark ? p.surfaceAlt : p.surface, borderRadius: 18, padding: 18 }}
        >
          <View
            style={{
              width: 36,
              height: 36,
              borderRadius: 18,
              backgroundColor: t.soft,
              alignItems: 'center',
              justifyContent: 'center',
            }}
          >
            <Icon name={icon} size={18} color={isDark ? t.strong : t.strong} />
          </View>
          <Display size={19} style={{ marginTop: 12 }}>
            {title}
          </Display>
          {body ? (
            <Txt size={12.5} color={p.muted} style={{ marginTop: 6, lineHeight: 18 }}>
              {body}
            </Txt>
          ) : null}
          {children ? <View style={{ marginTop: 12, gap: 8 }}>{children}</View> : null}
          <View style={{ flexDirection: 'row', justifyContent: 'flex-end', alignItems: 'center', marginTop: 18, gap: 8 }}>
            <Pressable onPress={onCancel} style={{ paddingHorizontal: 14, paddingVertical: 9 }}>
              <Txt size={13} weight="semibold" color={p.link}>
                {cancelLabel}
              </Txt>
            </Pressable>
            <Pressable
              onPress={busy ? undefined : onConfirm}
              accessibilityState={{ busy: Boolean(busy) }}
              style={{ backgroundColor: confirmBg, borderRadius: 20, paddingHorizontal: 16, paddingVertical: 9, minWidth: 80, alignItems: 'center' }}
            >
              {busy ? (
                <ActivityIndicator size="small" color={p.onPrimary} />
              ) : (
                <Txt size={13} weight="semibold" color={p.onPrimary}>
                  {confirmLabel}
                </Txt>
              )}
            </Pressable>
          </View>
        </Pressable>
      </Pressable>
      </KeyboardAvoidingView>
    </Modal>
  );
}

/** Slide-up sheet (Sermon filters, Notification permission). */
export function BottomSheet({
  visible,
  onClose,
  children,
}: {
  visible: boolean;
  onClose: () => void;
  children: React.ReactNode;
}) {
  const { p } = useTheme();
  const insets = useSafeAreaInsets();
  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose}>
      <View style={{ flex: 1, justifyContent: 'flex-end' }}>
        <Pressable onPress={onClose} style={{ position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, backgroundColor: 'rgba(0,0,0,0.45)' }} />
        <View
          style={{
            backgroundColor: p.bg,
            borderTopLeftRadius: 24,
            borderTopRightRadius: 24,
            paddingHorizontal: 18,
            paddingTop: 10,
            paddingBottom: Math.max(insets.bottom, 16),
            maxHeight: '90%',
          }}
        >
          <View style={{ alignSelf: 'center', width: 38, height: 4, borderRadius: 2, backgroundColor: p.border, marginBottom: 12 }} />
          {children}
        </View>
      </View>
    </Modal>
  );
}
