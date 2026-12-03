import React, { useCallback, useEffect, useState } from 'react';
import { Image, KeyboardAvoidingView, Pressable, RefreshControl, ScrollView, View } from 'react-native';
import { useFocusEffect, useNavigation, useRoute } from '@react-navigation/native';
import { AlertTriangle, CheckCircle2, ChevronRight, Clock3, FileText, ShieldCheck } from 'lucide-react-native';
import { AppBar, Badge, BottomBar, Button, Chip, Field, T, colors, radius } from '../../ui';
import { usePartnerStore } from '../../store/PartnerStore';
import { useKyc } from '../../store/useKyc';
import { roleTint } from '../../components/partner';
import { CaptureTile } from '../../components/partner';
import { dmyToIso, errorText, partnerApi, pickDocumentPhoto, type PickedFile } from '../../api/partner';
import { currentLocation } from '../../api/caretaker';
import { ApiError } from '../../api/client';
import { authApi } from '../../api/auth';

/* ------------------------------------------------------------ Basic details */

const LANGS = ['Kannada', 'Hindi', 'English', 'Tamil', 'Telugu', 'Malayalam'];

/** Server field errors → the input they belong to (details.ownerName → ownerName). */
const fieldErr = (errors: Record<string, string>, key: string) => errors[key] ?? errors[`details.${key}`];

/** Top of each registration step: what happens next, and that progress is kept. */
function RegistrationNote({ title, text }: { title: string; text: string }) {
  return (
    <View style={{ backgroundColor: colors.tealTint, borderColor: colors.tealLine, borderWidth: 1, borderRadius: radius.lg, padding: 12, marginBottom: 2 }}>
      <T w="bold" size={13} color={colors.tealDeep}>
        {title}
      </T>
      <T size={12} color={colors.tealDeep} lh={17} style={{ marginTop: 3 }}>
        {text}
      </T>
    </View>
  );
}

