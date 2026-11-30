import React from 'react';
import { ActivityIndicator, Alert, Platform, Pressable, StyleProp, StyleSheet, View, ViewStyle } from 'react-native';

import { useTheme } from '../theme/ThemeContext';
import { alpha, brand, tone as toneOf, ToneKey } from '../theme/palette';
import { Icon, IconName } from './Icon';
import { Display, Overline, Txt } from './Txt';

/** A short message box (errors, confirmations). */
export function notify(title: string, message?: string) {
  if (Platform.OS === 'web') {
    globalThis.alert?.(message ? `${title}\n\n${message}` : title);
    return;
  }
  Alert.alert(title, message);
}

/** For the few things that aren't available yet. */
export function showSoon(what = 'This') {
  notify('Coming soon', `${what} isn't available yet.`);
}

// ------------------------------------------------------------- cards

type CardProps = {
  children: React.ReactNode;
  onPress?: () => void;
  color?: string;
  bordered?: boolean;
  radius?: number;
  padding?: number;
  style?: StyleProp<ViewStyle>;
};

/** Rounded card with a hairline border (the "cream card" used everywhere). */
export function Card({ children, onPress, color, bordered = true, radius = 18, padding = 14, style }: CardProps) {
  const { p } = useTheme();
  const base: ViewStyle = {
    backgroundColor: color ?? p.surface,
    borderRadius: radius,
    borderWidth: bordered ? 1 : 0,
    borderColor: p.border,
    padding,
    overflow: 'hidden',
  };
  if (!onPress) return <View style={[base, style]}>{children}</View>;
  return (
    <Pressable onPress={onPress} style={({ pressed }) => [base, style, pressed && { opacity: 0.85 }]}>
      {children}
    </Pressable>
  );
}

/** Card holding rows separated by thin dividers (settings lists etc.). */
export function GroupedCard({ children }: { children: React.ReactNode }) {
  const { p } = useTheme();
  const items = React.Children.toArray(children).filter(Boolean);
  return (
    <Card padding={0}>
      {items.map((child, i) => (
        <View key={i}>
          {child}
          {i < items.length - 1 && <View style={{ height: 1, backgroundColor: p.border }} />}
        </View>
      ))}
    </Card>
  );
}

// ------------------------------------------------------------- icons

type IconCircleProps = {
  icon: IconName;
  tone: ToneKey;
  size?: number;
  strong?: boolean;
};

/** Circle with an icon, coloured from a tone. */
export function IconCircle({ icon, tone, size = 40, strong = false }: IconCircleProps) {
  const { p } = useTheme();
  const t = toneOf(p, tone);
  return (
    <View
      style={{
        width: size,
        height: size,
        borderRadius: size / 2,
        backgroundColor: strong ? t.strong : t.soft,
        alignItems: 'center',
        justifyContent: 'center',
      }}
    >
      <Icon name={icon} size={size * 0.48} color={strong ? t.onStrong : t.strong} />
    </View>
  );
}

/** Rounded-square icon box used in sermon rows. */
export function IconTile({ icon, size = 52 }: { icon: IconName; size?: number }) {
  const { p } = useTheme();
  return (
    <View
      style={{
        width: size,
        height: size,
        borderRadius: 12,
        backgroundColor: p.red.strong,
        alignItems: 'center',
        justifyContent: 'center',
      }}
    >
      <Icon name={icon} size={size * 0.45} color={p.red.onStrong} />
    </View>
  );
}

type RoundIconButtonProps = {
  icon: IconName;
  onPress?: () => void;
  background?: string;
  foreground?: string;
  size?: number;
  dot?: boolean;
};

/** Circular icon button (search, bell, back...). */
export function RoundIconButton({ icon, onPress, background, foreground, size = 40, dot }: RoundIconButtonProps) {
  const { p } = useTheme();
  return (
    <Pressable
      onPress={onPress ?? (() => {})}
      hitSlop={6}
      style={({ pressed }) => ({
        width: size,
        height: size,
        borderRadius: size / 2,
        backgroundColor: background ?? p.surfaceAlt,
        alignItems: 'center',
        justifyContent: 'center',
        opacity: pressed ? 0.7 : 1,
      })}
    >
      <Icon name={icon} size={size * 0.5} color={foreground ?? p.text} />
      {dot && (
        <View
          style={{
            position: 'absolute',
            right: size * 0.2,
            top: size * 0.18,
            width: 8,
            height: 8,
            borderRadius: 4,
            backgroundColor: brand.red,
            borderWidth: 1.5,
            borderColor: background ?? p.surfaceAlt,
          }}
        />
      )}
    </Pressable>
  );
}

