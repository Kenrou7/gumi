// Safe-area insets need a native measurement; the library ships a mock with zero insets.
jest.mock(
  'react-native-safe-area-context',
  () => require('react-native-safe-area-context/jest/mock').default,
);

// AsyncStorage's native module doesn't exist under Jest; the library ships an in-memory mock.
jest.mock('@react-native-async-storage/async-storage', () =>
  require('@react-native-async-storage/async-storage/jest/async-storage-mock'),
);

// Jest has no dynamic `import()`: the lazily loaded cancel icon is required directly instead.
jest.mock('@/ui/loadCancelBookingIcon', () => ({
  loadCancelBookingIcon: () =>
    Promise.resolve({ default: require('@/ui/CancelBookingIcon').CancelBookingIcon }),
}));
