import { ActivityIndicator, Pressable } from 'react-native';
import { StyleSheet, useUnistyles } from 'react-native-unistyles';
import type { ColorName } from '@core/theme/tokens';
import { Icon } from './Icon';
import { Txt } from './Txt';

type Kind = 'solid' | 'outline' | 'link';

interface Props {
  title: string;
  onPress: () => void;
  kind?: Kind;
  large?: boolean;
  icon?: string;
  loading?: boolean;
  disabled?: boolean;
  /** For screen readers, when the title alone is not clear enough. */
  label?: string;
}

export function Button({ title, onPress, kind = 'solid', large, icon, loading, disabled, label }: Props) {
  const { theme } = useUnistyles();
  const off = Boolean(disabled || loading);
  // Primary is hard to read as text on white, so outline and link buttons use the normal text colour.
  const color: ColorName = kind === 'solid' ? 'primaryText' : 'text';
  return (
    <Pressable
      onPress={onPress}
      disabled={off}
      accessibilityRole="button"
      accessibilityLabel={label ?? title}
      accessibilityState={{ disabled: off, busy: Boolean(loading) }}
      style={({ pressed }) => [styles.base(kind, Boolean(large)), styles.state(pressed, off, Boolean(loading))]}
    >
      {loading ? (
        <ActivityIndicator color={theme.colors[color]} />
      ) : icon ? (
        <Icon name={icon} color={kind === 'solid' ? 'primaryText' : 'primary'} size={large ? 'icon' : 'iconSmall'} />
      ) : null}
      <Txt variant={large ? 'buttonLarge' : 'button'} color={color} center>
        {title}
      </Txt>
    </Pressable>
  );
}

const styles = StyleSheet.create(theme => ({
  base: (kind: Kind, large: boolean) => ({
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: theme.space(2),
    minHeight: theme.sizes.touch,
    paddingVertical: large ? theme.space(4) : theme.space(2.5),
    paddingHorizontal: large ? theme.space(5) : theme.space(4),
    borderRadius: theme.radius.sm,
    borderWidth: theme.sizes.buttonBorder,
    borderColor: kind === 'link' ? theme.colors.transparent : theme.colors.primary,
    backgroundColor: kind === 'solid' ? theme.colors.primary : theme.colors.transparent,
  }),
  state: (pressed: boolean, off: boolean, loading: boolean) => ({
    opacity: off && !loading ? 0.5 : pressed ? 0.8 : 1,
  }),
}));
