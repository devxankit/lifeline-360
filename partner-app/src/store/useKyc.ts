import { useCallback } from 'react';
import { partnerApi, type PartnerState as ServerKyc } from '../api/partner';
import { usePartnerStore } from './PartnerStore';

/** Server onboarding state + helpers to refresh it or store a response from any partner call. */
export function useKyc() {
  const { kyc, dispatch } = usePartnerStore();

  const apply = useCallback((state: ServerKyc) => dispatch({ type: 'KYC_SYNC', kyc: state, now: Date.now() }), [dispatch]);

  /** Re-reads from the server; resolves null (and keeps the saved copy) if it can't. */
  const refresh = useCallback(async () => {
    try {
      const state = await partnerApi.me();
      apply(state);
      return state;
    } catch {
      return null;
    }
  }, [apply]);

  return { kyc: kyc ?? null, apply, refresh };
}
