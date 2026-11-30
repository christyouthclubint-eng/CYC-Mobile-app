import React, { useState } from 'react';
import { Modal, Pressable, ScrollView, TextInput, TextInputProps, View } from 'react-native';

import { useTheme } from '../theme/ThemeContext';
import { fonts } from '../theme/fonts';
import { alpha } from '../theme/palette';
import { Icon, IconName } from './Icon';
import { Display, Txt } from './Txt';

/** Small label above a form field. */
export function FieldLabel({ children }: { children: React.ReactNode }) {
  return (
    <Txt size={12} weight="semibold" style={{ marginBottom: 6 }}>
      {children}
    </Txt>
  );
}

type TextFieldProps = Omit<TextInputProps, 'style'> & {
  label?: string;
  hint?: string;
  icon?: IconName;
  prefix?: string;
  password?: boolean;
  clearable?: boolean;
  focused?: boolean;
  error?: boolean;
  /** Shown in red under the field. */
  errorText?: string;
};

/** Rounded text field (Edit profile, Change password, Verify certificate...). */
export function TextField({ label, hint, icon, prefix, password, clearable, focused, error: errorFlag, errorText, ...input }: TextFieldProps) {
  const error = errorFlag || Boolean(errorText);
  const { p } = useTheme();
  const [hidden, setHidden] = useState(true);
  const [isFocused, setFocused] = useState(false);
  const active = focused || isFocused;
  return (
    <View style={{ marginBottom: 14 }}>
      {label ? <FieldLabel>{label}</FieldLabel> : null}
      <View
        style={{
          height: 48,
          borderRadius: 12,
          borderWidth: active || error ? 1.4 : 1,
          borderColor: error ? p.link : active ? p.primary : p.border,
          backgroundColor: p.surface,
          flexDirection: 'row',
          alignItems: 'center',
          paddingHorizontal: 12,
        }}
      >
        {icon ? (
          <View style={{ marginRight: 8 }}>
            <Icon name={icon} size={18} color={p.muted} />
          </View>
        ) : null}
        {prefix ? (
          <View style={{ flexDirection: 'row', alignItems: 'center', marginRight: 10 }}>
            <Txt size={14} color={p.muted}>
              {prefix}
            </Txt>
            <View style={{ width: 1, height: 22, backgroundColor: p.border, marginLeft: 10 }} />
          </View>
        ) : null}
        <TextInput
          {...input}
          secureTextEntry={password ? hidden : input.secureTextEntry}
          onFocus={(e) => {
            setFocused(true);
            input.onFocus?.(e);
          }}
          onBlur={(e) => {
            setFocused(false);
            input.onBlur?.(e);
          }}
          placeholderTextColor={p.muted}
          style={{ flex: 1, fontFamily: fonts.regular, fontSize: 14, color: p.text, padding: 0 }}
        />
        {password ? (
          <Pressable hitSlop={10} onPress={() => setHidden((h) => !h)}>
            <Icon name={hidden ? 'eye-outline' : 'eye-off-outline'} size={19} color={p.text} />
          </Pressable>
        ) : null}
        {clearable && input.value ? (
          <Pressable hitSlop={10} onPress={() => input.onChangeText?.('')}>
            <Icon name="close" size={18} color={p.muted} />
          </Pressable>
        ) : null}
      </View>
      {errorText ? (
        <View style={{ flexDirection: 'row', alignItems: 'center', marginTop: 5 }}>
          <Icon name="alert-circle" size={14} color={p.link} />
          <Txt size={11.5} color={p.link} style={{ marginLeft: 4, flex: 1 }}>
            {errorText}
          </Txt>
        </View>
      ) : hint ? (
        <Txt size={11} color={p.muted} style={{ marginTop: 5 }}>
          {hint}
        </Txt>
      ) : null}
    </View>
  );
}

type SelectFieldProps = {
  label?: string;
  value: string;
  placeholder?: string;
  options: string[];
  onChange: (v: string) => void;
  icon?: IconName;
  compact?: boolean;
};

