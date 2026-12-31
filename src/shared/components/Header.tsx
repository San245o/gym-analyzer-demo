import { View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { StyleSheet } from 'react-native-unistyles';
import { IconButton } from './IconButton';
import { Txt } from './Txt';

interface Props {
  title: string;
  onBack?: () => void;
  action?: { icon: string; label: string; onPress: () => void };
}

export function Header({ title, onBack, action }: Props) {
  const { top } = useSafeAreaInsets();
  return (
    <View style={styles.outer(top)}>
      <View style={styles.bar}>
        <View style={styles.side}>{onBack && <IconButton icon="chevron-left" label="Back" onPress={onBack} />}</View>
        <Txt variant="header" upper center numberOfLines={1} accessibilityRole="header" style={styles.title}>
          {title}
        </Txt>
        <View style={styles.side}>{action && <IconButton {...action} />}</View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create(theme => ({
  outer: (top: number) => ({
    paddingTop: top,
    backgroundColor: theme.colors.header,
    borderBottomWidth: theme.sizes.line,
    borderBottomColor: theme.colors.border,
  }),
  bar: { height: theme.sizes.header, flexDirection: 'row', alignItems: 'center', paddingHorizontal: theme.space(2) },
  side: { width: theme.sizes.touch },
  title: { flex: 1 },
}));
