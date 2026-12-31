import { StyleSheet } from 'react-native-unistyles';
import { darkTheme, lightTheme } from './tokens';

const themes = { light: lightTheme, dark: darkTheme };

type AppThemes = typeof themes;

declare module 'react-native-unistyles' {
  export interface UnistylesThemes extends AppThemes {}
}

// Follows the light or dark setting of the phone.
StyleSheet.configure({ themes, settings: { adaptiveThemes: true } });