export function BasicDetailsScreen() {
  const nav = useNavigation<any>();
  const { session, dispatch, vendorProfile: v, caretakerProfile: c } = usePartnerStore();
  const { kyc, apply } = useKyc();
  // Step 1 is opened with reset() after sign-in, so there is no screen to go back to: Back signs out and returns to login.
  const signOut = () => {
    authApi.logout();
    dispatch({ type: 'LOGOUT', now: Date.now() });
    nav.reset({ index: 0, routes: [{ name: 'Login' }] });
  };
  const isVendor = session.role === 'vendor';
  const filled = kyc?.partner.profileCompleted;

  const [storeName, setStoreName] = useState(filled ? v.storeName : '');
  const [owner, setOwner] = useState(filled ? v.ownerName : '');
  const [address, setAddress] = useState(filled ? v.address : '');
  const [area, setArea] = useState(filled ? v.area : '');
  const [city, setCity] = useState(filled ? (isVendor ? v.city : c.city) : '');
  const [pincode, setPincode] = useState(filled ? v.pincode : '');
  const [pharmacist, setPharmacist] = useState(filled ? v.pharmacistName : '');

  const [name, setName] = useState(filled ? c.fullName : '');
  const [title, setTitle] = useState(filled ? c.title : '');
  const [exp, setExp] = useState(filled ? String(c.experienceYears) : '');
  const [langs, setLangs] = useState<string[]>(filled ? c.languages : []);
  const [cArea, setCArea] = useState(filled ? c.area : '');

  const [errors, setErrors] = useState<Record<string, string>>({});
  const [message, setMessage] = useState('');
  const [busy, setBusy] = useState(false);

  const valid = isVendor
    ? storeName.trim() && owner.trim() && address.trim() && /^\d{6}$/.test(pincode) && city.trim() && area.trim()
    : name.trim() && title.trim() && langs.length > 0 && cArea.trim() && city.trim();

  const save = async () => {
    if (!valid) return;
    setBusy(true);
    setErrors({});
    setMessage('');
    try {
      const details = kyc?.partner.details ?? {};
      const location = details.location ?? (await currentLocation());
      apply(
        await partnerApi.updateProfile(
          isVendor
            ? {
                displayName: storeName.trim(),
                city: city.trim(),
                area: area.trim(),
                details: { ...details, ownerName: owner.trim(), pharmacistName: pharmacist.trim(), address: address.trim(), pincode, ...(location ? { location } : {}) },
              }
            : {
                displayName: name.trim(),
                city: city.trim(),
                area: cArea.trim(),
                details: { ...details, title: title.trim(), experienceYears: Number(exp) || 0, languages: langs, ...(location ? { location } : {}) },
              },
        ),
      );
      nav.navigate('KycDocuments');
    } catch (e) {
      const err = e as ApiError;
      setErrors(err.fieldErrors || {});
      setMessage(err.fieldErrors ? 'Please check the highlighted fields.' : err.message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <KeyboardAvoidingView behavior="padding" style={{ flex: 1, backgroundColor: colors.white }}>
      <AppBar title={isVendor ? 'Pharmacy details' : 'Your details'} subtitle="Step 1 of 2" onBack={nav.canGoBack() ? undefined : signOut} />
      <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={{ padding: 16, gap: 14 }}>
        {!kyc || kyc.partner.status === 'draft' ? (
          <RegistrationNote
            title={filled ? 'Welcome back. Your registration is saved.' : 'Your account is created.'}
            text="Finish these 2 steps and submit. Each step is saved when you tap Continue, and you go live once we verify your details."
          />
        ) : null}
        {isVendor ? (
          <>
            <Field label="Pharmacy name" value={storeName} onChangeText={setStoreName} error={fieldErr(errors, 'displayName')} />
            <Field label="Owner name" value={owner} onChangeText={setOwner} error={fieldErr(errors, 'ownerName')} />
            <Field label="Registered pharmacist" value={pharmacist} onChangeText={setPharmacist} hint="Name and qualification, as on the council certificate" error={fieldErr(errors, 'pharmacistName')} />
            <Field label="Shop address" value={address} onChangeText={setAddress} multiline error={fieldErr(errors, 'address')} />
            <View style={{ flexDirection: 'row', gap: 12 }}>
              <Field label="Area" value={area} onChangeText={setArea} style={{ flex: 1 }} error={fieldErr(errors, 'area')} />
              <Field label="PIN code" value={pincode} onChangeText={(t) => setPincode(t.replace(/\D/g, ''))} keyboardType="number-pad" maxLength={6} style={{ width: 120 }} error={fieldErr(errors, 'pincode')} />
            </View>
            <Field label="City" value={city} onChangeText={setCity} error={fieldErr(errors, 'city')} />
          </>
        ) : (
          <>
            <Field label="Full name" value={name} onChangeText={setName} error={fieldErr(errors, 'displayName')} />
            <Field label="Qualification" value={title} onChangeText={setTitle} hint="For example: Registered nurse (GNM), Certified caregiver" error={fieldErr(errors, 'title')} />
            <View style={{ flexDirection: 'row', gap: 12 }}>
              <Field label="Experience (years)" value={exp} onChangeText={(t) => setExp(t.replace(/\D/g, ''))} keyboardType="number-pad" maxLength={2} style={{ width: 150 }} error={fieldErr(errors, 'experienceYears')} />
              <Field label="Area you live in" value={cArea} onChangeText={setCArea} style={{ flex: 1 }} error={fieldErr(errors, 'area')} />
            </View>
            <Field label="City" value={city} onChangeText={setCity} error={fieldErr(errors, 'city')} />
            <View style={{ gap: 8 }}>
              <T w="semibold" size={13} color={colors.ink2}>
                Languages you speak
              </T>
              <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
                {LANGS.map((l) => (
                  <Chip key={l} label={l} active={langs.includes(l)} onPress={() => setLangs((cur) => (cur.includes(l) ? cur.filter((x) => x !== l) : [...cur, l]))} />
                ))}
              </View>
            </View>
          </>
        )}
        {message ? (
          <T size={13} color={colors.redText}>
            {message}
          </T>
        ) : null}
      </ScrollView>
      <BottomBar>
        <Button title="Continue to documents" onPress={save} loading={busy} disabled={!valid} style={{ flex: 1 }} />
      </BottomBar>
    </KeyboardAvoidingView>
  );
}

/* ---------------------------------------------------------------- Documents */

const DOC_BADGE = {
  missing: null,
  pending: { label: 'In review', variant: 'info' as const },
  approved: { label: 'Verified', variant: 'success' as const },
  rejected: { label: 'Re-upload', variant: 'error' as const },
  expired: { label: 'Expired', variant: 'error' as const },
};

export function KycDocumentsScreen() {
  const nav = useNavigation<any>();
  const { session } = usePartnerStore();
  const { kyc, apply, refresh } = useKyc();
  const [refreshing, setRefreshing] = useState(false);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');
  const tint = roleTint(session.role ?? 'vendor');

  useFocusEffect(
    useCallback(() => {
      refresh();
    }, [refresh]),
  );

  const docs = kyc?.documents ?? [];
  const required = docs.filter((d) => d.required);
  const done = required.filter((d) => d.state === 'pending' || d.state === 'approved').length;
  const status = kyc?.partner.status;

  const submit = async () => {
    setBusy(true);
    setMessage('');
    try {
      apply(await partnerApi.submit());
      nav.reset({ index: 0, routes: [{ name: 'KycPending' }] });
    } catch (e) {
      setMessage(errorText(e));
    } finally {
      setBusy(false);
    }
  };

  return (
    <View style={{ flex: 1, backgroundColor: colors.bg }}>
      <AppBar title="Documents" subtitle="Step 2 of 2" onBack={() => nav.navigate('BasicDetails')} />
      <ScrollView
        contentContainerStyle={{ padding: 16 }}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={async () => { setRefreshing(true); await refresh(); setRefreshing(false); }} />}>
        {status === 'draft' ? (
          <View style={{ marginBottom: 14 }}>
            <RegistrationNote title="Your details are saved." text="Upload the documents below and submit. Uploads are kept as you go, and you go live once we verify them." />
          </View>
        ) : null}
        {status === 'rejected' && kyc?.partner.rejectionReason ? (
          <View style={{ backgroundColor: colors.redSoft, borderRadius: radius.lg, padding: 14, marginBottom: 14, flexDirection: 'row', gap: 10 }}>
            <AlertTriangle size={18} color={colors.redText} />
            <View style={{ flex: 1 }}>
              <T w="bold" size={14} color={colors.redText}>
                Please fix and resend
              </T>
              <T size={13} color={colors.redText} lh={18}>
                {kyc.partner.rejectionReason}
              </T>
            </View>
          </View>
        ) : null}

        <View style={{ backgroundColor: colors.white, borderRadius: radius.lg, borderWidth: 1, borderColor: colors.line, padding: 14, marginBottom: 14 }}>
          <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
            <T w="bold" size={14}>
              {done} of {required.length} required uploaded
            </T>
            <T size={12} color={colors.muted}>
              Reviewed within 24 hours
            </T>
          </View>
          <View style={{ height: 6, borderRadius: 3, backgroundColor: colors.surface2, marginTop: 10, overflow: 'hidden' }}>
            <View style={{ width: `${required.length ? (done / required.length) * 100 : 0}%`, height: 6, backgroundColor: tint.fg }} />
          </View>
        </View>

        {!kyc ? (
          <T size={13} color={colors.muted} style={{ marginBottom: 12 }}>
            Loading your documents… Pull down to retry.
          </T>
        ) : null}

        <View style={{ backgroundColor: colors.white, borderRadius: radius.lg, borderWidth: 1, borderColor: colors.line, overflow: 'hidden' }}>
          {docs.map((d, i) => {
            const uploaded = d.state === 'pending' || d.state === 'approved';
            const badge = DOC_BADGE[d.state];
            return (
              <Pressable
                key={d.type}
                onPress={() => nav.navigate('DocumentUpload', { docId: d.type })}
                accessibilityRole="button"
                style={({ pressed }) => ({ flexDirection: 'row', alignItems: 'center', gap: 12, padding: 14, borderTopWidth: i ? 1 : 0, borderTopColor: colors.line, opacity: pressed ? 0.7 : 1 })}>
                <View style={{ width: 38, height: 38, borderRadius: 10, backgroundColor: uploaded ? colors.tealTint : colors.surface2, alignItems: 'center', justifyContent: 'center' }}>
                  {uploaded ? <CheckCircle2 size={19} color={colors.teal} /> : <FileText size={19} color={colors.muted} />}
                </View>
                <View style={{ flex: 1 }}>
                  <T w="bold" size={14}>
                    {d.title}
                    {d.required ? '' : ' (optional)'}
                  </T>
                  <T size={12} color={d.document?.rejectionReason && d.state === 'rejected' ? colors.redText : colors.muted} numberOfLines={2}>
                    {d.state === 'rejected' && d.document?.rejectionReason
                      ? d.document.rejectionReason
                      : uploaded && d.document?.number
                        ? `${d.document.number}${d.document.expiryDate ? ` · valid till ${d.document.expiryDate.split('-').reverse().join('/')}` : ''}`
                        : d.description}
                  </T>
                </View>
                {badge ? <Badge label={badge.label} variant={badge.variant} /> : <ChevronRight size={18} color={colors.faint} />}
              </Pressable>
            );
          })}
        </View>
        <View style={{ flexDirection: 'row', gap: 8, marginTop: 14, paddingHorizontal: 2 }}>
          <ShieldCheck size={15} color={colors.muted} />
          <T size={12} color={colors.muted} lh={17} style={{ flex: 1 }}>
            Documents are only used to verify you and are never shown to customers.
          </T>
        </View>
        {message ? (
          <T size={13} color={colors.redText} style={{ marginTop: 12 }}>
            {message}
          </T>
        ) : null}
      </ScrollView>
      <BottomBar>
        {status === 'pending' ? (
          <Button title="View verification status" onPress={() => nav.reset({ index: 0, routes: [{ name: 'KycPending' }] })} style={{ flex: 1 }} />
        ) : (
          <Button
            title={done < required.length ? `${required.length - done} more to upload` : 'Submit for verification'}
            disabled={!kyc || done < required.length}
            loading={busy}
            onPress={submit}
            style={{ flex: 1 }}
          />
        )}
      </BottomBar>
    </View>
  );
}

/** Returns why a DD/MM/YYYY expiry can't be accepted, or null when it is a real future date. */
export function expiryProblem(value: string, now = Date.now()): string | null {
  const m = /^(\d{2})\/(\d{2})\/(\d{4})$/.exec(value);
  if (!m) return 'Use DD/MM/YYYY';
  const [day, month, year] = [Number(m[1]), Number(m[2]), Number(m[3])];
  const date = new Date(year, month - 1, day);
  if (date.getFullYear() !== year || date.getMonth() !== month - 1 || date.getDate() !== day) return 'This date doesn’t exist';
  if (date.getTime() <= now) return 'This document has expired';
  if (year > new Date(now).getFullYear() + 30) return 'Check the year';
  return null;
}


export function DocumentUploadScreen() {
  const nav = useNavigation<any>();
  const route = useRoute<any>();
  const { kyc, apply } = useKyc();
  const doc = kyc?.documents.find((d) => d.type === route.params?.docId);
  const [file, setFile] = useState<PickedFile | null>(null);
  const [num, setNum] = useState(doc?.document?.number ?? '');
  const [expiry, setExpiry] = useState(doc?.document?.expiryDate ? doc.document.expiryDate.split('-').reverse().join('/') : '');
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState(false);
  if (!doc) return null;

  const expiryError = doc.needsExpiry ? expiryProblem(expiry) : null;
  const photoOptional = Boolean(doc.photoOptional);
  const valid = (Boolean(file) || photoOptional) && (!doc.numberLabel || num.trim().length >= 4) && !expiryError;

  const pick = async () => {
    const picked = await pickDocumentPhoto();
    if (picked) setFile(picked);
  };

  const save = async () => {
    if (!valid) return;
    setBusy(true);
    setErrors({});
    try {
      apply(await partnerApi.uploadDocument(doc.type, file, { number: num.trim(), expiryDate: dmyToIso(expiry) }));
      nav.goBack();
    } catch (e) {
      const err = e as ApiError;
      setErrors(err.fieldErrors || { _form: err.message });
    } finally {
      setBusy(false);
    }
  };

  return (
    <KeyboardAvoidingView behavior="padding" style={{ flex: 1, backgroundColor: colors.white }}>
      <AppBar title={doc.title} />
      <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={{ padding: 16, gap: 16 }}>
        <T size={13} color={colors.muted} lh={19}>
          {doc.description}. Make sure the text is readable and nothing is cut off.
        </T>
        {photoOptional ? (
          <T size={13} color={colors.muted} lh={19}>
            The photo is optional. You can send just the details below.
          </T>
        ) : null}
        {doc.state === 'rejected' && doc.document?.rejectionReason ? (
          <T size={13} color={colors.redText} lh={19}>
            Rejected: {doc.document.rejectionReason}
          </T>
        ) : null}
        {file ? (
          <Pressable onPress={pick} accessibilityRole="button" accessibilityLabel="Retake photo" style={{ height: 180, borderRadius: radius.md, overflow: 'hidden', borderWidth: 1.5, borderColor: colors.teal, backgroundColor: colors.surface2 }}>
            <Image source={{ uri: file.uri }} style={{ width: '100%', height: '100%' }} resizeMode="contain" />
            <View style={{ position: 'absolute', bottom: 8, alignSelf: 'center', backgroundColor: colors.white, borderRadius: 14, paddingHorizontal: 10, paddingVertical: 4 }}>
              <T w="bold" size={12} color={colors.tealDark}>
                Photo added · tap to retake
              </T>
            </View>
          </Pressable>
        ) : (
          <CaptureTile captured={false} onCapture={pick} label={doc.type === 'shop' || doc.type === 'photo' ? 'Take photo' : photoOptional ? 'Take photo of the document (optional)' : 'Take photo of the document'} />
        )}
        {errors.file ? (
          <T size={12} color={colors.redText}>
            {errors.file}
          </T>
        ) : null}
        {doc.numberLabel ? <Field label={doc.numberLabel} value={num} onChangeText={setNum} autoCapitalize="characters" error={errors.number} /> : null}
        {doc.needsExpiry ? (
          <Field
            label="Valid till"
            placeholder="DD/MM/YYYY"
            value={expiry}
            keyboardType="number-pad"
            maxLength={10}
            onChangeText={(t) => {
              const d = t.replace(/\D/g, '').slice(0, 8);
              setExpiry([d.slice(0, 2), d.slice(2, 4), d.slice(4)].filter(Boolean).join('/'));
            }}
            error={errors.expiryDate || (expiry.length === 10 && expiryError ? expiryError : undefined)}
          />
        ) : null}
        {errors._form ? (
          <T size={13} color={colors.redText}>
            {errors._form}
          </T>
        ) : null}
      </ScrollView>
      <BottomBar>
        <Button title={file || !photoOptional ? 'Upload document' : 'Save without photo'} disabled={!valid} loading={busy} onPress={save} style={{ flex: 1 }} />
      </BottomBar>
    </KeyboardAvoidingView>
  );
}

/* ---------------------------------------------------------------- Pending */

/** How often to re-check while waiting for the admin's decision (push replaces this in Phase 10). */
const POLL_MS = 30000;

export function KycPendingScreen() {
  const nav = useNavigation<any>();
  const { session } = usePartnerStore();
  const { kyc, refresh } = useKyc();
  const [refreshing, setRefreshing] = useState(false);
  const isVendor = session.role === 'vendor';
  const status = kyc?.partner.status;

  useFocusEffect(
    useCallback(() => {
      refresh();
      const t = setInterval(refresh, POLL_MS);
      return () => clearInterval(t);
    }, [refresh]),
  );

  useEffect(() => {
    if (status === 'approved') nav.reset({ index: 0, routes: [{ name: 'Welcome' }] });
  }, [status, nav]);

  const sentBack = status === 'rejected';
  const suspended = status === 'suspended';
  const steps = isVendor
    ? ['Documents received', 'Drug licence checked with the State Drug Controller', 'Pharmacy goes live']
    : ['Documents received', 'Nursing council registration and police verification checked', 'Profile goes live'];

  return (
    <View style={{ flex: 1, backgroundColor: colors.white }}>
      <AppBar title="Verification" onBack={() => nav.navigate('KycDocuments')} />
      <ScrollView
        contentContainerStyle={{ padding: 20 }}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={async () => { setRefreshing(true); await refresh(); setRefreshing(false); }} />}>
        <View style={{ width: 64, height: 64, borderRadius: 32, backgroundColor: sentBack || suspended ? colors.redSoft : colors.amberSoft, alignItems: 'center', justifyContent: 'center' }}>
          {sentBack || suspended ? <AlertTriangle size={30} color={colors.redText} /> : <Clock3 size={30} color={colors.amber} />}
        </View>
        <T w="extrabold" size={22} style={{ marginTop: 16 }}>
          {suspended ? 'Your account is suspended' : sentBack ? 'Some changes are needed' : 'We’re checking your documents'}
        </T>
        <T size={14} color={colors.muted} lh={21} style={{ marginTop: 6 }}>
          {suspended || sentBack
            ? kyc?.partner.rejectionReason || 'Please contact partner support.'
            : `This usually takes a few hours. You’ll see it here as soon as your ${isVendor ? 'pharmacy' : 'profile'} is approved.`}
        </T>

        {sentBack ? (
          <Button title="Fix documents" onPress={() => nav.navigate('KycDocuments')} style={{ marginTop: 20 }} />
        ) : !suspended ? (
          <View style={{ marginTop: 24, gap: 0 }}>
            {steps.map((s, i) => (
              <View key={s} style={{ flexDirection: 'row', gap: 12 }}>
                <View style={{ alignItems: 'center', width: 22 }}>
                  <View style={{ width: 22, height: 22, borderRadius: 11, backgroundColor: i === 0 ? colors.teal : colors.white, borderWidth: i === 0 ? 0 : 2, borderColor: i === 1 ? colors.amber : colors.lineStrong, alignItems: 'center', justifyContent: 'center' }}>
                    {i === 0 ? <CheckCircle2 size={14} color={colors.white} /> : null}
                  </View>
                  {i < steps.length - 1 ? <View style={{ width: 2, height: 30, backgroundColor: colors.line }} /> : null}
                </View>
                <T w={i < 2 ? 'bold' : 'semibold'} size={14} color={i < 2 ? colors.ink : colors.muted} style={{ flex: 1, paddingTop: 2 }}>
                  {s}
                  {i === 1 ? <T size={12} color={colors.amberText}>{'  '}In review</T> : null}
                </T>
              </View>
            ))}
          </View>
        ) : null}
      </ScrollView>
    </View>
  );
}