/** Dropdown field. Tapping opens a simple picker list. */
export function SelectField({ label, value, placeholder, options, onChange, icon, compact }: SelectFieldProps) {
  const { p } = useTheme();
  const [open, setOpen] = useState(false);
  return (
    <View style={{ marginBottom: compact ? 0 : 14, flex: compact ? 1 : undefined }}>
      {label && !compact ? <FieldLabel>{label}</FieldLabel> : null}
      <Pressable
        onPress={() => setOpen(true)}
        style={{
          height: compact ? 44 : 48,
          borderRadius: 12,
          borderWidth: 1,
          borderColor: p.border,
          backgroundColor: p.surface,
          flexDirection: 'row',
          alignItems: 'center',
          paddingHorizontal: 12,
        }}
      >
        {icon ? (
          <View style={{ marginRight: 8 }}>
            <Icon name={icon} size={17} color={p.muted} />
          </View>
        ) : null}
        <View style={{ flex: 1 }}>
          {compact && label ? (
            <Txt size={9.5} color={p.muted}>
              {label}
            </Txt>
          ) : null}
          <Txt size={compact ? 12.5 : 14} color={value ? p.text : p.muted} numberOfLines={1}>
            {value || placeholder}
          </Txt>
        </View>
        <Icon name="chevron-down" size={17} color={p.muted} />
      </Pressable>

      <Modal visible={open} transparent animationType="fade" onRequestClose={() => setOpen(false)}>
        <Pressable
          onPress={() => setOpen(false)}
          style={{ flex: 1, backgroundColor: 'rgba(0,0,0,0.4)', justifyContent: 'center', padding: 28 }}
        >
          <View style={{ backgroundColor: p.bg, borderRadius: 18, paddingVertical: 8, maxHeight: '70%' }}>
            <Txt size={13} weight="bold" color={p.muted} style={{ paddingHorizontal: 18, paddingVertical: 10 }}>
              {label ?? 'Choose'}
            </Txt>
            <ScrollView>
              {options.map((o) => (
                <Pressable
                  key={o}
                  onPress={() => {
                    onChange(o);
                    setOpen(false);
                  }}
                  style={{ flexDirection: 'row', alignItems: 'center', paddingHorizontal: 18, paddingVertical: 13 }}
                >
                  <Txt size={14.5} style={{ flex: 1 }}>
                    {o}
                  </Txt>
                  {o === value ? <Icon name="checkmark" size={18} color={p.link} /> : null}
                </Pressable>
              ))}
            </ScrollView>
          </View>
        </Pressable>
      </Modal>
    </View>
  );
}

/** On/off switch drawn to match the designs on every platform. */
export function Toggle({
  value,
  onChange,
  disabled,
}: {
  value: boolean;
  onChange?: (v: boolean) => void;
  disabled?: boolean;
}) {
  const { p, isDark } = useTheme();
  return (
    <Pressable
      disabled={disabled}
      onPress={() => onChange?.(!value)}
      hitSlop={8}
      style={{
        width: 44,
        height: 26,
        borderRadius: 13,
        padding: 3,
        justifyContent: 'center',
        backgroundColor: value ? p.primary : isDark ? '#3A3633' : '#D9D4CC',
        opacity: disabled ? 0.45 : 1,
      }}
    >
      <View
        style={{
          width: 20,
          height: 20,
          borderRadius: 10,
          alignSelf: value ? 'flex-end' : 'flex-start',
          backgroundColor: value ? p.onPrimary : isDark ? '#8A837B' : '#FFFFFF',
        }}
      />
    </Pressable>
  );
}

/** Round radio dot. */
export function Radio({ selected }: { selected: boolean }) {
  const { p } = useTheme();
  return (
    <View
      style={{
        width: 20,
        height: 20,
        borderRadius: 10,
        borderWidth: 1.6,
        borderColor: selected ? p.link : p.muted,
        alignItems: 'center',
        justifyContent: 'center',
      }}
    >
      {selected ? <View style={{ width: 10, height: 10, borderRadius: 5, backgroundColor: p.link }} /> : null}
    </View>
  );
}

type OptionRowProps = {
  icon?: IconName;
  title: string;
  subtitle?: string;
  right?: React.ReactNode;
  onPress?: () => void;
  dim?: boolean;
};

