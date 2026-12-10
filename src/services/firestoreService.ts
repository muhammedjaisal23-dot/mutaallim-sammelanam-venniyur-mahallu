import {
  Timestamp,
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  onSnapshot,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
} from 'firebase/firestore';
import { OperationType, auth, db, handleFirestoreError } from '../firebase';
import type {
  AccessRole,
  AdminStats,
  CheckInResult,
  ProgramConfig,
  SharedEmailAccount,
  SharedRole,
  StudentRegistrationInput,
  TicketRecord,
} from '../types';

export const PRIMARY_OWNER_EMAIL = 'muhammedjaisal23@gmail.com';

export const DEFAULT_PROGRAM_CONFIG: ProgramConfig = {
  name: "Muta'allim Sammelanam",
  nameMl: 'മുതഅല്ലിം സമ്മേളനം',
  date: '12.12.26 | Saturday',
  dateMl: '12.12.26 | ശനി',
  venue: 'Aarumada',
  venueMl: 'ആറുമട',
  defaultLanguage: 'en',
  registrationOpen: true,
  coverImageUrl: null,
};

const LEGACY_DEFAULT_DATES = new Set([
  'Friday, 11 December 2026, 6:30 PM',
  'Friday, 11 December 2026, 09:30 AM – 06:00 PM',
]);

const LEGACY_DEFAULT_VENUES = new Set([
  'Nasirul Ulum Madrasa, Venniyur',
]);

function cleanText(raw: string, maxLen: number): string {
  return raw
    .replace(/[\u0000-\u001F\u007F]/g, ' ')
    .trim()
    .replace(/\s+/g, ' ')
    .slice(0, maxLen);
}

export function normalizeName(raw: string): string {
  return cleanText(raw, 100).toLowerCase();
}

export function normalizePhone(raw: string): string {
  const digits = raw.replace(/\D/g, '');
  if (digits.length > 10 && digits.startsWith('91')) {
    return digits.slice(-10);
  }
  if (digits.length === 11 && digits.startsWith('0')) {
    return digits.slice(1);
  }
  return digits;
}

export function emailToDocId(email: string): string {
  return email.trim().toLowerCase().replace(/[^a-z0-9-]/g, '_');
}

async function computeRegistrationId(normName: string, normPhone: string): Promise<string> {
  const input = new TextEncoder().encode(`${normName}|${normPhone}`);
  const hashBuf = await crypto.subtle.digest('SHA-256', input);
  const hex = Array.from(new Uint8Array(hashBuf))
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
  return hex.slice(0, 32);
}

function timestampToIso(value: unknown): string | null {
  if (!value) return null;
  if (value instanceof Timestamp) {
    return value.toDate().toISOString();
  }
  if (
    typeof value === 'object' &&
    value !== null &&
    'toDate' in value &&
    typeof (value as { toDate?: () => Date }).toDate === 'function'
  ) {
    return (value as { toDate: () => Date }).toDate().toISOString();
  }
  if (typeof value === 'string') return value;
  return null;
}

function mapRegistrationDoc(id: string, data: Record<string, unknown>): TicketRecord {
  return {
    id,
    ticketNumber: String(data.ticketNumber || ''),
    qrToken: String(data.qrToken || ''),
    name: String(data.name || ''),
    phone: String(data.phone || ''),
    studentClass: String(data.studentClass || ''),
    institution: String(data.institution || ''),
    place: String(data.place || ''),
    checkedIn: data.checkedIn === true,
    checkedInAt: timestampToIso(data.checkedInAt),
    checkedInBy: typeof data.checkedInBy === 'string' ? data.checkedInBy : '',
    createdAt: timestampToIso(data.createdAt) || new Date().toISOString(),
  };
}

// --- Program Config & Cover Image (Cloud Firestore) ---

