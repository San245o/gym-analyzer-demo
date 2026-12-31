import { View } from 'react-native';
import Animated, { ReduceMotion, useAnimatedStyle, withTiming } from 'react-native-reanimated';
import { StyleSheet } from 'react-native-unistyles';

export function ProgressBar({ step, of }: { step: number; of: number }) {
  const grow = useAnimatedStyle(() => ({
    width: withTiming(`${(100 * step) / of}%`, { duration: 200, reduceMotion: ReduceMotion.System }),
  }));
  return (
    <View
      style={styles.track}
      accessible
      accessibilityRole="progressbar"
      accessibilityLabel={`Question ${step} of ${of}`}
      accessibilityValue={{ min: 0, max: of, now: step }}
    >
      <Animated.View style={[layout.bar, grow]}>
        <View style={styles.fill} />
      </Animated.View>
    </View>
  );
}

const layout = { bar: { height: '100%' } } as const;

const styles = StyleSheet.create(theme => ({
  track: {
    height: theme.sizes.progress,
    borderRadius: theme.radius.full,
    overflow: 'hidden',
    backgroundColor: theme.colors.surfaceAlt,
  },
  fill: { flex: 1, backgroundColor: theme.colors.primary },
}));
