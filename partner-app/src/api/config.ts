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

/**
 * The live API for release builds (Phase 11), e.g. 'https://api.lifeline360.in/api/v1'.
 * Must be https — Android release builds block plain http. While it's empty,
 * every build talks to the local development server above.
 */
const PRODUCTION_API_URL = '';

const LOCAL_API_URL = `http://${host}:${PORT}/api/v1`;
export const API_URL = !__DEV__ && PRODUCTION_API_URL ? PRODUCTION_API_URL : LOCAL_API_URL;

/** Which app this is, so the backend gives the right role on sign-in. */
export const CLIENT_APP = 'partner' as const;
