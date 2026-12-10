import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import type {
  AccessRole,
  AdminStats,
  CheckInResult,
  ProgramConfig,
  SharedEmailAccount,
  SharedRole,
  SharedUserAccount,
  StudentRegistrationInput,
  TicketRecord,
} from '../src/types.ts';

const DATA_DIR = path.resolve(process.cwd(), 'data');
fs.mkdirSync(DATA_DIR, { recursive: true });
const DB_PATH = path.resolve(DATA_DIR, 'registrations.db');

const db = new DatabaseSync(DB_PATH);
db.exec('PRAGMA journal_mode = WAL;');
db.exec('PRAGMA foreign_keys = ON;');

db.exec(`
  CREATE TABLE IF NOT EXISTS settings (
    key TEXT PRIMARY KEY,
    value TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS admin_users (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    username TEXT NOT NULL,
    normalized_username TEXT NOT NULL UNIQUE,
    password_hash TEXT NOT NULL,
    role TEXT NOT NULL CHECK(role IN ('owner', 'admin', 'scanner')),
    label TEXT NOT NULL DEFAULT '',
    added_by TEXT NOT NULL DEFAULT '',
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS registrations (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    ticket_number TEXT NOT NULL UNIQUE,
    qr_token TEXT NOT NULL UNIQUE,
    name TEXT NOT NULL,
    normalized_name TEXT NOT NULL,
    phone TEXT NOT NULL,
    normalized_phone TEXT NOT NULL,
    student_class TEXT NOT NULL,
    institution TEXT NOT NULL,
    place TEXT NOT NULL,
    checked_in INTEGER NOT NULL DEFAULT 0,
    checked_in_at TEXT,
    checked_in_by TEXT NOT NULL DEFAULT '',
    created_at TEXT NOT NULL,
    UNIQUE(normalized_name, normalized_phone)
  );

  CREATE TABLE IF NOT EXISTS shared_emails (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    email TEXT NOT NULL UNIQUE,
    role TEXT NOT NULL CHECK(role IN ('admin', 'scanner')),
    label TEXT NOT NULL DEFAULT '',
    added_by TEXT NOT NULL DEFAULT '',
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS program_cover (
    id INTEGER PRIMARY KEY CHECK (id = 1),
    mime_type TEXT NOT NULL,
    data BLOB NOT NULL,
    updated_at TEXT NOT NULL
  );

  CREATE INDEX IF NOT EXISTS idx_registrations_ticket ON registrations(ticket_number);
  CREATE INDEX IF NOT EXISTS idx_registrations_created ON registrations(created_at DESC);
`);

// Safe migration if existing registrations table lacked checked_in_by column
try {
  db.exec("ALTER TABLE registrations ADD COLUMN checked_in_by TEXT NOT NULL DEFAULT ''");
} catch {
  // Column already exists
}

const DEFAULT_SETTINGS: Record<string, string> = {
  program_name: "Muta'allim Sammelanam",
  program_name_ml: 'മുതഅല്ലിം സമ്മേളനം',
  program_date: '12.12.26 | Saturday',
  program_date_ml: '12.12.26 | ശനി',
  program_venue: 'Aarumada',
  program_venue_ml: 'ആറുമട',
  default_language: 'en',
  registration_open: 'true',
  ticket_seq: '1000',
};

const insertSettingStmt = db.prepare(
  'INSERT OR IGNORE INTO settings (key, value) VALUES (?, ?)'
);
const upsertSettingStmt = db.prepare(
  'INSERT INTO settings (key, value) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value'
);
const getSettingStmt = db.prepare('SELECT value FROM settings WHERE key = ?');

for (const [k, v] of Object.entries(DEFAULT_SETTINGS)) {
  insertSettingStmt.run(k, v);
}

insertSettingStmt.run('ticket_secret', crypto.randomBytes(32).toString('hex'));

const SESSION_SECRET =
  process.env.SESSION_SECRET && process.env.SESSION_SECRET.trim().length >= 16
    ? process.env.SESSION_SECRET.trim()
    : crypto.randomBytes(32).toString('hex');

function getSetting(key: string, fallback = ''): string {
  const row = getSettingStmt.get(key) as { value: string } | undefined;
  return row ? row.value : fallback;
}

function getTicketSecret(): string {
  return getSetting('ticket_secret');
}

function cleanText(raw: string, maxLen: number): string {
  return raw
    .replace(/[\u0000-\u001F\u007F]/g, ' ')
    .trim()
    .replace(/\s+/g, ' ')
    .slice(0, maxLen);
}