/* ---------------------------------------------------------------- Welcome */

export function WelcomeScreen() {
  const nav = useNavigation<any>();
  const { session, vendorProfile, caretakerProfile } = usePartnerStore();
  const isVendor = session.role === 'vendor';
  const tint = roleTint(session.role);
  return (
    <View style={{ flex: 1, backgroundColor: colors.white, padding: 24, justifyContent: 'center' }}>
      <View style={{ width: 76, height: 76, borderRadius: 38, backgroundColor: tint.bg, alignItems: 'center', justifyContent: 'center', alignSelf: 'center' }}>
        <CheckCircle2 size={40} color={tint.fg} />
      </View>
      <T w="extrabold" size={24} center style={{ marginTop: 20 }}>
        You’re approved
      </T>
      <T size={14} color={colors.muted} center lh={21} style={{ marginTop: 8 }}>
        {isVendor
          ? `${vendorProfile.storeName} is now live. Orders from customers within ${vendorProfile.deliveryRadiusKm} km will reach you here.`
          : `Welcome, ${caretakerProfile.fullName.split(' ')[0]}. Booking requests that match your availability will reach you here.`}
      </T>
      <Button
        title={isVendor ? 'Go to orders' : 'Go to today'}
        onPress={() => nav.reset({ index: 0, routes: [{ name: isVendor ? 'VendorTabs' : 'CaretakerTabs' }] })}
        style={{ marginTop: 32 }}
      />
    </View>
  );
}
