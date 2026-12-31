import type { ReactNode } from 'react';
import Animated, { Easing, FadeInDown, ReduceMotion } from 'react-native-reanimated';
import { motion } from '@core/theme/tokens';

interface Props {
  children: ReactNode;
  /** Place in the list. Later items start a little later. */
  index?: number;
}

/** Content fades in and rises. With reduced motion switched on it is simply there. */
export function Rise({ children, index = 0 }: Props) {
  return (
    <Animated.View
      entering={FadeInDown.duration(motion.duration)
        .delay(Math.min(index, 8) * motion.stagger)
        .easing(Easing.out(Easing.cubic))
        .withInitialValues({ opacity: 0, transform: [{ translateY: motion.rise }] })
        .reduceMotion(ReduceMotion.System)}
    >
      {children}
    </Animated.View>
  );
}
