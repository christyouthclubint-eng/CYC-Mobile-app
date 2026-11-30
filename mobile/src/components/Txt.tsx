import React from 'react';
import { StyleProp, Text, TextProps, TextStyle } from 'react-native';

import { useTheme } from '../theme/ThemeContext';
import { fonts, FontWeightKey } from '../theme/fonts';

type Props = TextProps & {
  size?: number;
  weight?: FontWeightKey;
  color?: string;
  style?: StyleProp<TextStyle>;
  children?: React.ReactNode;
};

/** Body text. Use weight="display" for the big bold headings. */
export function Txt({ size = 14, weight = 'regular', color, style, children, ...rest }: Props) {
  const { p } = useTheme();
  const isDisplay = weight === 'display';
  return (
    <Text
      {...rest}
      style={[
        {
          fontFamily: fonts[weight],
          fontSize: size,
          color: color ?? p.text,
          letterSpacing: isDisplay ? -0.4 : 0,
          lineHeight: isDisplay ? Math.round(size * 1.08) : Math.round(size * 1.4),
        },
        style,
      ]}
    >
      {children}
    </Text>
  );
}

/** Big bold heading ("Learn.", "Youth Bible study"). */
export function Display({ size = 24, ...rest }: Omit<Props, 'weight'>) {
  return <Txt size={size} weight="display" {...rest} />;
}

/** Small all-caps label, e.g. "NEXT UP · SAT 14 NOV". */
export function Overline({ color, style, children, ...rest }: Omit<Props, 'weight' | 'size'>) {
  return (
    <Txt size={10.5} weight="bold" color={color} style={[{ letterSpacing: 0.6 }, style]} {...rest}>
      {children}
    </Txt>
  );
}
