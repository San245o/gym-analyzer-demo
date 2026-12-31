import { Pressable, View } from 'react-native';
import { StyleSheet } from 'react-native-unistyles';
import { alpha } from '@core/theme/tokens';
import { Icon } from './Icon';
import { Txt } from './Txt';

interface Props {
  title: string;
  subtitle?: string;
  selected: boolean;
  /** Several answers are allowed. */
  multiple?: boolean;
  onPress: () => void;
}

export function OptionRow({ title, subtitle, selected, multiple, onPress }: Props) {
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole={multiple ? 'checkbox' : 'radio'}
      accessibilityLabel={subtitle ? `${title}, ${subtitle}` : title}
      accessibilityState={{ checked: selected }}
      style={({ pressed }) => styles.row(selected, pressed)}
    >
      <View style={styles.text}>
        <Txt variant="bodyMedium">{title}</Txt>
        {subtitle && (
          <Txt variant="label" color="textSecondary">
            {subtitle}
          </Txt>
        )}
      </View>
      {selected && <Icon name="check-circle" color="primary" />}
    </Pressable>
  );
}

const styles = StyleSheet.create(theme => ({
  row: (selected: boolean, pressed: boolean) => ({
    flexDirection: 'row',
    alignItems: 'center',
    gap: theme.space(3),
    minHeight: theme.sizes.optionRow,
    paddingVertical: theme.space(3),
    paddingHorizontal: theme.space(4),
    borderRadius: theme.radius.md,
    borderWidth: theme.sizes.line,
    borderColor: selected ? theme.colors.primary : theme.colors.border,
    backgroundColor: selected ? alpha(theme.colors.primary, 0.1) : theme.colors.transparent,
    opacity: pressed ? 0.8 : 1,
  }),
  text: { flex: 1 },
}));