export async function fetchProgramConfigAndCover(): Promise<ProgramConfig> {
  let config: ProgramConfig = { ...DEFAULT_PROGRAM_CONFIG };

  try {
    const snap = await getDoc(doc(db, 'program', 'config'));
    if (snap.exists()) {
      const d = snap.data();
      const storedDate = typeof d.date === 'string' ? d.date.trim() : '';
      const storedVenue = typeof d.venue === 'string' ? d.venue.trim() : '';
      const resolvedDate =
        storedDate && !LEGACY_DEFAULT_DATES.has(storedDate) ? storedDate : config.date;
      const resolvedVenue =
        storedVenue && !LEGACY_DEFAULT_VENUES.has(storedVenue) ? storedVenue : config.venue;

      config = {
        ...config,
        name: typeof d.name === 'string' && d.name ? d.name : config.name,
        nameMl: typeof d.nameMl === 'string' && d.nameMl ? d.nameMl : config.nameMl,
        date: resolvedDate,
        dateMl: resolvedDate,
        venue: resolvedVenue,
        venueMl: resolvedVenue,
        defaultLanguage: 'en',
        registrationOpen: typeof d.registrationOpen === 'boolean' ? d.registrationOpen : true,
      };
    }
  } catch (err) {
    // Public fallback if rules/network momentarily unavailable
    console.warn('Could not fetch program/config:', err);
  }

  try {
    const coverSnap = await getDoc(doc(db, 'program_cover', 'current'));
    if (coverSnap.exists()) {
      const d = coverSnap.data();
      if (
        typeof d.imageDataUrl === 'string' &&
        /^data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+/=]+$/.test(d.imageDataUrl)
      ) {
        config.coverImageUrl = d.imageDataUrl;
      }
    }
  } catch (err) {
    console.warn('Could not fetch program_cover/current:', err);
  }

  return config;
}

export async function saveProgramConfigToFirestore(
  input: ProgramConfig
): Promise<ProgramConfig> {
  const path = 'program/config';
  const name = cleanText(input.name || DEFAULT_PROGRAM_CONFIG.name, 120) || DEFAULT_PROGRAM_CONFIG.name;
  const date = cleanText(input.date || DEFAULT_PROGRAM_CONFIG.date, 120) || DEFAULT_PROGRAM_CONFIG.date;
  const venue = cleanText(input.venue || DEFAULT_PROGRAM_CONFIG.venue, 160) || DEFAULT_PROGRAM_CONFIG.venue;
  const nameMl = cleanText(input.nameMl || name, 120) || name;
  const dateMl = cleanText(input.dateMl || date, 120) || date;
  const venueMl = cleanText(input.venueMl || venue, 160) || venue;

  try {
    await setDoc(doc(db, 'program', 'config'), {
      name,
      nameMl,
      date,
      dateMl,
      venue,
      venueMl,
      defaultLanguage: 'en',
      registrationOpen: Boolean(input.registrationOpen),
      updatedAt: serverTimestamp(),
    });
    return {
      name,
      nameMl,
      date,
      dateMl,
      venue,
      venueMl,
      defaultLanguage: 'en',
      registrationOpen: Boolean(input.registrationOpen),
      coverImageUrl: input.coverImageUrl,
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

async function compressImageFileForFirestore(file: File): Promise<string> {
  const bitmapUrl = URL.createObjectURL(file);
  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const el = new Image();
      el.onload = () => resolve(el);
      el.onerror = () => reject(new Error('Invalid image file'));
      el.src = bitmapUrl;
    });

    const maxDim = 1280;
    let width = img.naturalWidth || img.width;
    let height = img.naturalHeight || img.height;
    if (width > maxDim || height > maxDim) {
      const ratio = Math.min(maxDim / width, maxDim / height);
      width = Math.max(1, Math.round(width * ratio));
      height = Math.max(1, Math.round(height * ratio));
    }

    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('Canvas unavailable');
    ctx.fillStyle = '#0f172a';
    ctx.fillRect(0, 0, width, height);
    ctx.drawImage(img, 0, 0, width, height);

    const qualities = [0.82, 0.7, 0.58, 0.45];
    for (const q of qualities) {
      const dataUrl = canvas.toDataURL('image/jpeg', q);
      if (dataUrl.length <= 490000) {
        return dataUrl;
      }
    }

    // Final smaller fallback for extremely dense images
    const smallCanvas = document.createElement('canvas');
    smallCanvas.width = Math.max(1, Math.round(width * 0.7));
    smallCanvas.height = Math.max(1, Math.round(height * 0.7));
    const sCtx = smallCanvas.getContext('2d');
    if (!sCtx) throw new Error('Canvas unavailable');
    sCtx.drawImage(canvas, 0, 0, smallCanvas.width, smallCanvas.height);
    const fallbackUrl = smallCanvas.toDataURL('image/jpeg', 0.6);
    if (fallbackUrl.length > 495000) {
      throw new Error('Image is still too large after compression.');
    }
    return fallbackUrl;
  } finally {
    URL.revokeObjectURL(bitmapUrl);
  }
}

