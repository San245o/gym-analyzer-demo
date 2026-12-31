import { useEffect, useState } from 'react';
import { Pressable, View } from 'react-native';
import Animated, { ReduceMotion, useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated';
import { StyleSheet, useUnistyles } from 'react-native-unistyles';
import { Txt } from './Txt';

interface Props<T extends string> {
  options: readonly { value: T; label: string }[];
  value: T;
  onChange: (value: T) => void;
}

export function SegmentedTabs<T extends string>({ options, value, onChange }: Props<T>) {
  const { theme } = useUnistyles();
  const [width, setWidth] = useState(0);
  const segment = Math.max(0, (width - 2 * theme.space(1)) / options.length);
  const index = Math.max(
    0,
    options.findIndex(o => o.value === value),
  );
  const place = useSharedValue(index);
  useEffect(() => {
    place.value = withTiming(index, { duration: 200, reduceMotion: ReduceMotion.System });
  }, [index, place]);
  const slide = useAnimatedStyle(() => ({ width: segment, transform: [{ translateX: place.value * segment }] }));

  return (
    <View style={styles.track} accessibilityRole="tablist" onLayout={e => setWidth(e.nativeEvent.layout.width)}>
      <Animated.View style={[layout.indicator, slide]}>
        <View style={styles.pill} />
      </Animated.View>
      {options.map(option => (
        <Pressable
          key={option.value}
          onPress={() => onChange(option.value)}
          accessibilityRole="tab"
          accessibilityLabel={option.label}
          accessibilityState={{ selected: option.value === value }}
          style={styles.tab}
        >
          <Txt variant="label" center color={option.value === value ? 'text' : 'textSecondary'}>
            {option.label}
          </Txt>
        </Pressable>
      ))}
    </View>
  );
}

// No theme in here: Reanimated owns this view.
const layout = { indicator: { position: 'absolute', left: 4, top: 4, bottom: 4 } } as const;

const styles = StyleSheet.create(theme => ({
  track: {
    flexDirection: 'row',
    padding: theme.space(1),
    borderRadius: theme.radius.md,
    backgroundColor: theme.colors.surfaceAlt,
  },
  pill: {
    flex: 1,
    borderRadius: theme.radius.sm,
    borderWidth: theme.sizes.line,
    borderColor: theme.colors.primary,
    backgroundColor: theme.colors.card,
  },
  tab: { flex: 1, minHeight: theme.sizes.touch, alignItems: 'center', justifyContent: 'center' },
}));