const getCoverMetaStmt = db.prepare('SELECT updated_at FROM program_cover WHERE id = 1');
const getCoverDataStmt = db.prepare(
  'SELECT mime_type, data, updated_at FROM program_cover WHERE id = 1'
);
const upsertCoverStmt = db.prepare(`
  INSERT INTO program_cover (id, mime_type, data, updated_at)
  VALUES (1, ?, ?, ?)
  ON CONFLICT(id) DO UPDATE SET
    mime_type = excluded.mime_type,
    data = excluded.data,
    updated_at = excluded.updated_at
`);
const deleteCoverStmt = db.prepare('DELETE FROM program_cover WHERE id = 1');

export type AllowedImageMime = 'image/jpeg' | 'image/png' | 'image/webp';
const MAX_COVER_BYTES = 5 * 1024 * 1024; // 5 MB

export function detectAllowedImageMime(buf: Buffer): AllowedImageMime | null {
  if (buf.length < 12) return null;
  // JPEG: FF D8 FF
  if (buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff) {
    return 'image/jpeg';
  }
  // PNG: 89 50 4E 47 0D 0A 1A 0A
  if (
    buf[0] === 0x89 &&
    buf[1] === 0x50 &&
    buf[2] === 0x4e &&
    buf[3] === 0x47 &&
    buf[4] === 0x0d &&
    buf[5] === 0x0a &&
    buf[6] === 0x1a &&
    buf[7] === 0x0a
  ) {
    return 'image/png';
  }
  // WebP: RIFF....WEBP
  if (
    buf[0] === 0x52 &&
    buf[1] === 0x49 &&
    buf[2] === 0x46 &&
    buf[3] === 0x46 &&
    buf[8] === 0x57 &&
    buf[9] === 0x45 &&
    buf[10] === 0x42 &&
    buf[11] === 0x50
  ) {
    return 'image/webp';
  }
  return null;
}

export function saveProgramCover(
  dataBuffer: Buffer
): { ok: true; program: ProgramConfig } | { ok: false; reason: string } {
  if (!Buffer.isBuffer(dataBuffer) || dataBuffer.length === 0) {
    return { ok: false, reason: 'Please select an image file to upload.' };
  }
  if (dataBuffer.length > MAX_COVER_BYTES) {
    return { ok: false, reason: 'Cover image must be 5 MB or smaller.' };
  }
  const detectedMime = detectAllowedImageMime(dataBuffer);
  if (!detectedMime) {
    return { ok: false, reason: 'Only JPG, PNG, and WebP images are supported.' };
  }
  const now = new Date().toISOString();
  upsertCoverStmt.run(detectedMime, dataBuffer, now);
  return { ok: true, program: getProgramConfig() };
}

export function getProgramCover(): {
  mimeType: AllowedImageMime;
  data: Buffer;
  updatedAt: string;
} | null {
  const row = getCoverDataStmt.get() as
    | { mime_type: string; data: Uint8Array; updated_at: string }
    | undefined;
  if (!row || !row.data) return null;
  const buf = Buffer.from(row.data);
  const mime = detectAllowedImageMime(buf);
  if (!mime) return null;
  return { mimeType: mime, data: buf, updatedAt: row.updated_at };
}

export function deleteProgramCover(): ProgramConfig {
  deleteCoverStmt.run();
  return getProgramConfig();
}

export function getProgramConfig(): ProgramConfig {
  const lang = getSetting('default_language', 'en');
  const coverMeta = getCoverMetaStmt.get() as { updated_at: string } | undefined;
  const coverVersion = coverMeta?.updated_at
    ? encodeURIComponent(coverMeta.updated_at)
    : null;
  return {
    name: getSetting('program_name', DEFAULT_SETTINGS.program_name),
    nameMl: getSetting('program_name_ml', DEFAULT_SETTINGS.program_name_ml),
    date: getSetting('program_date', DEFAULT_SETTINGS.program_date),
    dateMl: getSetting('program_date_ml', DEFAULT_SETTINGS.program_date_ml),
    venue: getSetting('program_venue', DEFAULT_SETTINGS.program_venue),
    venueMl: getSetting('program_venue_ml', DEFAULT_SETTINGS.program_venue_ml),
    defaultLanguage: lang === 'ml' ? 'ml' : 'en',
    registrationOpen: getSetting('registration_open', 'true') === 'true',
    coverImageUrl: coverVersion ? `/api/program/cover?v=${coverVersion}` : null,
  };
}

