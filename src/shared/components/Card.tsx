import type { ReactNode } from 'react';
import { Pressable, View } from 'react-native';
import { StyleSheet } from 'react-native-unistyles';
import { alpha, type ColorName } from '@core/theme/tokens';
import { Icon } from './Icon';

interface Props {
  children: ReactNode;
  /** A 4 px strip on the left edge. */
  strip?: ColorName;
  icon?: string;
  onPress?: () => void;
  label?: string;
}

export function Card({ children, strip, icon, onPress, label }: Props) {
  const inside = (
    <>
      {strip && <View style={styles.strip(strip)} />}
      {icon && (
        <View style={styles.tile}>
          <Icon name={icon} color="primary" />
        </View>
      )}
      <View style={styles.body}>{children}</View>
    </>
  );
  if (!onPress) return <View style={styles.card(false)}>{inside}</View>;
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={label}
      style={({ pressed }) => styles.card(pressed)}
    >
      {inside}
    </Pressable>
  );
}

const styles = StyleSheet.create(theme => ({
  card: (pressed: boolean) => ({
    flexDirection: 'row',
    gap: theme.space(4),
    padding: theme.space(5),
    borderRadius: theme.radius.lg,
    borderWidth: theme.sizes.line,
    borderColor: theme.colors.cardBorder,
    backgroundColor: theme.colors.card,
    opacity: pressed ? 0.8 : 1,
    overflow: 'hidden',
    ...theme.cardShadow,
  }),
  strip: (color: ColorName) => ({
    position: 'absolute',
    left: 0,
    top: 0,
    bottom: 0,
    width: theme.sizes.strip,
    backgroundColor: theme.colors[color],
  }),
  tile: {
    width: theme.sizes.iconTile,
    height: theme.sizes.iconTile,
    borderRadius: theme.radius.sm,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: alpha(theme.colors.primary, 0.1),
  },
  body: { flex: 1, gap: theme.space(2) },
}));