// ------------------------------------------------------------- headers

type SectionHeaderProps = { title: string; action?: string; onAction?: () => void };

/** "Latest sermons" + "See all". */
export function SectionHeader({ title, action, onAction }: SectionHeaderProps) {
  const { p } = useTheme();
  return (
    <View style={styles.sectionHeader}>
      <Display size={19} style={{ flex: 1 }}>
        {title}
      </Display>
      {action ? (
        <Pressable onPress={onAction} hitSlop={8}>
          <Txt size={12.5} weight="bold" color={p.link} style={{ textDecorationLine: 'underline' }}>
            {action}
          </Txt>
        </Pressable>
      ) : null}
    </View>
  );
}

type ScreenTitleProps = { title: string; subtitle: string; right?: React.ReactNode };

/** Big screen title + subtitle + optional right-hand button (Learn, Events...). */
export function ScreenTitle({ title, subtitle, right }: ScreenTitleProps) {
  const { p } = useTheme();
  return (
    <View style={{ flexDirection: 'row', alignItems: 'flex-start', paddingTop: 12, paddingBottom: 16 }}>
      <View style={{ flex: 1 }}>
        <Display size={32}>{title}</Display>
        <Txt size={13} color={p.muted} style={{ marginTop: 4 }}>
          {subtitle}
        </Txt>
      </View>
      {right}
    </View>
  );
}

// ------------------------------------------------------------- badges & pills

type DateBadgeProps = {
  month: string;
  day: string;
  tone: ToneKey;
  size?: number;
  background?: string;
  foreground?: string;
};

/** Square date block: "NOV / 22". */
export function DateBadge({ month, day, tone, size = 50, background, foreground }: DateBadgeProps) {
  const { p } = useTheme();
  const t = toneOf(p, tone);
  const fg = foreground ?? t.onSoft;
  return (
    <View
      style={{
        width: size,
        height: size,
        borderRadius: 12,
        backgroundColor: background ?? t.soft,
        alignItems: 'center',
        justifyContent: 'center',
      }}
    >
      <Overline color={fg} style={{ fontSize: size * 0.2, lineHeight: size * 0.26 }}>
        {month}
      </Overline>
      <Display size={size * 0.4} color={fg}>
        {day}
      </Display>
    </View>
  );
}

export type PillKind = 'success' | 'warning' | 'neutral';

/** Small status pill: "✓ Member", "Awaiting approval", "Request sent". */
export function StatusPill({ label, icon, kind = 'neutral' }: { label: string; icon?: IconName; kind?: PillKind }) {
  const { p, isDark } = useTheme();
  const colors =
    kind === 'success'
      ? { bg: p.green.soft, fg: isDark ? p.green.strong : p.green.onSoft }
      : kind === 'warning'
        ? { bg: p.amber.soft, fg: p.amber.strong }
        : { bg: p.surfaceAlt, fg: p.muted };
  return (
    <View style={[styles.pill, { backgroundColor: colors.bg }]}>
      {icon && <Icon name={icon} size={13} color={colors.fg} />}
      <Txt size={11} weight="semibold" color={colors.fg} style={{ marginLeft: icon ? 4 : 0 }}>
        {label}
      </Txt>
    </View>
  );
}

// ------------------------------------------------------------- buttons

type ButtonProps = {
  label: string;
  onPress?: () => void;
  icon?: IconName;
  background?: string;
  foreground?: string;
  height?: number;
  style?: StyleProp<ViewStyle>;
  /** Shows a spinner and ignores taps. */
  loading?: boolean;
  disabled?: boolean;
};

/** Full-width filled button (Sign in, Add to calendar). */
export function PrimaryButton({ label, onPress, icon, background, foreground, height = 50, style, loading, disabled }: ButtonProps) {
  const { p } = useTheme();
  const fg = foreground ?? p.onPrimary;
  const off = disabled || loading;
  return (
    <Pressable
      onPress={off ? undefined : onPress ?? (() => {})}
      accessibilityRole="button"
      accessibilityState={{ disabled: Boolean(disabled), busy: Boolean(loading) }}
      style={({ pressed }) => [
        styles.button,
        { height, backgroundColor: background ?? p.primary, opacity: disabled ? 0.45 : pressed ? 0.85 : 1 },
        style,
      ]}
    >
      {loading ? <ActivityIndicator size="small" color={fg} style={{ marginRight: 8 }} /> : null}
      {icon && !loading && <Icon name={icon} size={17} color={fg} />}
      <Txt size={14} weight="semibold" color={fg} numberOfLines={1} style={{ marginLeft: icon ? 8 : 0 }}>
        {label}
      </Txt>
    </Pressable>
  );
}