export function updateProgramConfig(input: Partial<ProgramConfig>): ProgramConfig {
  if (typeof input.name === 'string' && input.name.trim()) {
    upsertSettingStmt.run('program_name', cleanText(input.name, 120));
  }
  if (typeof input.nameMl === 'string' && input.nameMl.trim()) {
    upsertSettingStmt.run('program_name_ml', cleanText(input.nameMl, 120));
  }
  if (typeof input.date === 'string' && input.date.trim()) {
    upsertSettingStmt.run('program_date', cleanText(input.date, 120));
  }
  if (typeof input.dateMl === 'string' && input.dateMl.trim()) {
    upsertSettingStmt.run('program_date_ml', cleanText(input.dateMl, 120));
  }
  if (typeof input.venue === 'string' && input.venue.trim()) {
    upsertSettingStmt.run('program_venue', cleanText(input.venue, 160));
  }
  if (typeof input.venueMl === 'string' && input.venueMl.trim()) {
    upsertSettingStmt.run('program_venue_ml', cleanText(input.venueMl, 160));
  }
  if (input.defaultLanguage === 'en' || input.defaultLanguage === 'ml') {
    upsertSettingStmt.run('default_language', input.defaultLanguage);
  }
  if (typeof input.registrationOpen === 'boolean') {
    upsertSettingStmt.run('registration_open', input.registrationOpen ? 'true' : 'false');
  }
  return getProgramConfig();
}

// --- Username & Password Authentication + Shared User Accounts ---

interface AdminUserRow {
  id: number;
  username: string;
  normalized_username: string;
  password_hash: string;
  role: AccessRole;
  label: string;
  added_by: string;
  created_at: string;
  updated_at: string;
}

const countAdminUsersStmt = db.prepare('SELECT COUNT(*) AS cnt FROM admin_users');
const getAdminByNormUsernameStmt = db.prepare(
  'SELECT * FROM admin_users WHERE normalized_username = ?'
);
const getAdminByIdStmt = db.prepare('SELECT * FROM admin_users WHERE id = ?');
const listAdminUsersStmt = db.prepare(
  "SELECT * FROM admin_users ORDER BY CASE WHEN role = 'owner' THEN 0 ELSE 1 END, id ASC"
);
const insertAdminUserStmt = db.prepare(`
  INSERT INTO admin_users (
    username, normalized_username, password_hash, role, label, added_by, created_at, updated_at
  ) VALUES (?, ?, ?, ?, ?, ?, ?, ?)
`);
const updateAdminRoleLabelStmt = db.prepare(
  'UPDATE admin_users SET role = ?, label = ?, updated_at = ? WHERE id = ? AND role != ?'
);
const updateAdminPasswordStmt = db.prepare(
  'UPDATE admin_users SET password_hash = ?, updated_at = ? WHERE id = ? AND role != ?'
);
const deleteAdminUserStmt = db.prepare(
  'DELETE FROM admin_users WHERE id = ? AND role != ?'
);

function getEnvAdminCredentials(): { username: string; password: string } | null {
  const pass = process.env.ADMIN_PASSWORD?.trim();
  if (!pass) return null;
  const user = process.env.ADMIN_USERNAME?.trim() || 'admin';
  return { username: user, password: pass };
}

function normalizeUsername(raw: string): string {
  return raw.trim().toLowerCase();
}

function isValidUsernameFormat(username: string): boolean {
  return /^[a-zA-Z0-9._-]{3,40}$/.test(username);
}

function hashPassword(password: string): string {
  const salt = crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(password, salt, 64).toString('hex');
  return `${salt}:${derived}`;
}

function verifyPasswordHash(password: string, stored: string): boolean {
  const parts = stored.split(':');
  if (parts.length !== 2) return false;
  const [salt, keyHex] = parts;
  if (!salt || !keyHex) return false;
  const derived = crypto.scryptSync(password, salt, 64);
  const storedBuf = Buffer.from(keyHex, 'hex');
  if (derived.length !== storedBuf.length) return false;
  return crypto.timingSafeEqual(derived, storedBuf);
}

function timingSafeStringEqual(a: string, b: string): boolean {
  const hashA = crypto.createHash('sha256').update(a).digest();
  const hashB = crypto.createHash('sha256').update(b).digest();
  return crypto.timingSafeEqual(hashA, hashB);
}

export function getAdminAuthStatus(): { needsSetup: boolean; envConfigured: boolean } {
  const envCreds = getEnvAdminCredentials();
  if (envCreds) {
    return { needsSetup: false, envConfigured: true };
  }
  const countRow = countAdminUsersStmt.get() as { cnt: number };
  return { needsSetup: Number(countRow?.cnt ?? 0) === 0, envConfigured: false };
}

