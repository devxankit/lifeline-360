import type { PartnerState } from '../api/partner';

/**
 * Where a driver who is still registering lands after sign-in: the first
 * unfinished step, with the earlier steps underneath so Back walks through
 * them. The top screen gets `resumed` when something was already saved.
 */
export function registrationStack(state: PartnerState | null) {
  const p = state?.partner;
  const routes: { name: string; params?: { resumed: boolean } }[] = [{ name: 'DriverDetails' }];
  if (p?.profileCompleted) routes.push({ name: 'VehicleDetails' });
  if (p?.profileCompleted && p.details?.vehicle?.plate) routes.push({ name: 'DocumentList' });
  const resumed = Boolean(p?.profileCompleted);
  routes[routes.length - 1] = { ...routes[routes.length - 1], params: { resumed } };
  return { index: routes.length - 1, routes };
}
