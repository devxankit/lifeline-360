/**
 * The server's onboarding state (GET /api/v1/partner/me) drives the app's
 * session, profile and document list (store/PartnerStore.tsx → kycFromServer).
 */
import { initialState, kycFromServer, sessionFromServer } from '../src/store/PartnerStore';
import { homeRouteFor } from '../src/navigation/routes';
import type { PartnerState as ServerKyc } from '../src/api/partner';

jest.mock('@react-native-async-storage/async-storage', () => require('@react-native-async-storage/async-storage/jest/async-storage-mock'));

const NOW = new Date(2026, 10, 28, 10, 0, 0).getTime();

function server(status: ServerKyc['partner']['status'], docState: 'missing' | 'pending' | 'approved' | 'rejected' | 'expired' = 'pending'): ServerKyc {
  return {
    partner: {
      id: 'p1',
      role: 'vendor',
      status,
      displayName: 'Sri Sai Medicals',
      city: 'Bengaluru',
      area: 'Domlur',
      details: { ownerName: 'Ravi', address: '12 Main Rd', pincode: '560071', opensAt: '08:00', closesAt: '22:00', deliveryRadiusKm: 4 },
      profileCompleted: true,
      bank: { holder: '', bankName: '', ifsc: '', last4: '' },
      rejectionReason: status === 'rejected' ? 'Drug licence: blurry' : '',
    },
    documents: [
      {
        type: 'dl',
        title: 'Drug licence',
        description: 'Retail drug licence',
        numberLabel: 'Licence number',
        needsExpiry: true,
        required: true,
        state: docState,
        document:
          docState === 'missing'
            ? null
            : { id: 'd1', number: 'KA-123', expiryDate: '2030-01-31', fileId: 'f1', status: docState === 'expired' ? 'approved' : docState, rejectionReason: docState === 'rejected' ? 'blurry' : '', uploadedAt: new Date(NOW).toISOString() },
      },
    ],
    blockers: [],
  };
}

test('maps a draft vendor to the documents step with server profile and documents', () => {
  const s = kycFromServer(initialState(NOW), server('draft', 'missing'), NOW);
  expect(s.session.role).toBe('vendor');
  expect(s.session.kycStatus).toBe('missing');
  expect(s.vendorProfile.storeName).toBe('Sri Sai Medicals');
  expect(s.vendorProfile.deliveryRadiusKm).toBe(4);
  expect(s.documents.vendor).toEqual([expect.objectContaining({ id: 'dl', status: 'missing', numberLabel: 'Licence number' })]);
  expect(homeRouteFor({ ...s.session, isLoggedIn: true })).toBe('KycDocuments');
});

test('uploaded documents show their number and DD/MM/YYYY expiry', () => {
  const s = kycFromServer(initialState(NOW), server('pending'), NOW);
  expect(s.documents.vendor[0]).toMatchObject({ status: 'pending', docNumber: 'KA-123', expiryDate: '31/01/2030' });
  expect(homeRouteFor({ ...s.session, isLoggedIn: true })).toBe('KycPending');
});

test('sent back and expired documents count as needing a re-upload', () => {
  expect(kycFromServer(initialState(NOW), server('rejected', 'rejected'), NOW).session.kycStatus).toBe('rejected');
  expect(kycFromServer(initialState(NOW), server('pending', 'expired'), NOW).documents.vendor[0].status).toBe('rejected');
});

test('first approval runs the existing approval step once', () => {
  const s = kycFromServer(initialState(NOW), server('approved', 'approved'), NOW);
  expect(s.session.kycStatus).toBe('approved');
  expect(s.approvedAt).toBe(NOW);
  expect(s.notifications.filter((n) => n.title === 'Account verified')).toHaveLength(1);
  const again = kycFromServer(s, server('approved', 'approved'), NOW + 1000);
  expect(again.notifications.filter((n) => n.title === 'Account verified')).toHaveLength(1);
  expect(homeRouteFor({ ...again.session, isLoggedIn: true })).toBe('VendorTabs');
});

test('a suspended partner is taken off the working tabs', () => {
  const approved = kycFromServer(initialState(NOW), server('approved', 'approved'), NOW);
  const session = sessionFromServer({ ...approved.session, isLoggedIn: true }, server('suspended', 'approved'));
  expect(session.kycStatus).toBe('rejected');
  expect(homeRouteFor(session)).not.toBe('VendorTabs');
});
