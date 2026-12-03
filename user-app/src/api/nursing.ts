import { api } from './client';
import type { LatLng } from './ambulance';

/**
 * Nursing & caretaker bookings (/api/v1/app/nursing, Phase 8). The request goes
 * to your chosen caretaker first (if free), then the nearest available one.
 * At the end of the shift you give the caretaker the 4-digit code shown in the app.
 */

export type NursingStatus = 'searching' | 'requested' | 'accepted' | 'on_the_way' | 'in_progress' | 'completed' | 'cancelled' | 'no_caretaker';

export type NursingBooking = {
  id: string;
  code: string;
  status: NursingStatus;
  service: { code: string; name: string };
  /** Why no caretaker was found (status no_caretaker). */
  noMatchReason?: string;
  package: { code: string; label: string; price: number };
  hours: number;
  days: number;
  startAt: string;
  endAt: string;
  patient: { name: string; age?: number; gender?: string; relation?: string; condition?: string };
  careNotes: string[];
  paymentMethod: 'cash' | 'online';
  amount: number;
  payment: { status: 'due' | 'paid'; method?: 'online' | 'cash'; amount?: number } | null;
  caretaker: { name?: string; title?: string } | null;
  tasks: { id: string; label: string; time: string; done: boolean; doneAt?: string }[];
  shiftNotes: string;
  checkedInAt?: string;
  completedAt?: string;
  completionOtp?: string;
  rating: { stars: number; text: string } | null;
  cancelReason?: string;
  createdAt: string;
};

export type Caretaker = { id: string; name: string; title: string; experienceYears: number; languages: string[]; available: boolean; rating: number | null; reviews: number };

export const nursingApi = {
  caretakers: (service: string) => api<{ data: Caretaker[] }>('GET', `/app/nursing/caretakers?service=${encodeURIComponent(service)}`).then((r) => r.data),
  create: (body: {
    service: string;
    package: string;
    startAt: string;
    caretakerId?: string;
    patient: { name: string; age?: number; gender?: string; relation?: string; condition?: string };
    notes?: string;
    address: { label?: string; line: string; area?: string; city: string; pincode?: string; location?: LatLng };
    paymentMethod: 'cash' | 'online';
  }) => api<{ data: NursingBooking }>('POST', '/app/nursing/bookings', body).then((r) => r.data),
  list: () => api<{ data: NursingBooking[] }>('GET', '/app/nursing/bookings').then((r) => r.data),
  get: (id: string) => api<{ data: NursingBooking }>('GET', `/app/nursing/bookings/${id}`).then((r) => r.data),
  cancel: (id: string, reason = '') => api<{ data: NursingBooking }>('POST', `/app/nursing/bookings/${id}/cancel`, { reason }).then((r) => r.data),
  retry: (id: string) => api<{ data: NursingBooking }>('POST', `/app/nursing/bookings/${id}/retry`).then((r) => r.data),
  rate: (id: string, stars: number, text?: string) => api<{ data: NursingBooking }>('POST', `/app/nursing/bookings/${id}/rate`, { stars, text }).then((r) => r.data),
};

export const NURSING_STEP: Record<NursingStatus, { title: string; badge: string; step: number }> = {
  searching: { title: 'Finding a caretaker', badge: 'Confirmed', step: 0 },
  requested: { title: 'Waiting for the caretaker to confirm', badge: 'Confirmed', step: 0 },
  accepted: { title: 'Caretaker confirmed', badge: 'Confirmed', step: 1 },
  on_the_way: { title: 'Caretaker on the way', badge: 'On the way', step: 2 },
  in_progress: { title: 'Care in progress', badge: 'In progress', step: 3 },
  completed: { title: 'Shift complete', badge: 'Completed', step: 4 },
  cancelled: { title: 'Booking cancelled', badge: 'Cancelled', step: -1 },
  no_caretaker: { title: 'No caretaker available', badge: 'Action needed', step: -1 },
};
