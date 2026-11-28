/** Native modules that can't run under Jest get simple stand-ins here. */
jest.mock('react-native-image-picker', () => ({
  launchCamera: jest.fn(async () => ({ didCancel: true })),
  launchImageLibrary: jest.fn(async () => ({ didCancel: true })),
}));
jest.mock('@react-native-community/geolocation', () => ({
  watchPosition: jest.fn(() => 1),
  clearWatch: jest.fn(),
  getCurrentPosition: jest.fn(),
}));
jest.mock('socket.io-client', () => ({
  io: jest.fn(() => ({ on: jest.fn(), emit: jest.fn(), removeAllListeners: jest.fn(), disconnect: jest.fn(), connected: false })),
}));
