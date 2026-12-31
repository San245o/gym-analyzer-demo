module.exports = {
  preset: 'react-native',
  roots: ['<rootDir>/jest'],
  setupFiles: ['react-native-gesture-handler/jestSetup', '<rootDir>/jest/setup.js'],
  transformIgnorePatterns: ['node_modules/(?!(@react-native|react-native|react-native-.*|@react-navigation)/)'],
};
