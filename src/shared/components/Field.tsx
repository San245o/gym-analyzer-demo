import { TextInput, View, type TextInputProps } from 'react-native';
import { StyleSheet, useUnistyles } from 'react-native-unistyles';
import { Icon } from './Icon';
import { Txt } from './Txt';

interface Props extends TextInputProps {
  label: string;
  icon?: string;
  hideLabel?: boolean;
}

export function Field({ label, icon, hideLabel, ...input }: Props) {
  const { theme } = useUnistyles();
  return (
    <View style={styles.field}>
      {!hideLabel && <Txt variant="label">{label}</Txt>}
      <View style={styles.box}>
        {icon && <Icon name={icon} color="textSecondary" size="iconSmall" />}
        <TextInput
          {...input}
          accessibilityLabel={label}
          placeholderTextColor={theme.colors.textSecondary}
          selectionColor={theme.colors.primary}
          style={[styles.input, input.multiline && styles.tall]}
        />
      </View>
    </View>
  );
}

const styles = StyleSheet.create(theme => ({
  field: { gap: theme.space(2) },
  box: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: theme.space(2),
    minHeight: theme.sizes.optionRow,
    paddingHorizontal: theme.space(4),
    borderRadius: theme.radius.md,
    borderWidth: theme.sizes.line,
    borderColor: theme.colors.border,
  },
  input: { flex: 1, ...theme.type.body, color: theme.colors.text, paddingVertical: theme.space(3) },
  tall: { minHeight: theme.sizes.textBox, textAlignVertical: 'top' },
}));
