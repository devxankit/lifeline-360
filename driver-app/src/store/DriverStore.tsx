import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { Alert } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { authApi, localPhone } from '../api/auth';
import { loadSession, setSessionExpiredHandler } from '../api/client';
import { isoToDmy, partnerApi, type PartnerState } from '../api/partner';
import { connectLive, disconnectLive, driverApi, startLocation, stopLocation, STAGE_FOR_STATUS, toEmergencyRequest, toTripRecord, type ServerTrip } from '../api/dispatch';
import { errorText } from '../api/partner';
import {
  DriverProfile,
  EmergencyRequest,
  INITIAL_DOCUMENTS,
  INITIAL_DRIVER,
  KycDocument,
  SAMPLE_PAST_TRIPS,
  SAMPLE_TRANSACTIONS,
  TransactionRecord,
  TripRecord,
} from '../data/sampleData';

export type TripStage =
  | 'IDLE'
  | 'OFFERED'
  | 'ACCEPTED'
  | 'TO_PICKUP'
  | 'ARRIVED'
  | 'PATIENT_ON_BOARD'
  | 'TO_HOSPITAL'
  | 'REACHED'
  | 'COMPLETED';

/** The trip state machine: what each swipe moves the trip to. */
export function nextStage(stage: TripStage): TripStage {
  switch (stage) {
    case 'ACCEPTED':
      return 'TO_PICKUP';
    case 'TO_PICKUP':
      return 'ARRIVED';
    case 'ARRIVED':
      // "Patient on board" starts the drive to hospital straight away.
      return 'TO_HOSPITAL';
    case 'PATIENT_ON_BOARD':
      return 'TO_HOSPITAL';
    case 'TO_HOSPITAL':
      return 'REACHED';
    case 'REACHED':
      return 'COMPLETED';
    default:
      return stage;
  }
}

/** Driver keeps 80% of the fare; the rest is the platform commission (placeholder rate). */
export const DRIVER_SHARE = 0.8;
export const driverShareOf = (fare: number) => Math.round(fare * DRIVER_SHARE);

/** Splits a fare into the three lines shown on the trip summary; always sums to the fare. */
export function fareBreakdown(fare: number) {
  const base = Math.min(600, fare);
  const distance = Math.round((fare - base) * 0.65);
  return { base, distance, equipment: fare - base - distance };
}

interface ActiveTripState {
  stage: TripStage;
  request: EmergencyRequest | null;
  progress: number;
  paymentCollected: boolean;
  patientRating: number;
  startedAt?: number;
}

interface DriverSession {
  phone: string;
  isLoggedIn: boolean;
  isOnboarded: boolean;
  kycStatus: 'pending' | 'approved';
}

interface ShiftState {
  /** When the driver last went online; null while offline. */
  onlineSince: number | null;
  /** Online time banked from earlier stretches today. */
  bankedMs: number;
  day: string;
  offered: number;
  accepted: number;
}

interface DriverStoreContextType {
  hydrated: boolean;
  session: DriverSession;
  profile: DriverProfile;
  documents: KycDocument[];
  isOnline: boolean;
  incomingRequest: EmergencyRequest | null;
  activeTrip: ActiveTripState;
  trips: TripRecord[];
  transactions: TransactionRecord[];
  todayStats: {
    tripsCount: number;
    hoursOnline: string;
    earningsTotal: number;
    acceptanceRate: number;
  };
  loginPhone: (phone: string) => void;
  verifyOtp: (phone: string, otp: string) => Promise<{ isOnboarded: boolean; kycStatus: 'pending' | 'approved' }>;
  updateProfile: (details: Partial<DriverProfile>) => void;
  /** Server-side onboarding state (Phase 4): profile, document checklist, review status. */
  kyc: PartnerState | null;
  /** Re-reads KYC from the server; returns null if it couldn't. */
  refreshKyc: () => Promise<PartnerState | null>;
  /** Stores a KYC response from any partner API call. */
  applyKyc: (state: PartnerState) => void;
  /** Sends the application to the admin KYC queue. Throws ApiError if something is missing. */
  submitKyc: () => Promise<void>;
  /** Goes online/offline on the server (and starts/stops GPS). */
  toggleOnline: () => Promise<void>;
  acceptRequest: () => Promise<void>;
  declineRequest: (reason?: string) => void;
  advanceTripStage: () => Promise<void>;
  completeTrip: (cashCollected: boolean, rating: number) => Promise<void>;
  /** Re-reads online status, any offer and the active trip from the server. */
  syncDispatch: () => Promise<void>;
  logout: () => void;
}

