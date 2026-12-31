module.exports = {
  presets: ['module:@react-native/babel-preset'],
  plugins: [
    [
      'module-resolver',
      {
        cwd: 'babelrc',
        extensions: ['.android.js', '.js', '.ts', '.tsx', '.json'],
        alias: {
          '@core': './src/core',
          '@shared': './src/shared',
          '@screens': './src/screens',
          '@viewmodels': './src/viewmodels',
          '@navigation': './src/navigation',
        },
      },
    ],
    // Unistyles must come before the worklets plugin, and the worklets plugin must be last.
    ['react-native-unistyles/plugin', { root: 'src' }],
    'react-native-worklets/plugin',
  ],
};
