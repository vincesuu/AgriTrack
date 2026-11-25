module.exports = {
  preset: '@react-native/jest-preset',
  transformIgnorePatterns: [
    'node_modules/(?!((jest-)?react-native|@react-native|@react-native-async-storage|@react-navigation|react-native-css-interop|react-native-safe-area-context|react-native-screens|react-native-url-polyfill)/)',
  ],
  moduleNameMapper: {
    '^@react-native-async-storage/async-storage$':
      '<rootDir>/__mocks__/asyncStorage.ts',
    '^lucide-react-native$': '<rootDir>/__mocks__/lucideReactNative.tsx',
    '^lucide-react-native/icons/[^/]+$': '<rootDir>/__mocks__/lucideIcon.ts',
    '^react-native-maps$': '<rootDir>/__mocks__/reactNativeMaps.js',
    '\\.css$': '<rootDir>/__mocks__/styleMock.js',
  },
};
