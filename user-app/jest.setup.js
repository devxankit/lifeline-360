/** Native modules that can't run under Jest get simple stand-ins here. */
jest.mock('@react-native-community/geolocation', () => ({
  watchPosition: jest.fn(() => 1),
  clearWatch: jest.fn(),
  getCurrentPosition: jest.fn((ok, fail) => fail?.({ code: 1, message: 'test' })),
}));
jest.mock('socket.io-client', () => ({
  io: jest.fn(() => ({ on: jest.fn(), emit: jest.fn(), removeAllListeners: jest.fn(), disconnect: jest.fn(), connected: false })),
}));
jest.mock('react-native-razorpay', () => ({ open: jest.fn(async () => ({ razorpay_payment_id: 'pay_test', razorpay_signature: 'sig' })) }));