export async function uploadProgramCoverToFirestore(file: File): Promise<string> {
  const path = 'program_cover/current';
  const imageDataUrl = await compressImageFileForFirestore(file);
  if (!/^data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+/=]+$/.test(imageDataUrl)) {
    throw new Error('Unsupported image format.');
  }
  try {
    await setDoc(doc(db, 'program_cover', 'current'), {
      imageDataUrl,
      updatedAt: serverTimestamp(),
    });
    return imageDataUrl;
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function deleteProgramCoverFromFirestore(): Promise<void> {
  const path = 'program_cover/current';
  try {
    await deleteDoc(doc(db, 'program_cover', 'current'));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

// --- Public Student Registration (Cloud Firestore) ---

export type FirestoreRegisterOutcome =
  | { ok: true; ticket: TicketRecord }
  | { ok: false; code: 'CLOSED' | 'VALIDATION' | 'DUPLICATE' | 'ERROR'; message: string };

export async function registerStudentInFirestore(
  input: StudentRegistrationInput
): Promise<FirestoreRegisterOutcome> {
  const name = cleanText(input.name ?? '', 100);
  const rawPhone = cleanText(input.phone ?? '', 30);
  const studentClass = cleanText(input.studentClass ?? '', 20);
  const institution = cleanText(input.institution ?? '', 120);
  const place = cleanText(input.place ?? '', 80);

  const normName = normalizeName(name);
  const normPhone = normalizePhone(rawPhone);

  if (!name || !studentClass || !institution || !place) {
    return { ok: false, code: 'VALIDATION', message: 'All fields are required.' };
  }
  if (normPhone.length < 7 || normPhone.length > 20) {
    return { ok: false, code: 'VALIDATION', message: 'Please enter a valid phone number.' };
  }

  const registrationId = await computeRegistrationId(normName, normPhone);
  const ticketNumber = `PE-${registrationId.slice(0, 6).toUpperCase()}`;
  const qrToken = `PE2:${registrationId}:${ticketNumber}`;

  try {
    await setDoc(doc(db, 'registrations', registrationId), {
      ticketNumber,
      qrToken,
      name,
      phone: normPhone,
      studentClass,
      institution,
      place,
      checkedIn: false,
      checkedInAt: null,
      checkedInBy: '',
      createdAt: serverTimestamp(),
    });

    return {
      ok: true,
      ticket: {
        id: registrationId,
        ticketNumber,
        qrToken,
        name,
        phone: normPhone,
        studentClass,
        institution,
        place,
        checkedIn: false,
        checkedInAt: null,
        checkedInBy: '',
        createdAt: new Date().toISOString(),
      },
    };
  } catch (err: unknown) {
    const code = (err as { code?: string })?.code || '';
    if (code === 'permission-denied') {
      // Check whether registration is paused or this name+phone already exists
      try {
        const cfgSnap = await getDoc(doc(db, 'program', 'config'));
        if (cfgSnap.exists() && cfgSnap.data().registrationOpen === false) {
          return {
            ok: false,
            code: 'CLOSED',
            message: 'Registration is currently paused by the organizer.',
          };
        }
      } catch {
        // Ignore config check error
      }
      return {
        ok: false,
        code: 'DUPLICATE',
        message: 'This name and phone number are already registered for this program.',
      };
    }
    return {
      ok: false,
      code: 'ERROR',
      message: 'Could not complete registration. Please check your connection and try again.',
    };
  }
}

// --- Staff & Shared Access (Cloud Firestore) ---

export async function resolveFirestoreStaffRole(emailRaw: string): Promise<AccessRole | null> {
  const email = emailRaw.trim().toLowerCase();
  if (!email) return null;
  if (email === PRIMARY_OWNER_EMAIL) return 'owner';

  const docId = emailToDocId(email);
  const path = `shared_access/${docId}`;
  try {
    const snap = await getDoc(doc(db, 'shared_access', docId));
    if (!snap.exists()) return null;
    const role = snap.data().role;
    return role === 'admin' ? 'admin' : 'scanner';
  } catch (err: unknown) {
    const code = (err as { code?: string })?.code || '';
    if (code === 'permission-denied') return null;
    handleFirestoreError(err, OperationType.GET, path);
  }
}

export async function listSharedAccessEmailsFromFirestore(): Promise<SharedEmailAccount[]> {
  const path = 'shared_access';
  try {
    const q = query(collection(db, path), limit(200));
    const snap = await getDocs(q);
    const list: SharedEmailAccount[] = [
      {
        id: 'owner',
        email: PRIMARY_OWNER_EMAIL,
        role: 'owner',
        label: 'Primary Owner',
        addedBy: 'system',
        createdAt: '',
      },
    ];
    snap.forEach((docSnap) => {
      const d = docSnap.data();
      if (typeof d.email === 'string' && d.email.toLowerCase() !== PRIMARY_OWNER_EMAIL) {
        list.push({
          id: docSnap.id,
          email: d.email.toLowerCase(),
          role: d.role === 'admin' ? 'admin' : 'scanner',
          label: typeof d.label === 'string' ? d.label : '',
          addedBy: typeof d.addedByEmail === 'string' ? d.addedByEmail : '',
          createdAt: timestampToIso(d.createdAt) || '',
        });
      }
    });
    return list;
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function addSharedAccessEmailToFirestore(params: {
  email: string;
  role: SharedRole;
  label: string;
}): Promise<{ ok: true } | { ok: false; code: 'VALIDATION' | 'DUPLICATE'; reason: string }> {
  const email = params.email.trim().toLowerCase();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || email.length > 160) {
    return { ok: false, code: 'VALIDATION', reason: 'Please enter a valid email address.' };
  }
  if (email === PRIMARY_OWNER_EMAIL) {
    return { ok: false, code: 'DUPLICATE', reason: 'This email already has Primary Owner access.' };
  }

  const currentUser = auth.currentUser;
  if (!currentUser || !currentUser.email) {
    throw new Error('Authentication required');
  }

  const docId = emailToDocId(email);
  const path = `shared_access/${docId}`;
  try {
    const existingSnap = await getDoc(doc(db, 'shared_access', docId));
    if (existingSnap.exists()) {
      return { ok: false, code: 'DUPLICATE', reason: 'This email already has shared access.' };
    }

    await setDoc(doc(db, 'shared_access', docId), {
      email,
      role: params.role === 'admin' ? 'admin' : 'scanner',
      label: cleanText(params.label || '', 80),
      addedByUid: currentUser.uid,
      addedByEmail: currentUser.email.toLowerCase(),
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    return { ok: true };
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function updateSharedAccessRoleInFirestore(
  docId: string,
  role: SharedRole
): Promise<void> {
  const path = `shared_access/${docId}`;
  try {
    await updateDoc(doc(db, 'shared_access', docId), {
      role,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function removeSharedAccessEmailFromFirestore(docId: string): Promise<void> {
  const path = `shared_access/${docId}`;
  try {
    await deleteDoc(doc(db, 'shared_access', docId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

// --- Registrations Live Subscription, Check-In & Delete (Cloud Firestore) ---

export function subscribeRegistrationsInFirestore(
  onData: (registrations: TicketRecord[], stats: AdminStats) => void,
  onError: (err: unknown) => void
): () => void {
  const path = 'registrations';
  const q = query(collection(db, path), orderBy('createdAt', 'desc'), limit(2000));
  return onSnapshot(
    q,
    (snapshot) => {
      const items: TicketRecord[] = [];
      let attended = 0;
      snapshot.forEach((docSnap) => {
        const record = mapRegistrationDoc(docSnap.id, docSnap.data());
        if (record.checkedIn) attended += 1;
        items.push(record);
      });
      const total = items.length;
      onData(items, { total, attended, pending: Math.max(0, total - attended) });
    },
    (error) => {
      try {
        handleFirestoreError(error, OperationType.LIST, path);
      } catch (wrapped) {
        onError(wrapped);
      }
    }
  );
}

export async function performCheckInInFirestore(
  codeRaw: string,
  manual: boolean,
  staffEmail: string
): Promise<CheckInResult> {
  const trimmed = codeRaw.trim();
  if (!trimmed || trimmed.length > 200) {
    return { status: 'invalid', message: 'Invalid ticket' };
  }

  let regId: string | null = null;
  let existingData: Record<string, unknown> | null = null;

  if (trimmed.toUpperCase().startsWith('PE2:')) {
    const parts = trimmed.split(':');
    if (parts.length !== 3) {
      return { status: 'invalid', message: 'Invalid QR code format' };
    }
    const candidateId = parts[1].toLowerCase();
    const candidateTicket = parts[2].toUpperCase();
    if (!/^[a-f0-9]{32}$/.test(candidateId)) {
      return { status: 'invalid', message: 'Invalid QR token' };
    }
    const path = `registrations/${candidateId}`;
    try {
      const snap = await getDoc(doc(db, 'registrations', candidateId));
      if (!snap.exists()) {
        return { status: 'invalid', message: 'Ticket not found' };
      }
      const d = snap.data();
      if (String(d.ticketNumber || '').toUpperCase() !== candidateTicket) {
        return { status: 'invalid', message: 'Ticket mismatch' };
      }
      regId = snap.id;
      existingData = d;
    } catch (error) {
      handleFirestoreError(error, OperationType.GET, path);
    }
  } else if (manual) {
    const ticketUpper = trimmed.toUpperCase();
    const path = 'registrations';
    try {
      const q = query(
        collection(db, path),
        where('ticketNumber', '==', ticketUpper),
        limit(1)
      );
      const snap = await getDocs(q);
      if (snap.empty) {
        return { status: 'invalid', message: 'Ticket not found' };
      }
      regId = snap.docs[0].id;
      existingData = snap.docs[0].data();
    } catch (error) {
      handleFirestoreError(error, OperationType.LIST, path);
    }
  } else {
    return { status: 'invalid', message: 'Invalid QR code format' };
  }

  if (!regId || !existingData) {
    return { status: 'invalid', message: 'Ticket not found' };
  }

  const currentRecord = mapRegistrationDoc(regId, existingData);
  if (currentRecord.checkedIn) {
    return {
      status: 'already_checked_in',
      registration: currentRecord,
    };
  }

  const updatePath = `registrations/${regId}`;
  try {
    await updateDoc(doc(db, 'registrations', regId), {
      checkedIn: true,
      checkedInAt: serverTimestamp(),
      checkedInBy: staffEmail.trim().toLowerCase(),
    });
    return {
      status: 'checked_in',
      registration: {
        ...currentRecord,
        checkedIn: true,
        checkedInAt: new Date().toISOString(),
        checkedInBy: staffEmail.trim().toLowerCase(),
      },
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, updatePath);
  }
}

export async function deleteRegistrationFromFirestore(id: string): Promise<void> {
  const path = `registrations/${id}`;
  try {
    await deleteDoc(doc(db, 'registrations', id));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

// --- Client-Side CSV Export ---

function escapeCsvCell(value: string): string {
  const str = String(value ?? '');
  const neutralized = /^[=+\-@\t\r]/.test(str) ? `'${str}` : str;
  if (/[",\n\r]/.test(neutralized)) {
    return `"${neutralized.replace(/"/g, '""')}"`;
  }
  return neutralized;
}

export function downloadRegistrationsCsv(rows: TicketRecord[]): void {
  const headers = [
    'Ticket Number',
    'Name',
    'Phone',
    'Age',
    'Institute',
    'Unit',
    'Status',
    'Checked-In Time',
    'Checked-In By',
    'Registered At',
  ];
  const lines = [headers.map(escapeCsvCell).join(',')];

  for (const r of rows) {
    lines.push(
      [
        r.ticketNumber,
        r.name,
        r.phone,
        r.studentClass,
        r.institution,
        r.place,
        r.checkedIn ? 'Attended' : 'Registered',
        r.checkedInAt ? new Date(r.checkedInAt).toLocaleString('en-IN') : '',
        r.checkedInBy || '',
        new Date(r.createdAt).toLocaleString('en-IN'),
      ]
        .map(escapeCsvCell)
        .join(',')
    );
  }

  const csvContent = '\uFEFF' + lines.join('\r\n');
  const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `registrations-${new Date().toISOString().slice(0, 10)}.csv`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}
