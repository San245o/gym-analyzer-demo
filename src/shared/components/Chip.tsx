import { Pressable } from 'react-native';
import { StyleSheet } from 'react-native-unistyles';
import { alpha } from '@core/theme/tokens';
import { Txt } from './Txt';

interface Props {
  text: string;
  selected: boolean;
  onPress: () => void;
}

export function Chip({ text, selected, onPress }: Props) {
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={text}
      accessibilityState={{ selected }}
      style={({ pressed }) => styles.chip(selected, pressed)}
    >
      <Txt variant="label">{text}</Txt>
    </Pressable>
  );
}

const styles = StyleSheet.create(theme => ({
  chip: (selected: boolean, pressed: boolean) => ({
    minHeight: theme.sizes.touch,
    justifyContent: 'center',
    paddingHorizontal: theme.space(4),
    borderRadius: theme.radius.full,
    borderWidth: theme.sizes.line,
    borderColor: selected ? theme.colors.primary : theme.colors.border,
    backgroundColor: selected ? alpha(theme.colors.primary, 0.1) : theme.colors.transparent,
    opacity: pressed ? 0.8 : 1,
  }),
}));
