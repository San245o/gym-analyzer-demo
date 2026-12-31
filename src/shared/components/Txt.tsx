import type { ReactNode } from 'react';
import { Text, type TextProps } from 'react-native';
import { StyleSheet } from 'react-native-unistyles';
import type { ColorName, TypeName } from '@core/theme/tokens';

interface Props extends TextProps {
  variant?: TypeName;
  color?: ColorName;
  center?: boolean;
  upper?: boolean;
  children: ReactNode;
}

export function Txt({ variant = 'body', color = 'text', center, upper, style, ...rest }: Props) {
  return <Text {...rest} style={[styles.text(variant, color, Boolean(center), Boolean(upper)), style]} />;
}

const styles = StyleSheet.create(theme => ({
  text: (variant: TypeName, color: ColorName, center: boolean, upper: boolean) => ({
    ...theme.type[variant],
    color: theme.colors[color],
    textAlign: center ? 'center' : 'left',
    textTransform: upper ? 'uppercase' : 'none',
    includeFontPadding: false,
  }),
}));
