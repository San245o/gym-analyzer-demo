module.exports = {
  root: true,
  extends: '@react-native',
  ignorePatterns: ['node_modules/', 'dist/', 'android/', 'apk/', '.talktofit/', 'player/src/talktofit/'],
  rules: {
    'react-native/no-inline-styles': 'error',
    'react/react-in-jsx-scope': 'off',
    'no-bitwise': 'off',
  },
  overrides: [
    { files: ['server/**', 'player/**', 'data/**'], env: { node: true, browser: true, jest: false } },
    // Screens and components take every colour from the theme.
    {
      files: ['src/screens/**', 'src/shared/**', 'src/navigation/**'],
      rules: {
        'no-restricted-syntax': [
          'error',
          { selector: 'Literal[value=/^#[0-9a-fA-F]{3,8}$/]', message: 'Take colours from the theme.' },
          { selector: 'Property[key.name="fontWeight"]', message: 'Choose the weight by font file.' },
        ],
      },
    },
  ],
};