export function claimInitialOwnerAccount(
  usernameRaw: string,
  password: string
): { ok: true; user: { id: number; username: string; role: AccessRole } } | { ok: false; reason: string } {
  if (getEnvAdminCredentials()) {
    return { ok: false, reason: 'Primary admin credentials are already configured on the server.' };
  }
  const username = usernameRaw.trim();
  if (!isValidUsernameFormat(username)) {
    return {
      ok: false,
      reason: 'Username must be 3–40 characters (letters, numbers, ., _, - only).',
    };
  }
  if (password.length < 6 || password.length > 128) {
    return { ok: false, reason: 'Password must be between 6 and 128 characters.' };
  }

  db.exec('BEGIN IMMEDIATE');
  try {
    const countRow = countAdminUsersStmt.get() as { cnt: number };
    if (Number(countRow?.cnt ?? 0) > 0) {
      db.exec('ROLLBACK');
      return { ok: false, reason: 'Primary admin account has already been set up.' };
    }
    const now = new Date().toISOString();
    const res = insertAdminUserStmt.run(
      username,
      normalizeUsername(username),
      hashPassword(password),
      'owner',
      'Primary Admin',
      'system',
      now,
      now
    );
    db.exec('COMMIT');
    return {
      ok: true,
      user: {
        id: Number(res.lastInsertRowid),
        username,
        role: 'owner',
      },
    };
  } catch {
    try {
      db.exec('ROLLBACK');
    } catch {
      // ignore
    }
    return { ok: false, reason: 'Could not complete initial setup.' };
  }
}

export function authenticateAdminLogin(
  usernameRaw: string,
  password: string
): { id: number; username: string; role: AccessRole; isEnv: boolean } | null {
  const username = usernameRaw.trim();
  if (!username || !password) return null;

  // 1. Check server env primary admin override first
  const envCreds = getEnvAdminCredentials();
  if (envCreds && normalizeUsername(username) === normalizeUsername(envCreds.username)) {
    if (timingSafeStringEqual(password, envCreds.password)) {
      return { id: 0, username: envCreds.username, role: 'owner', isEnv: true };
    }
    return null;
  }

  // 2. Check SQLite admin_users (owner + shared access accounts)
  const row = getAdminByNormUsernameStmt.get(
    normalizeUsername(username)
  ) as unknown as AdminUserRow | undefined;

  if (!row) return null;
  if (!verifyPasswordHash(password, row.password_hash)) return null;

  return {
    id: row.id,
    username: row.username,
    role: row.role,
    isEnv: false,
  };
}

export interface VerifiedSession {
  id: number;
  username: string;
  email?: string;
  role: AccessRole;
  isEnv: boolean;
  authType?: 'google' | 'password';
}

// --- Google Email Access & Shared Email Allowlist ---

interface SharedEmailRow {
  id: number;
  email: string;
  role: SharedRole;
  label: string;
  added_by: string;
  created_at: string;
  updated_at: string;
}

const getSharedEmailByAddressStmt = db.prepare(
  'SELECT * FROM shared_emails WHERE email = ?'
);
const getSharedEmailByIdStmt = db.prepare(
  'SELECT * FROM shared_emails WHERE id = ?'
);
const listSharedEmailsStmt = db.prepare(
  'SELECT * FROM shared_emails ORDER BY id ASC'
);
const insertSharedEmailStmt = db.prepare(`
  INSERT INTO shared_emails (email, role, label, added_by, created_at, updated_at)
  VALUES (?, ?, ?, ?, ?, ?)
`);
const updateSharedEmailStmt = db.prepare(
  'UPDATE shared_emails SET role = ?, label = ?, updated_at = ? WHERE id = ?'
);
const deleteSharedEmailStmt = db.prepare(
  'DELETE FROM shared_emails WHERE id = ?'
);

export function getOwnerEmail(): string {
  const envEmail = process.env.ADMIN_OWNER_EMAIL?.trim().toLowerCase();
  if (envEmail && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(envEmail)) {
    return envEmail;
  }
  return 'muhammedjaisal23@gmail.com';
}

function isValidEmailAddress(email: string): boolean {
  return email.length >= 5 && email.length <= 160 && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
}

export function resolveEmailAccess(emailRaw: string): VerifiedSession | null {
  const email = emailRaw.trim().toLowerCase();
  if (!isValidEmailAddress(email)) return null;

  if (email === getOwnerEmail()) {
    return {
      id: 0,
      username: email,
      email,
      role: 'owner',
      isEnv: false,
      authType: 'google',
    };
  }

  const row = getSharedEmailByAddressStmt.get(email) as unknown as SharedEmailRow | undefined;
  if (!row) return null;

  return {
    id: row.id,
    username: row.email,
    email: row.email,
    role: row.role,
    isEnv: false,
    authType: 'google',
  };
}

