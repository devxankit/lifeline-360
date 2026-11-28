import { Platform } from 'react-native';

/**
 * Where the Lifeline 360 backend runs. Local development only for now.
 *
 * - Android emulator: 10.0.2.2 is the emulator's alias for this computer.
 * - iOS simulator: localhost works directly.
 * - A real phone on the same Wi-Fi: set DEVICE_HOST to this computer's LAN IP
 *   (macOS: `ipconfig getifaddr en0`), e.g. '192.168.1.20'.
 */
const DEVICE_HOST = '';
const PORT = 5000;

const host = DEVICE_HOST || (Platform.OS === 'android' ? '10.0.2.2' : 'localhost');

export const API_URL = `http://${host}:${PORT}/api/v1`;

/** Which app this is, so the backend gives the right role on sign-in. */
export const CLIENT_APP = 'partner' as const;
