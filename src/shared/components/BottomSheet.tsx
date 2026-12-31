import { useEffect, useState, type ReactNode } from 'react';
import { Keyboard, Modal, Pressable, View } from 'react-native';
import Animated, { Easing, ReduceMotion, SlideInDown } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { StyleSheet } from 'react-native-unistyles';
import { motion } from '@core/theme/tokens';
import { IconButton } from './IconButton';
import { Txt } from './Txt';

interface Props {
  title: string;
  open: boolean;
  onClose: () => void;
  children: ReactNode;
}

export function BottomSheet({ title, open, onClose, children }: Props) {
  const { bottom } = useSafeAreaInsets();
  const keyboard = useKeyboardHeight();
  return (
    <Modal visible={open} transparent animationType="fade" statusBarTranslucent navigationBarTranslucent onRequestClose={onClose}>
      <View style={styles.fill}>
        <Pressable style={styles.backdrop} onPress={onClose} accessibilityRole="button" accessibilityLabel="Close" />
        <Animated.View
          style={layout.sheet}
          entering={SlideInDown.duration(motion.duration).easing(Easing.out(Easing.cubic)).reduceMotion(ReduceMotion.System)}
        >
          <View style={styles.sheet(Math.max(bottom, keyboard))} accessibilityViewIsModal>
            <View style={styles.head}>
              <Txt variant="h4" accessibilityRole="header" style={styles.title}>
                {title}
              </Txt>
              <IconButton icon="close" label="Close" onPress={onClose} />
            </View>
            {children}
          </View>
        </Animated.View>
      </View>
    </Modal>
  );
}

function useKeyboardHeight() {
  const [height, setHeight] = useState(0);
  useEffect(() => {
    const shown = Keyboard.addListener('keyboardDidShow', e => setHeight(e.endCoordinates.height));
    const hidden = Keyboard.addListener('keyboardDidHide', () => setHeight(0));
    return () => {
      shown.remove();
      hidden.remove();
    };
  }, []);
  return height;
}

const layout = { sheet: { height: '85%' } } as const;

const styles = StyleSheet.create(theme => ({
  fill: { flex: 1, justifyContent: 'flex-end' },
  backdrop: { position: 'absolute', left: 0, right: 0, top: 0, bottom: 0, backgroundColor: theme.colors.backdrop },
  sheet: (bottom: number) => ({
    flex: 1,
    gap: theme.space(3),
    paddingTop: theme.space(3),
    paddingHorizontal: theme.page.side,
    paddingBottom: bottom,
    borderTopLeftRadius: theme.radius.lg,
    borderTopRightRadius: theme.radius.lg,
    backgroundColor: theme.colors.card,
  }),
  head: { flexDirection: 'row', alignItems: 'center' },
  title: { flex: 1 },
}));
