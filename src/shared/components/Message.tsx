import { View } from 'react-native';
import { StyleSheet } from 'react-native-unistyles';
import type { ColorName } from '@core/theme/tokens';
import { Button } from './Button';
import { Icon } from './Icon';
import { Txt } from './Txt';

interface Props {
  icon: string;
  tone?: ColorName;
  title: string;
  text?: string;
  action?: { title: string; onPress: () => void };
}

/** Empty and error states: what happened, and what to do next. */
export function Message({ icon, tone = 'primary', title, text, action }: Props) {
  return (
    <View style={styles.box} accessibilityLiveRegion="polite">
      <Icon name={icon} color={tone} />
      <Txt variant="h4" center>
        {title}
      </Txt>
      {text && (
        <Txt color="textSecondary" center>
          {text}
        </Txt>
      )}
      {action && <Button kind="outline" {...action} />}
    </View>
  );
}

const styles = StyleSheet.create(theme => ({
  box: { alignItems: 'center', gap: theme.space(3), paddingVertical: theme.space(8), paddingHorizontal: theme.space(4) },
}));
