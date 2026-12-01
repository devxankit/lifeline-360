/** Native modules that can't run under Jest get simple stand-ins here. */
jest.mock('react-native-image-picker', () => ({
  launchCamera: jest.fn(async () => ({ didCancel: true })),
  launchImageLibrary: jest.fn(async () => ({ didCancel: true })),
}));
jest.mock('@react-native-community/geolocation', () => ({
  getCurrentPosition: jest.fn((ok, fail) => fail?.({ code: 1, message: 'test' })),
}));
