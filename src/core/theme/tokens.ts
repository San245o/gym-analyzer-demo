/** Every colour, size and font of the app. Screens never write their own. */

/** `alpha('#4ABEF9', 0.1)` gives the light tint behind badges and selected rows. */
export const alpha = (hex: string, opacity: number) => {
  const n = parseInt(hex.slice(1), 16);
  return `rgba(${n >> 16}, ${(n >> 8) & 255}, ${n & 255}, ${opacity})`;
};

const shared = {
  primaryText: '#FFFFFF',
  success: '#28A745',
  warning: '#FFC107',
  error: '#DC3545',
  info: '#17A2B8',
  darkBlue: '#2EAEEA',
  teal: '#136682',
  slate: '#4D616C',
  backdrop: 'rgba(0, 0, 0, 0.4)',
  shadow: '#000000',
  transparent: 'transparent',
};

export const lightColors = {
  ...shared,
  canvas: '#FFFFFF',
  card: '#FFFFFF',
  cardBorder: '#E0E0E5',
  header: '#FFFFFF',
  surface: '#FFFFFF',
  surfaceAlt: '#ECECF0',
  primary: '#4ABEF9',
  text: '#111111',
  textSecondary: '#636366',
  textDisabled: '#CED4DA',
  border: '#E5E5EA',
  divider: '#ECECF0',
};

export const darkColors: typeof lightColors = {
  ...shared,
  canvas: '#000000',
  card: '#1C1C1E',
  cardBorder: '#38383A',
  header: '#343A40',
  surface: '#343A40',
  surfaceAlt: '#495057',
  primary: '#7CD3FB',
  text: '#FFFFFF',
  textSecondary: '#CED4DA',
  textDisabled: '#6C757D',
  border: '#495057',
  divider: '#343A40',
};

export type ColorName = keyof typeof lightColors;

/** The weight is chosen by font file. `fontWeight` is never used. */
export const fonts = {
  light: 'SpaceGrotesk-Light',
  regular: 'SpaceGrotesk-Regular',
  medium: 'SpaceGrotesk-Medium',
  semiBold: 'SpaceGrotesk-SemiBold',
  bold: 'SpaceGrotesk-Bold',
} as const;

const type = (fontSize: number, fontFamily: string, lineHeight: number, letterSpacing = 0) => ({
  fontSize,
  fontFamily,
  lineHeight,
  letterSpacing,
});

export const typography = {
  h1: type(36, fonts.bold, 42),
  h2: type(30, fonts.bold, 36),
  h3: type(24, fonts.semiBold, 30),
  h4: type(20, fonts.semiBold, 26),
  large: type(17, fonts.regular, 25),
  body: type(15, fonts.regular, 22),
  bodyMedium: type(15, fonts.medium, 22),
  label: type(13, fonts.medium, 18),
  caption: type(11, fonts.regular, 15),
  /** Small uppercase label above a title. */
  overline: type(11, fonts.medium, 15, 1.2),
  cardTitle: type(15, fonts.semiBold, 20, 0.5),
  badge: type(11, fonts.medium, 14, 0.6),
  header: type(13, fonts.bold, 18, 0.5),
  button: type(15, fonts.medium, 20),
  buttonLarge: type(18, fonts.medium, 24),
} as const;

export type TypeName = keyof typeof typography;

/** Multiples of 4: `space(5)` is 20. */
export const space = (steps: number) => steps * 4;

export const page = { side: 20, top: 16, bottom: 24 } as const;

export const radius = { xs: 4, sm: 8, md: 12, lg: 16, xl: 24, full: 999 } as const;

export const sizes = {
  touch: 44,
  header: 48,
  optionRow: 52,
  textBox: 120,
  iconTile: 52,
  icon: 24,
  iconSmall: 18,
  strip: 4,
  progress: 4,
  buttonBorder: 1.5,
  line: 1,
  thumb: 72,
  /** Share of the screen height. */
  sheet: '85%',
  stage: '46%',
} as const;

export const motion = { rise: 18, duration: 380, stagger: 60 } as const;

const cardShadow = {
  shadowColor: shared.shadow,
  shadowOffset: { width: 0, height: 1 },
  shadowOpacity: 0.08,
  shadowRadius: 2,
  elevation: 1,
};

const common = { type: typography, fonts, space, page, radius, sizes, motion, cardShadow };

export const lightTheme = { ...common, dark: false, colors: lightColors };
export const darkTheme: typeof lightTheme = { ...common, dark: true, colors: darkColors };
export type Theme = typeof lightTheme;