export function listSharedEmails(): SharedEmailAccount[] {
  const ownerEmail = getOwnerEmail();
  const list: SharedEmailAccount[] = [
    {
      id: '0',
      email: ownerEmail,
      role: 'owner',
      label: 'Primary Owner',
      addedBy: 'system',
      createdAt: '',
    },
  ];
  const rows = listSharedEmailsStmt.all() as unknown as SharedEmailRow[];
  for (const r of rows) {
    list.push({
      id: String(r.id),
      email: r.email,
      role: r.role,
      label: r.label,
      addedBy: r.added_by,
      createdAt: r.created_at,
    });
  }
  return list;
}

export function createSharedEmail(params: {
  email: string;
  role: SharedRole;
  label: string;
  addedBy: string;
}):
  | { ok: true; account: SharedEmailAccount }
  | { ok: false; code: 'VALIDATION' | 'DUPLICATE'; reason: string } {
  const email = params.email.trim().toLowerCase();
  if (!isValidEmailAddress(email)) {
    return { ok: false, code: 'VALIDATION', reason: 'Please enter a valid email address.' };
  }
  if (email === getOwnerEmail()) {
    return { ok: false, code: 'DUPLICATE', reason: 'This email already has Primary Owner access.' };
  }
  const role: SharedRole = params.role === 'admin' ? 'admin' : 'scanner';
  const label = cleanText(params.label || '', 80);
  const now = new Date().toISOString();

  try {
    const res = insertSharedEmailStmt.run(email, role, label, params.addedBy, now, now);
    return {
      ok: true,
      account: {
        id: String(res.lastInsertRowid),
        email,
        role,
        label,
        addedBy: params.addedBy,
        createdAt: now,
      },
    };
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : String(err);
    if (msg.includes('UNIQUE constraint failed')) {
      return { ok: false, code: 'DUPLICATE', reason: 'This email already has shared access.' };
    }
    throw err;
  }
}

export function updateSharedEmail(
  id: number,
  updates: { role?: SharedRole; label?: string }
): { ok: boolean; reason?: string } {
  if (!Number.isInteger(id) || id <= 0) return { ok: false, reason: 'Invalid email access ID.' };
  const existing = getSharedEmailByIdStmt.get(id) as unknown as SharedEmailRow | undefined;
  if (!existing) return { ok: false, reason: 'Email entry not found.' };

  const nextRole: SharedRole =
    updates.role === 'admin' || updates.role === 'scanner' ? updates.role : existing.role;
  const nextLabel =
    typeof updates.label === 'string' ? cleanText(updates.label, 80) : existing.label;
  const now = new Date().toISOString();

  updateSharedEmailStmt.run(nextRole, nextLabel, now, id);
  return { ok: true };
}

export function deleteSharedEmail(id: number): boolean {
  if (!Number.isInteger(id) || id <= 0) return false;
  const res = deleteSharedEmailStmt.run(id);
  return Number(res.changes) === 1;
}

export function createSessionToken(user: VerifiedSession): string {
  const payload = Buffer.from(
    JSON.stringify({
      sub: user.id,
      username: user.username,
      email: user.email || '',
      role: user.role,
      isEnv: user.isEnv,
      authType: user.authType || 'password',
      iat: Date.now(),
      exp: Date.now() + 12 * 60 * 60 * 1000,
      nonce: crypto.randomBytes(12).toString('hex'),
    })
  ).toString('base64url');
  const sig = crypto
    .createHmac('sha256', SESSION_SECRET)
    .update(payload)
    .digest('base64url');
  return `${payload}.${sig}`;
}

export function verifySessionToken(token: string): VerifiedSession | null {
  const parts = token.split('.');
  if (parts.length !== 2) return null;
  const [payload, sig] = parts;
  if (!payload || !sig) return null;
  const expectedSig = crypto
    .createHmac('sha256', SESSION_SECRET)
    .update(payload)
    .digest('base64url');
  const sigBuf = Buffer.from(sig);
  const expBuf = Buffer.from(expectedSig);
  if (sigBuf.length !== expBuf.length || !crypto.timingSafeEqual(sigBuf, expBuf)) {
    return null;
  }

  try {
    const parsed = JSON.parse(Buffer.from(payload, 'base64url').toString('utf8')) as {
      sub?: number;
      username?: string;
      email?: string;
      role?: AccessRole;
      isEnv?: boolean;
      authType?: 'google' | 'password';
      exp?: number;
    };
    if (typeof parsed.exp !== 'number' || parsed.exp <= Date.now()) {
      return null;
    }

    if (parsed.authType === 'google') {
      if (typeof parsed.email !== 'string' || !parsed.email) return null;
      // Live DB re-check so revoking a shared email or changing role applies immediately
      return resolveEmailAccess(parsed.email);
    }

    if (parsed.isEnv === true) {
      const envCreds = getEnvAdminCredentials();
      if (!envCreds) return null;
      return { id: 0, username: envCreds.username, role: 'owner', isEnv: true, authType: 'password' };
    }

    if (typeof parsed.sub !== 'number') return null;
    // Live DB re-check ensures revoked accounts or role updates apply immediately
    const freshUser = getAdminByIdStmt.get(parsed.sub) as unknown as AdminUserRow | undefined;
    if (!freshUser) return null;

    return {
      id: freshUser.id,
      username: freshUser.username,
      role: freshUser.role,
      isEnv: false,
      authType: 'password',
    };
  } catch {
    return null;
  }
}