/** Full-width outlined button (Can't go, Edit profile). */
export function OutlineButton({ label, onPress, icon, foreground, height = 50, style, loading, disabled }: ButtonProps) {
  const { p } = useTheme();
  const fg = foreground ?? p.link;
  const off = disabled || loading;
  return (
    <Pressable
      onPress={off ? undefined : onPress ?? (() => {})}
      accessibilityRole="button"
      style={({ pressed }) => [
        styles.button,
        {
          height,
          borderWidth: 1,
          borderColor: foreground ?? alpha(p.muted, 0.6),
          opacity: disabled ? 0.45 : pressed ? 0.7 : 1,
        },
        style,
      ]}
    >
      {loading ? <ActivityIndicator size="small" color={fg} style={{ marginRight: 8 }} /> : null}
      {icon && !loading && <Icon name={icon} size={16} color={fg} />}
      <Txt size={14} weight="semibold" color={fg} numberOfLines={1} style={{ marginLeft: icon ? 8 : 0 }}>
        {label}
      </Txt>
    </Pressable>
  );
}

type SmallPillButtonProps = {
  label: string;
  onPress?: () => void;
  filled?: boolean;
  background?: string;
  foreground?: string;
};

/** Small pill button inside cards (Join, Request, Register, I'm going). */
export function SmallPillButton({ label, onPress, filled, background, foreground }: SmallPillButtonProps) {
  const { p } = useTheme();
  const bg = background ?? (filled ? p.primary : 'transparent');
  const fg = foreground ?? (filled ? p.onPrimary : p.text);
  const outlined = !filled && !background;
  return (
    <Pressable
      onPress={onPress ?? (() => {})}
      style={({ pressed }) => ({
        alignSelf: 'flex-start',
        paddingHorizontal: 16,
        paddingVertical: 8,
        borderRadius: 999,
        backgroundColor: bg,
        borderWidth: outlined ? 1 : 0,
        borderColor: alpha(p.muted, 0.6),
        opacity: pressed ? 0.8 : 1,
      })}
    >
      <Txt size={12.5} weight="semibold" color={fg}>
        {label}
      </Txt>
    </Pressable>
  );
}

// ------------------------------------------------------------- misc

/** Thin rounded progress bar. */
export function ThinProgress({ value, color, track }: { value: number; color: string; track: string }) {
  return (
    <View style={{ height: 4, borderRadius: 4, backgroundColor: track, overflow: 'hidden' }}>
      <View style={{ width: `${Math.round(value * 100)}%`, height: 4, backgroundColor: color, borderRadius: 4 }} />
    </View>
  );
}

type DecorCircleProps = {
  size: number;
  color: string;
  top?: number;
  right?: number;
  bottom?: number;
  left?: number;
};

/** Decorative circle (gold / green / red blobs in the hero cards). Place inside a relative parent. */
export function DecorCircle({ size, color, top, right, bottom, left }: DecorCircleProps) {
  return (
    <View
      pointerEvents="none"
      style={{
        position: 'absolute',
        top,
        right,
        bottom,
        left,
        width: size,
        height: size,
        borderRadius: size / 2,
        backgroundColor: color,
      }}
    />
  );
}

/** Icon + text on one line (time, place...). */
export function MetaLine({ icon, text, color, size = 12 }: { icon: IconName; text: string; color?: string; size?: number }) {
  const { p } = useTheme();
  const c = color ?? p.muted;
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center' }}>
      <Icon name={icon} size={size + 2} color={c} />
      <Txt size={size} color={c} numberOfLines={1} style={{ marginLeft: 5, flexShrink: 1 }}>
        {text}
      </Txt>
    </View>
  );
}

/** Translucent label pill on hero cards ("MY CHAPTER", "NEXT UP"). */
export function HeroLabel({ text, color }: { text: string; color: string }) {
  return (
    <View
      style={{
        alignSelf: 'flex-start',
        paddingHorizontal: 10,
        paddingVertical: 5,
        borderRadius: 20,
        backgroundColor: alpha(color.length === 7 ? color : '#FFFFFF', 0.18),
      }}
    >
      <Overline color={color}>{text}</Overline>
    </View>
  );
}

const styles = StyleSheet.create({
  sectionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingTop: 24,
    paddingBottom: 12,
  },
  pill: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 20,
  },
  button: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 999,
    paddingHorizontal: 18,
  },
});
