/* eslint-env jest */
import 'react-native-unistyles/mocks';

jest.mock('react-native-worklets', () => require('react-native-worklets/src/mock'));
// The library's own mock has no useReducedMotion.
jest.mock('react-native-reanimated', () =>
  Object.assign(require('react-native-reanimated/mock'), { useReducedMotion: () => true }),
);
jest.mock('react-native-mmkv', () => {
  const data = new Map();
  return {
    createMMKV: () => ({
      getString: key => data.get(key),
      set: (key, value) => data.set(key, value),
      remove: key => data.delete(key),
    }),
  };
});
jest.mock('react-native-image-picker', () => ({ launchCamera: jest.fn(), launchImageLibrary: jest.fn() }));
jest.mock('react-native-safe-area-context', () => require('react-native-safe-area-context/jest/mock').default);
jest.mock('react-native-webview', () => {
  const { createElement, forwardRef, useImperativeHandle } = require('react');
  const { View } = require('react-native');
  const sent = [];
  const WebView = forwardRef((props, ref) => {
    useImperativeHandle(ref, () => ({ injectJavaScript: script => sent.push(script) }));
    return createElement(View, { ...props, testID: 'webview' });
  });
  return { WebView, sent };
});

require('../src/core/theme/unistyles');