export function listSharedUsers(): SharedUserAccount[] {
  const rows = listAdminUsersStmt.all() as unknown as AdminUserRow[];
  const list: SharedUserAccount[] = [];

  const envCreds = getEnvAdminCredentials();
  if (envCreds) {
    list.push({
      id: 0,
      username: envCreds.username,
      role: 'owner',
      label: 'Server Secret Admin',
      addedBy: 'env',
      createdAt: new Date().toISOString(),
    });
  }

  for (const r of rows) {
    list.push({
      id: r.id,
      username: r.username,
      role: r.role,
      label: r.label,
      addedBy: r.added_by,
      createdAt: r.created_at,
    });
  }
  return list;
}

export function createSharedUser(params: {
  username: string;
  password: string;
  role: SharedRole;
  label: string;
  addedBy: string;
}): { ok: true; user: SharedUserAccount } | { ok: false; code: 'VALIDATION' | 'DUPLICATE'; reason: string } {
  const username = params.username.trim();
  if (!isValidUsernameFormat(username)) {
    return {
      ok: false,
      code: 'VALIDATION',
      reason: 'Username must be 3–40 characters (letters, numbers, ., _, - only).',
    };
  }
  if (params.password.length < 6 || params.password.length > 128) {
    return {
      ok: false,
      code: 'VALIDATION',
      reason: 'Password must be between 6 and 128 characters.',
    };
  }
  const role: SharedRole = params.role === 'admin' ? 'admin' : 'scanner';
  const label = cleanText(params.label || '', 80);

  const envCreds = getEnvAdminCredentials();
  if (envCreds && normalizeUsername(username) === normalizeUsername(envCreds.username)) {
    return { ok: false, code: 'DUPLICATE', reason: 'That username is already taken.' };
  }

  const now = new Date().toISOString();
  try {
    const res = insertAdminUserStmt.run(
      username,
      normalizeUsername(username),
      hashPassword(params.password),
      role,
      label,
      params.addedBy,
      now,
      now
    );
    return {
      ok: true,
      user: {
        id: Number(res.lastInsertRowid),
        username,
        role,
        label,
        addedBy: params.addedBy,
        createdAt: now,
      },
    };
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : String(err);
    if (msg.includes('UNIQUE constraint failed')) {
      return { ok: false, code: 'DUPLICATE', reason: 'That username is already taken.' };
    }
    throw err;
  }
}

export function updateSharedUser(
  id: number,
  updates: { role?: SharedRole; label?: string; password?: string }
): { ok: boolean; reason?: string } {
  if (!Number.isInteger(id) || id <= 0) return { ok: false, reason: 'Invalid account ID.' };
  const existing = getAdminByIdStmt.get(id) as unknown as AdminUserRow | undefined;
  if (!existing) return { ok: false, reason: 'Account not found.' };
  if (existing.role === 'owner') return { ok: false, reason: 'Primary owner cannot be modified here.' };

  const now = new Date().toISOString();
  const nextRole: SharedRole =
    updates.role === 'admin' || updates.role === 'scanner'
      ? updates.role
      : existing.role === 'admin'
      ? 'admin'
      : 'scanner';
  const nextLabel =
    typeof updates.label === 'string' ? cleanText(updates.label, 80) : existing.label;

  updateAdminRoleLabelStmt.run(nextRole, nextLabel, now, id, 'owner');

  if (typeof updates.password === 'string' && updates.password.length > 0) {
    if (updates.password.length < 6 || updates.password.length > 128) {
      return { ok: false, reason: 'Password must be between 6 and 128 characters.' };
    }
    updateAdminPasswordStmt.run(hashPassword(updates.password), now, id, 'owner');
  }

  return { ok: true };
}

