import MaterialCommunityIcons from 'react-native-vector-icons/MaterialCommunityIcons';
import { useUnistyles } from 'react-native-unistyles';
import type { ColorName } from '@core/theme/tokens';

interface Props {
  name: string;
  color?: ColorName;
  size?: 'icon' | 'iconSmall';
}

/** Decoration only: the control around it carries the label for screen readers. */
export function Icon({ name, color = 'text', size = 'icon' }: Props) {
  const { theme } = useUnistyles();
  return (
    <MaterialCommunityIcons
      name={name}
      size={theme.sizes[size]}
      color={theme.colors[color]}
      accessibilityElementsHidden
      importantForAccessibility="no"
    />
  );
}
