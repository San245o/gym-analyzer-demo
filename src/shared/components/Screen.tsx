import type { ReactNode } from 'react';
import { ScrollView, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { StyleSheet } from 'react-native-unistyles';

interface Props {
  header?: ReactNode;
  children: ReactNode;
  /** Stays at the bottom: the one main action of the screen. */
  footer?: ReactNode;
  scroll?: boolean;
}

export function Screen({ header, children, footer, scroll = true }: Props) {
  const { bottom, top } = useSafeAreaInsets();
  return (
    <View style={styles.screen(header ? 0 : top)}>
      {header}
      {scroll ? (
        <ScrollView contentContainerStyle={styles.content(footer ? 0 : bottom)} keyboardShouldPersistTaps="handled">
          {children}
        </ScrollView>
      ) : (
        <View style={styles.fill}>{children}</View>
      )}
      {footer && <View style={styles.footer(bottom)}>{footer}</View>}
    </View>
  );
}

const styles = StyleSheet.create(theme => ({
  screen: (top: number) => ({ flex: 1, paddingTop: top, backgroundColor: theme.colors.canvas }),
  fill: { flex: 1 },
  content: (bottom: number) => ({
    flexGrow: 1,
    gap: theme.space(4),
    paddingHorizontal: theme.page.side,
    paddingTop: theme.page.top,
    paddingBottom: theme.page.bottom + bottom,
  }),
  footer: (bottom: number) => ({
    gap: theme.space(2),
    paddingHorizontal: theme.page.side,
    paddingTop: theme.space(3),
    paddingBottom: theme.space(4) + bottom,
    borderTopWidth: theme.sizes.line,
    borderTopColor: theme.colors.divider,
    backgroundColor: theme.colors.canvas,
  }),
}));
