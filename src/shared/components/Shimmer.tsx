import { useEffect, useState } from 'react';
import { View, type DimensionValue } from 'react-native';
import Animated, { useAnimatedStyle, useReducedMotion, useSharedValue, withRepeat, withTiming } from 'react-native-reanimated';
import Svg, { Defs, LinearGradient, Rect, Stop } from 'react-native-svg';
import { StyleSheet, useUnistyles } from 'react-native-unistyles';

interface Props {
  width?: DimensionValue;
  height: number;
  round?: boolean;
}

/** One grey block with a light passing over it. Put several together in the shape of the real content. */
export function Shimmer({ width = '100%', height, round }: Props) {
  const { theme } = useUnistyles();
  const still = useReducedMotion();
  const [wide, setWide] = useState(0);
  const at = useSharedValue(-1);
  useEffect(() => {
    if (!still) at.value = withRepeat(withTiming(1, { duration: 1200 }), -1);
  }, [at, still]);
  const slide = useAnimatedStyle(() => ({ transform: [{ translateX: at.value * wide }] }));
  return (
    <View style={styles.block(width, height, Boolean(round))} onLayout={e => setWide(e.nativeEvent.layout.width)}>
      {!still && wide > 0 && (
        <Animated.View style={slide}>
          <Svg width={wide} height={height}>
            <Defs>
              <LinearGradient id="light" x1="0" x2="1" y1="0" y2="0">
                <Stop offset="0" stopColor={theme.colors.card} stopOpacity={0} />
                <Stop offset="0.5" stopColor={theme.colors.card} stopOpacity={0.5} />
                <Stop offset="1" stopColor={theme.colors.card} stopOpacity={0} />
              </LinearGradient>
            </Defs>
            <Rect width={wide} height={height} fill="url(#light)" />
          </Svg>
        </Animated.View>
      )}
    </View>
  );
}

const styles = StyleSheet.create(theme => ({
  block: (width: DimensionValue, height: number, round: boolean) => ({
    width,
    height,
    overflow: 'hidden',
    borderRadius: round ? theme.radius.full : theme.radius.xs,
    backgroundColor: theme.colors.surfaceAlt,
  }),
}));
