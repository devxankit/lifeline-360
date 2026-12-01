/**
 * Where the Lifeline 360 backend runs: VITE_API_URL (see frontend/.env),
 * '/api/v1' by default.
 */
export { API_URL } from '@/modules/app-kit/config';

/** Which app this is, so the backend gives the right role on sign-in. */
export const CLIENT_APP = 'partner' as const;