/** Row with optional leading icon, title, subtitle and a right-hand control. */
export function OptionRow({ icon, title, subtitle, right, onPress, dim }: OptionRowProps) {
  const { p } = useTheme();
  return (
    <Pressable
      onPress={onPress}
      disabled={!onPress}
      style={{
        flexDirection: 'row',
        alignItems: 'center',
        paddingHorizontal: 14,
        paddingVertical: 12,
        opacity: dim ? 0.5 : 1,
      }}
    >
      {icon ? (
        <View style={{ marginRight: 12 }}>
          <Icon name={icon} size={19} color={p.text} />
        </View>
      ) : null}
      <View style={{ flex: 1, marginRight: 10 }}>
        <Txt size={13.5} weight="medium">
          {title}
        </Txt>
        {subtitle ? (
          <Txt size={11} color={p.muted}>
            {subtitle}
          </Txt>
        ) : null}
      </View>
      {right}
    </Pressable>
  );
}

/** Amber info box ("Location is optional...", "English is the only language for now"). */
export function InfoBanner({
  icon = 'information-circle-outline',
  title,
  body,
  action,
  onAction,
}: {
  icon?: IconName;
  title?: string;
  body: string;
  action?: string;
  onAction?: () => void;
}) {
  const { p } = useTheme();
  const t = p.amber;
  return (
    <View
      style={{
        flexDirection: 'row',
        backgroundColor: t.soft,
        borderRadius: 14,
        padding: 12,
        marginBottom: 14,
      }}
    >
      <Icon name={icon} size={18} color={t.onSoft} />
      <View style={{ flex: 1, marginLeft: 10 }}>
        {title ? (
          <Txt size={13} weight="bold" color={t.onSoft}>
            {title}
          </Txt>
        ) : null}
        <Txt size={11.5} color={t.onSoft} style={{ marginTop: title ? 2 : 0 }}>
          {body}
        </Txt>
        {action ? (
          <Pressable onPress={onAction} style={{ marginTop: 8 }}>
            <Txt size={12} weight="bold" color={t.onSoft} style={{ textDecorationLine: 'underline' }}>
              {action}
            </Txt>
          </Pressable>
        ) : null}
      </View>
    </View>
  );
}

/** Horizontal row of filter chips. */
export function ChipRow({
  items,
  value,
  onChange,
}: {
  items: string[];
  value: number;
  onChange: (i: number) => void;
}) {
  const { p } = useTheme();
  return (
    <ScrollView
      horizontal
      showsHorizontalScrollIndicator={false}
      style={{ marginHorizontal: -16 }}
      contentContainerStyle={{ paddingHorizontal: 16, gap: 8 }}
    >
      {items.map((f, i) => {
        const active = i === value;
        return (
          <Pressable
            key={f}
            onPress={() => onChange(i)}
            style={{
              height: 36,
              paddingHorizontal: 15,
              borderRadius: 20,
              justifyContent: 'center',
              borderWidth: 1,
              borderColor: active ? p.primary : p.border,
              backgroundColor: active ? p.primary : p.surface,
            }}
          >
            <Txt size={12.5} weight="semibold" color={active ? p.onPrimary : p.text}>
              {f}
            </Txt>
          </Pressable>
        );
      })}
    </ScrollView>
  );
}

/** Toggleable chip used in filter sheets (Audio / Video / speakers / dates). */
export function SelectChip({ label, selected, onPress }: { label: string; selected: boolean; onPress: () => void }) {
  const { p } = useTheme();
  return (
    <Pressable
      onPress={onPress}
      style={{
        paddingHorizontal: 14,
        height: 34,
        borderRadius: 18,
        justifyContent: 'center',
        borderWidth: 1,
        borderColor: selected ? p.amber.soft : p.border,
        backgroundColor: selected ? p.amber.soft : 'transparent',
      }}
    >
      <Txt size={12} weight="semibold" color={selected ? p.amber.onSoft : p.text}>
        {label}
      </Txt>
    </Pressable>
  );
}

/** Uppercase-ish small section title inside settings pages ("How you hear"). */
export function GroupTitle({ children }: { children: React.ReactNode }) {
  return (
    <Display size={16} style={{ marginTop: 20, marginBottom: 10 }}>
      {children}
    </Display>
  );
}

export { alpha };