const STORAGE_KEY = '@lifeline360_driver_store_v2';

const IDLE_TRIP: ActiveTripState = { stage: 'IDLE', request: null, progress: 0, paymentCollected: false, patientRating: 5 };
const FIRST_RUN_SESSION: DriverSession = { phone: '', isLoggedIn: false, isOnboarded: false, kycStatus: 'pending' };
const today = () => new Date().toDateString();
const freshShift = (): ShiftState => ({ onlineSince: null, bankedMs: 0, day: today(), offered: 0, accepted: 0 });

const DriverContext = createContext<DriverStoreContextType | null>(null);

export function DriverStoreProvider({ children }: { children: React.ReactNode }) {
  const [hydrated, setHydrated] = useState(false);
  const [session, setSession] = useState<DriverSession>(FIRST_RUN_SESSION);
  const [profile, setProfile] = useState<DriverProfile>(INITIAL_DRIVER);
  const [documents, setDocuments] = useState<KycDocument[]>(INITIAL_DOCUMENTS);
  const [kyc, setKyc] = useState<PartnerState | null>(null);
  const [shift, setShift] = useState<ShiftState>(freshShift);
  const [incomingRequest, setIncomingRequest] = useState<EmergencyRequest | null>(null);
  const [activeTrip, setActiveTrip] = useState<ActiveTripState>(IDLE_TRIP);
  const [trips, setTrips] = useState<TripRecord[]>(SAMPLE_PAST_TRIPS);
  const [transactions, setTransactions] = useState<TransactionRecord[]>(SAMPLE_TRANSACTIONS);
  const [, setTick] = useState(0);
  const isOnline = shift.onlineSince != null;

  // Load once; nothing is saved until this finishes, so defaults never overwrite stored data.
  useEffect(() => {
    Promise.all([AsyncStorage.getItem(STORAGE_KEY), loadSession()])
      .then(([raw, apiSession]) => {
        if (!raw) return;
        const p = JSON.parse(raw);
        // Signed in only while the server session exists.
        if (p.session) setSession(apiSession ? p.session : { ...p.session, isLoggedIn: false });
        if (p.profile) setProfile(p.profile);
        if (p.documents) setDocuments(p.documents);
        if (p.trips) setTrips(p.trips);
        if (p.transactions) setTransactions(p.transactions);
        if (p.activeTrip) setActiveTrip(p.activeTrip.stage === 'ACCEPTED' ? { ...p.activeTrip, stage: 'TO_PICKUP', progress: 0.05 } : p.activeTrip);
        if (p.shift) setShift(p.shift.day === today() ? p.shift : { ...freshShift(), onlineSince: p.shift.onlineSince ? Date.now() : null });
      })
      .catch(() => {})
      .finally(() => setHydrated(true));
  }, []);

  useEffect(() => {
    if (!hydrated) return;
    AsyncStorage.setItem(STORAGE_KEY, JSON.stringify({ session, profile, documents, trips, transactions, activeTrip, shift })).catch(() => {});
  }, [hydrated, session, profile, documents, trips, transactions, activeTrip, shift]);

  // Refresh the online-hours figure every minute while online.
  useEffect(() => {
    if (!isOnline) return;
    const t = setInterval(() => setTick((n) => n + 1), 60000);
    return () => clearInterval(t);
  }, [isOnline]);

  // Simulated vehicle movement while driving to the pickup or the hospital.
  useEffect(() => {
    if (activeTrip.stage !== 'TO_PICKUP' && activeTrip.stage !== 'TO_HOSPITAL') return;
    const interval = setInterval(() => {
      setActiveTrip((prev) => (prev.progress >= 1 ? prev : { ...prev, progress: Math.min(1, prev.progress + 0.08) }));
    }, 1000);
    return () => clearInterval(interval);
  }, [activeTrip.stage]);

  /** Server trip → the active-trip state the trip screens render. */
  const showTrip = useCallback((t: ServerTrip | null) => {
    if (!t || !(t.status in STAGE_FOR_STATUS)) {
      setActiveTrip((prev) => (prev.stage === 'IDLE' ? prev : IDLE_TRIP));
      return;
    }
    const stage = STAGE_FOR_STATUS[t.status as keyof typeof STAGE_FOR_STATUS];
    setActiveTrip((prev) => ({
      ...IDLE_TRIP,
      stage,
      request: toEmergencyRequest(t),
      progress: prev.request?.id === t.id && prev.stage === stage ? prev.progress : stage === 'REACHED' || stage === 'ARRIVED' ? 1 : 0.1,
      startedAt: prev.request?.id === t.id ? prev.startedAt : Date.now(),
    }));
  }, []);

  const loadTrips = useCallback(() => {
    driverApi.trips().then((list) => setTrips(list.map(toTripRecord))).catch(() => {});
  }, []);

  /** Server is the source of truth for online status, offers and the active trip (Phase 5). */
  const syncDispatch = useCallback(async () => {
    try {
      const s = await driverApi.state();
      setShift((sh) => {
        const base = sh.day === today() ? sh : freshShift();
        if (s.presence.online && !base.onlineSince) return { ...base, onlineSince: Date.parse(s.presence.onlineSince || '') || Date.now() };
        if (!s.presence.online && base.onlineSince) return { ...base, bankedMs: base.bankedMs + (Date.now() - base.onlineSince), onlineSince: null };
        return base;
      });
      setIncomingRequest(s.offer ? toEmergencyRequest(s.offer) : null);
      showTrip(s.trip);
      if (s.presence.online || s.trip) startLocation();
    } catch {
      // Offline or not approved yet — keep what we have.
    }
  }, [showTrip]);

  // Live connection while signed in and approved: offers arrive instantly.
  const live = hydrated && session.isLoggedIn && session.kycStatus === 'approved';
  useEffect(() => {
    if (!live) return;
    connectLive({
      connect: () => syncDispatch(),
      'offer:new': (o: ServerTrip) => {
        setIncomingRequest(toEmergencyRequest(o));
        setShift((s) => ({ ...s, offered: s.offered + 1 }));
      },
      'offer:expired': (o: { id: string }) => setIncomingRequest((r) => (r?.id === String(o.id) ? null : r)),
      'offer:withdrawn': (o: { id: string }) => setIncomingRequest((r) => (r?.id === String(o.id) ? null : r)),
      'trip:assigned': (t: ServerTrip) => {
        setIncomingRequest(null);
        showTrip(t);
      },
      'trip:cancelled': (o: { id: string; reason?: string }) => {
        setActiveTrip((prev) => {
          if (prev.request?.id !== String(o.id)) return prev;
          Alert.alert('Trip cancelled', o.reason ? `Cancelled: ${o.reason}` : 'This trip was cancelled by dispatch.');
          return IDLE_TRIP;
        });
        loadTrips();
      },
    });
    loadTrips();
    return () => {
      disconnectLive();
      stopLocation();
    };
  }, [live, syncDispatch, showTrip, loadTrips]);

  const todayTrips = trips.filter((t) => t.date.startsWith('Today'));
  const onlineMs = shift.bankedMs + (shift.onlineSince ? Date.now() - shift.onlineSince : 0);
  const mins = Math.floor(onlineMs / 60000);
  const todayStats = {
    tripsCount: todayTrips.length,
    hoursOnline: `${Math.floor(mins / 60)}h ${String(mins % 60).padStart(2, '0')}m`,
    earningsTotal: todayTrips.reduce((acc, t) => acc + t.driverShare, 0),
    acceptanceRate: shift.offered ? Math.round((shift.accepted / shift.offered) * 100) : 100,
  };

  const loginPhone = (phone: string) => setSession((s) => ({ ...s, phone }));

  /**
   * Server KYC → the fields the rest of the app already reads: session.kycStatus
   * (approved or not), isOnboarded (application sent), documents, and profile.
   */
  const applyKyc = useCallback((state: PartnerState) => {
    const p = state.partner;
    const v = p.details?.vehicle || {};
    setKyc(state);
    setSession((s) => ({ ...s, isOnboarded: p.status !== 'draft', kycStatus: p.status === 'approved' ? 'approved' : 'pending' }));
    setDocuments(
      state.documents.map((d) => ({
        id: d.type,
        title: d.title,
        description: d.description,
        status: d.state === 'expired' ? 'missing' : d.state,
        expiryDate: isoToDmy(d.document?.expiryDate) || undefined,
        rejectionReason: d.state === 'expired' ? 'Expired — upload a valid one' : d.document?.rejectionReason || undefined,
      })),
    );
    setProfile((pr) => ({
      ...pr,
      ...(p.displayName ? { name: p.displayName } : {}),
      ...(p.details?.email !== undefined ? { email: p.details.email } : {}),
      ...(p.details?.experienceYears !== undefined ? { experienceYears: p.details.experienceYears } : {}),
      ...(v.type ? { vehicleType: String(v.type).toUpperCase() as DriverProfile['vehicleType'] } : {}),
      ...(v.plate ? { vehiclePlate: v.plate } : {}),
      ...(v.model ? { vehicleModel: v.model } : {}),
      ...(v.equipment ? { equipment: v.equipment } : {}),
    }));
  }, []);

  const refreshKyc = useCallback(async () => {
    try {
      const state = await partnerApi.me();
      applyKyc(state);
      return state;
    } catch {
      return null;
    }
  }, [applyKyc]);

  // Keep KYC in step with the server whenever the app opens signed in.
  useEffect(() => {
    if (hydrated && session.isLoggedIn) refreshKyc();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [hydrated, session.isLoggedIn]);

  /** Checks the code with the server, then signs in. Throws ApiError on a wrong/expired code. */
  const verifyOtp = async (phone: string, otp: string) => {
    const { user } = await authApi.verifyOtp(phone, otp);
    const samePerson = session.phone === localPhone(user.phone);
    // A different person on this phone starts fresh.
    setSession((s) => (samePerson ? { ...s, isLoggedIn: true } : { ...FIRST_RUN_SESSION, phone: localPhone(user.phone), isLoggedIn: true }));
    setProfile((p) => ({ ...(samePerson ? p : INITIAL_DRIVER), phone: localPhone(user.phone), ...(user.name ? { name: user.name } : {}) }));
    if (!samePerson) setDocuments(INITIAL_DOCUMENTS);
    // Where to go next comes from the server (KYC is reviewed in the admin panel).
    const state = await partnerApi.me();
    applyKyc(state);
    return { isOnboarded: state.partner.status !== 'draft', kycStatus: state.partner.status === 'approved' ? ('approved' as const) : ('pending' as const) };
  };

  // Session revoked on the server (blocked, signed out everywhere).
  useEffect(() => setSessionExpiredHandler(() => setSession((s) => ({ ...s, isLoggedIn: false }))), []);

  const updateProfile = (details: Partial<DriverProfile>) => setProfile((p) => ({ ...p, ...details }));

  const submitKyc = async () => {
    applyKyc(await partnerApi.submit());
  };

  const toggleOnline = async () => {
    if (activeTrip.stage !== 'IDLE') return; // cannot go offline during an emergency trip
    const goingOnline = !isOnline;
    try {
      if (goingOnline && !(await startLocation())) {
        Alert.alert('Location needed', 'Allow location access so emergencies near you can reach you.');
        return;
      }
      await driverApi.setOnline(goingOnline);
      if (!goingOnline) stopLocation();
      setShift((s) => {
        const base = s.day === today() ? s : freshShift();
        return goingOnline
          ? { ...base, onlineSince: base.onlineSince ?? Date.now() }
          : base.onlineSince
            ? { ...base, bankedMs: base.bankedMs + (Date.now() - base.onlineSince), onlineSince: null }
            : base;
      });
      if (!goingOnline) setIncomingRequest(null);
    } catch (e) {
      if (goingOnline) stopLocation();
      Alert.alert(goingOnline ? 'Could not go online' : 'Could not go offline', errorText(e));
    }
  };

  const acceptRequest = async () => {
    if (!incomingRequest) return;
    const id = incomingRequest.id;
    try {
      const trip = await driverApi.accept(id);
      setIncomingRequest(null);
      showTrip(trip);
      setShift((s) => ({ ...s, accepted: s.accepted + 1 }));
    } catch (e) {
      setIncomingRequest(null);
      Alert.alert('Request no longer available', errorText(e));
    }
  };

  const declineRequest = (reason?: string) => {
    const id = incomingRequest?.id;
    setIncomingRequest(null);
    // The server also times offers out on its own, so a failure here is harmless.
    if (id) driverApi.decline(id, reason).catch(() => {});
  };

  const advanceTripStage = async () => {
    const id = activeTrip.request?.id;
    if (!id || activeTrip.stage === 'REACHED') return; // REACHED → COMPLETED goes through completeTrip
    try {
      showTrip(await driverApi.advance(id));
    } catch (e) {
      Alert.alert('Could not update the trip', errorText(e));
      syncDispatch();
    }
  };

  const completeTrip = async (cashCollected: boolean, rating: number) => {
    const req = activeTrip.request;
    if (!req) return;
    let done: ServerTrip;
    try {
      done = await driverApi.advance(req.id, cashCollected);
    } catch (e) {
      Alert.alert('Could not close the trip', errorText(e));
      return;
    }
    const share = done.fare?.driverShare ?? driverShareOf(req.estimatedFare);
    const time = new Date().toLocaleTimeString('en-IN', { hour: 'numeric', minute: '2-digit' });
    setTrips((prev) => [toTripRecord(done), ...prev.filter((t) => t.id !== done.id)]);
    // Earnings ledger stays on the phone until payouts arrive (Phase 6).
    setTransactions((prev) => [
      {
        id: 'tx_' + Date.now(),
        tripId: req.bookingCode,
        title: `Emergency trip fare (${req.bookingCode})`,
        date: `Today, ${time}`,
        amount: share,
        type: 'trip_credit',
        status: 'settled',
      },
      ...prev,
    ]);
    setActiveTrip({ ...IDLE_TRIP, patientRating: rating });
    loadTrips();
  };

  const logout = () => {
    if (isOnline) driverApi.setOnline(false).catch(() => {});
    disconnectLive();
    stopLocation();
    authApi.logout();
    setSession(FIRST_RUN_SESSION);
    setShift(freshShift());
    setIncomingRequest(null);
    setActiveTrip(IDLE_TRIP);
    setProfile(INITIAL_DRIVER);
    setDocuments(INITIAL_DOCUMENTS);
    setKyc(null);
    setTrips(SAMPLE_PAST_TRIPS);
    setTransactions(SAMPLE_TRANSACTIONS);
  };

  const value: DriverStoreContextType = {
    hydrated,
    session,
    profile,
    documents,
    isOnline,
    incomingRequest,
    activeTrip,
    trips,
    transactions,
    todayStats,
    loginPhone,
    verifyOtp,
    updateProfile,
    kyc,
    refreshKyc,
    applyKyc,
    submitKyc,
    toggleOnline,
    syncDispatch,
    acceptRequest,
    declineRequest,
    advanceTripStage,
    completeTrip,
    logout,
  };

  return <DriverContext.Provider value={value}>{children}</DriverContext.Provider>;
}

export function useDriverStore() {
  const ctx = useContext(DriverContext);
  if (!ctx) throw new Error('useDriverStore must be used within DriverStoreProvider');
  return ctx;
}