export function deleteSharedUser(id: number): boolean {
  if (!Number.isInteger(id) || id <= 0) return false;
  const res = deleteAdminUserStmt.run(id, 'owner');
  return Number(res.changes) === 1;
}

// --- Registration & QR Ticket Logic ---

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

function buildQrToken(ticketNumber: string): string {
  const mac = crypto
    .createHmac('sha256', getTicketSecret())
    .update(`PE1:${ticketNumber}`)
    .digest('hex')
    .slice(0, 12)
    .toUpperCase();
  return `PE1:${ticketNumber}:${mac}`;
}

function verifyQrTokenSignature(token: string): string | null {
  const trimmed = token.trim();
  const parts = trimmed.split(':');
  if (parts.length !== 3 || parts[0] !== 'PE1') return null;
  const ticketNumber = parts[1].toUpperCase();
  const providedMac = parts[2].toUpperCase();
  const expectedToken = buildQrToken(ticketNumber);
  const expectedMac = expectedToken.split(':')[2];
  if (providedMac.length !== expectedMac.length) return null;
  const match = crypto.timingSafeEqual(Buffer.from(providedMac), Buffer.from(expectedMac));
  return match ? ticketNumber : null;
}

interface RegistrationRow {
  id: number;
  ticket_number: string;
  qr_token: string;
  name: string;
  phone: string;
  student_class: string;
  institution: string;
  place: string;
  checked_in: number;
  checked_in_at: string | null;
  checked_in_by: string;
  created_at: string;
}

function mapRow(row: RegistrationRow): TicketRecord {
  return {
    id: String(row.id),
    ticketNumber: row.ticket_number,
    qrToken: row.qr_token,
    name: row.name,
    phone: row.phone,
    studentClass: row.student_class,
    institution: row.institution,
    place: row.place,
    checkedIn: row.checked_in === 1,
    checkedInAt: row.checked_in_at,
    checkedInBy: row.checked_in_by || '',
    createdAt: row.created_at,
  };
}

const insertRegistrationStmt = db.prepare(`
  INSERT INTO registrations (
    ticket_number,
    qr_token,
    name,
    normalized_name,
    phone,
    normalized_phone,
    student_class,
    institution,
    place,
    checked_in,
    checked_in_at,
    checked_in_by,
    created_at
  ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 0, NULL, '', ?)
`);

const getByIdStmt = db.prepare('SELECT * FROM registrations WHERE id = ?');
const getByTicketStmt = db.prepare('SELECT * FROM registrations WHERE UPPER(ticket_number) = ?');
const getByQrTokenStmt = db.prepare('SELECT * FROM registrations WHERE qr_token = ?');
const markCheckInAtomicStmt = db.prepare(
  'UPDATE registrations SET checked_in = 1, checked_in_at = ?, checked_in_by = ? WHERE id = ? AND checked_in = 0'
);
const listRegistrationsStmt = db.prepare('SELECT * FROM registrations ORDER BY id DESC');
const deleteRegistrationStmt = db.prepare('DELETE FROM registrations WHERE id = ?');
const countStatsStmt = db.prepare(`
  SELECT
    COUNT(*) AS total,
    COALESCE(SUM(CASE WHEN checked_in = 1 THEN 1 ELSE 0 END), 0) AS attended
  FROM registrations
`);

export type RegisterOutcome =
  | { ok: true; ticket: TicketRecord }
  | { ok: false; code: 'CLOSED' | 'VALIDATION' | 'DUPLICATE'; message: string };

export function createRegistration(input: StudentRegistrationInput): RegisterOutcome {
  const config = getProgramConfig();
  if (!config.registrationOpen) {
    return { ok: false, code: 'CLOSED', message: 'Registration is currently closed.' };
  }

  const name = cleanText(input.name ?? '', 100);
  const rawPhone = cleanText(input.phone ?? '', 30);
  const studentClass = cleanText(input.studentClass ?? '', 20);
  const institution = cleanText(input.institution ?? '', 120);
  const place = cleanText(input.place ?? '', 80);

  const normalizedName = normalizeName(name);
  const normalizedPhone = normalizePhone(rawPhone);

  if (!name || !studentClass || !institution || !place) {
    return { ok: false, code: 'VALIDATION', message: 'All fields are required.' };
  }
  if (normalizedPhone.length < 7 || normalizedPhone.length > 15) {
    return { ok: false, code: 'VALIDATION', message: 'Please enter a valid phone number.' };
  }

  const createdAt = new Date().toISOString();

  db.exec('BEGIN IMMEDIATE');
  try {
    const seqRow = getSettingStmt.get('ticket_seq') as { value: string } | undefined;
    const nextSeq = (seqRow ? parseInt(seqRow.value, 10) : 1000) + 1;
    const ticketNumber = `PE-${String(nextSeq).padStart(4, '0')}`;
    const qrToken = buildQrToken(ticketNumber);

    const result = insertRegistrationStmt.run(
      ticketNumber,
      qrToken,
      name,
      normalizedName,
      normalizedPhone,
      normalizedPhone,
      studentClass,
      institution,
      place,
      createdAt
    );

    upsertSettingStmt.run('ticket_seq', String(nextSeq));
    db.exec('COMMIT');

    const inserted = getByIdStmt.get(Number(result.lastInsertRowid)) as unknown as RegistrationRow;
    return { ok: true, ticket: mapRow(inserted) };
  } catch (err: unknown) {
    try {
      db.exec('ROLLBACK');
    } catch {
      // ignore
    }
    const msg = err instanceof Error ? err.message : String(err);
    if (msg.includes('UNIQUE constraint failed')) {
      return {
        ok: false,
        code: 'DUPLICATE',
        message: 'This name and phone number are already registered.',
      };
    }
    throw err;
  }
}

