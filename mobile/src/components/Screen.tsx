import React from 'react';
import { RefreshControl, ScrollView, StyleProp, View, ViewStyle } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { useTheme } from '../theme/ThemeContext';

type Props = {
  children: React.ReactNode;
  /** Draw content under the status bar (for full-bleed hero headers). */
  edgeToEdge?: boolean;
  padded?: boolean;
  contentStyle?: StyleProp<ViewStyle>;
  footer?: React.ReactNode;
  /** Pull to refresh. */
  onRefresh?: () => void;
  refreshing?: boolean;
};

/** Scrollable page with the app background and safe-area spacing. */
export function Screen({ children, edgeToEdge, padded = true, contentStyle, footer, onRefresh, refreshing = false }: Props) {
  const { p } = useTheme();
  const insets = useSafeAreaInsets();
  return (
    <View style={{ flex: 1, backgroundColor: p.bg }}>
      <ScrollView
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
        refreshControl={onRefresh ? <RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={p.muted} /> : undefined}
        contentContainerStyle={[
          {
            paddingTop: edgeToEdge ? 0 : insets.top + 8,
            paddingHorizontal: padded ? 16 : 0,
            paddingBottom: 28,
          },
          contentStyle,
        ]}
      >
        {children}
      </ScrollView>
      {footer}
    </View>
  );
}
