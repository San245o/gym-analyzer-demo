import { Pressable } from 'react-native';
import { StyleSheet } from 'react-native-unistyles';
import { alpha } from '@core/theme/tokens';
import { Icon } from './Icon';
import { Txt } from './Txt';

interface Props {
  text: string;
  selected: boolean;
  /** Shows a tick when selected, for lists where several can be on. */
  tick?: boolean;
  onPress: () => void;
}

export function Chip({ text, selected, tick, onPress }: Props) {
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={text}
      accessibilityState={{ selected }}
      style={({ pressed }) => styles.chip(selected, pressed)}
    >
      {tick && selected && <Icon name="check" color="primary" />}
      <Txt variant="label">{text}</Txt>
    </Pressable>
  );
}

const styles = StyleSheet.create(theme => ({
  chip: (selected: boolean, pressed: boolean) => ({
    minHeight: theme.sizes.touch,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: theme.space(1),
    paddingHorizontal: theme.space(4),
    borderRadius: theme.radius.full,
    borderWidth: theme.sizes.line,
    borderColor: selected ? theme.colors.primary : theme.colors.border,
    backgroundColor: selected ? alpha(theme.colors.primary, 0.1) : theme.colors.transparent,
    opacity: pressed ? 0.8 : 1,
  }),
}));
