import { Pressable } from 'react-native';
import { StyleSheet } from 'react-native-unistyles';
import type { ColorName } from '@core/theme/tokens';
import { Icon } from './Icon';

interface Props {
  icon: string;
  label: string;
  onPress: () => void;
  color?: ColorName;
  selected?: boolean;
  disabled?: boolean;
}

export function IconButton({ icon, label, onPress, color = 'text', selected, disabled }: Props) {
  return (
    <Pressable
      onPress={onPress}
      disabled={disabled}
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ selected, disabled }}
      style={({ pressed }) => styles.button(pressed, Boolean(disabled))}
    >
      <Icon name={icon} color={selected ? 'primary' : color} />
    </Pressable>
  );
}

const styles = StyleSheet.create(theme => ({
  button: (pressed: boolean, disabled: boolean) => ({
    width: theme.sizes.touch,
    height: theme.sizes.touch,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: theme.radius.full,
    opacity: disabled ? 0.5 : pressed ? 0.8 : 1,
  }),
}));