export function listAllRegistrations(search?: string, status?: string): {
  registrations: TicketRecord[];
  stats: AdminStats;
} {
  const statsRow = countStatsStmt.get() as { total: number; attended: number };
  const total = Number(statsRow?.total ?? 0);
  const attended = Number(statsRow?.attended ?? 0);
  const stats: AdminStats = {
    total,
    attended,
    pending: Math.max(0, total - attended),
  };

  let rows = (listRegistrationsStmt.all() as unknown as RegistrationRow[]).map(mapRow);

  if (status === 'attended') {
    rows = rows.filter((r) => r.checkedIn);
  } else if (status === 'pending') {
    rows = rows.filter((r) => !r.checkedIn);
  }

  if (search && search.trim().length > 0) {
    const q = search.trim().toLowerCase();
    rows = rows.filter(
      (r) =>
        r.name.toLowerCase().includes(q) ||
        r.phone.toLowerCase().includes(q) ||
        r.ticketNumber.toLowerCase().includes(q) ||
        r.studentClass.toLowerCase().includes(q) ||
        r.institution.toLowerCase().includes(q) ||
        r.place.toLowerCase().includes(q)
    );
  }

  return { registrations: rows, stats };
}

export function performCheckIn(
  code: string,
  manual = false,
  staffUsername = ''
): CheckInResult {
  const trimmed = (code ?? '').trim();
  if (!trimmed || trimmed.length > 200) {
    return { status: 'invalid', message: 'Invalid ticket' };
  }

  let row: RegistrationRow | undefined;

  if (trimmed.toUpperCase().startsWith('PE1:')) {
    const verifiedTicketNumber = verifyQrTokenSignature(trimmed);
    if (!verifiedTicketNumber) {
      return { status: 'invalid', message: 'Invalid ticket signature' };
    }
    row = getByQrTokenStmt.get(trimmed.toUpperCase()) as unknown as RegistrationRow | undefined;
  } else if (manual) {
    row = getByTicketStmt.get(trimmed.toUpperCase()) as unknown as RegistrationRow | undefined;
  } else {
    return { status: 'invalid', message: 'Invalid QR code format' };
  }

  if (!row) {
    return { status: 'invalid', message: 'Ticket not found' };
  }

  if (row.checked_in === 1) {
    return {
      status: 'already_checked_in',
      registration: mapRow(row),
    };
  }

  const nowIso = new Date().toISOString();
  const updateResult = markCheckInAtomicStmt.run(nowIso, staffUsername, row.id);
  const freshRow = getByIdStmt.get(row.id) as unknown as RegistrationRow;

  if (Number(updateResult.changes) === 1) {
    return {
      status: 'checked_in',
      registration: mapRow(freshRow),
    };
  }

  return {
    status: 'already_checked_in',
    registration: mapRow(freshRow),
  };
}

export function deleteRegistrationById(id: number): boolean {
  if (!Number.isInteger(id) || id <= 0) return false;
  const res = deleteRegistrationStmt.run(id);
  return Number(res.changes) === 1;
}

function escapeCsvCell(value: string): string {
  const str = String(value ?? '');
  const neutralized = /^[=+\-@\t\r]/.test(str) ? `'${str}` : str;
  if (/[",\n\r]/.test(neutralized)) {
    return `"${neutralized.replace(/"/g, '""')}"`;
  }
  return neutralized;
}

export function exportRegistrationsCsv(): string {
  const rows = (listRegistrationsStmt.all() as unknown as RegistrationRow[]).map(mapRow);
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

  return '\uFEFF' + lines.join('\r\n');
}
