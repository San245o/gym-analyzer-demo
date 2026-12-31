import { View } from 'react-native';
import { StyleSheet } from 'react-native-unistyles';
import { alpha, type ColorName } from '@core/theme/tokens';
import { Icon } from './Icon';
import { Txt } from './Txt';

interface Props {
  text: string;
  tone?: ColorName;
  icon?: string;
}

/** The text stays in the normal text colour, so it can be read on every tint. */
export function Badge({ text, tone = 'primary', icon }: Props) {
  return (
    <View style={styles.badge(tone)}>
      {icon && <Icon name={icon} color={tone} size="iconSmall" />}
      <Txt variant="badge" upper>
        {text}
      </Txt>
    </View>
  );
}

const styles = StyleSheet.create(theme => ({
  badge: (tone: ColorName) => ({
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'flex-start',
    gap: theme.space(1),
    paddingVertical: theme.space(1),
    paddingHorizontal: theme.space(2.5),
    borderRadius: theme.radius.full,
    borderWidth: theme.sizes.line,
    borderColor: alpha(theme.colors[tone], 0.4),
    backgroundColor: alpha(theme.colors[tone], 0.1),
  }),
}));
