import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';

interface FirebaseJwk {
  kid?: string;
  kty?: string;
  alg?: string;
  use?: string;
  n?: string;
  e?: string;
}

export interface VerifiedFirebaseIdentity {
  uid: string;
  email: string;
  name: string;
  picture: string;
}

const JWKS_URL =
  'https://www.googleapis.com/service_accounts/v1/jwk/securetoken@system.gserviceaccount.com';

let cachedProjectId: string | null = null;
let cachedKeys: Map<string, crypto.KeyObject> = new Map();
let cacheExpiresAt = 0;

function getFirebaseProjectId(): string {
  if (cachedProjectId) return cachedProjectId;
  const cfgPath = path.resolve(process.cwd(), 'firebase-applet-config.json');
  const raw = fs.readFileSync(cfgPath, 'utf8');
  const parsed = JSON.parse(raw) as { projectId?: string };
  if (!parsed.projectId || typeof parsed.projectId !== 'string') {
    throw new Error('Firebase projectId is missing in firebase-applet-config.json');
  }
  cachedProjectId = parsed.projectId.trim();
  return cachedProjectId;
}

async function fetchFirebasePublicKeys(forceRefresh = false): Promise<Map<string, crypto.KeyObject>> {
  const now = Date.now();
  if (!forceRefresh && cachedKeys.size > 0 && now < cacheExpiresAt) {
    return cachedKeys;
  }

  const res = await fetch(JWKS_URL, {
    headers: { Accept: 'application/json' },
  });
  if (!res.ok) {
    throw new Error(`Failed to fetch Firebase public keys (${res.status})`);
  }

  const cacheControl = res.headers.get('cache-control') || '';
  const maxAgeMatch = cacheControl.match(/max-age=(\d+)/i);
  const maxAgeSec = maxAgeMatch ? Math.min(Number(maxAgeMatch[1]), 21600) : 3600;

  const body = (await res.json()) as { keys?: FirebaseJwk[] };
  const nextKeys = new Map<string, crypto.KeyObject>();

  if (Array.isArray(body.keys)) {
    for (const jwk of body.keys) {
      if (jwk.kid && jwk.kty === 'RSA' && jwk.n && jwk.e) {
        const keyObj = crypto.createPublicKey({
          key: jwk as unknown as crypto.JsonWebKey,
          format: 'jwk',
        });
        nextKeys.set(jwk.kid, keyObj);
      }
    }
  }

  if (nextKeys.size === 0) {
    throw new Error('No valid Firebase public keys returned');
  }

  cachedKeys = nextKeys;
  cacheExpiresAt = now + maxAgeSec * 1000;
  return cachedKeys;
}

function decodeBase64UrlJson<T>(segment: string): T | null {
  try {
    const json = Buffer.from(segment, 'base64url').toString('utf8');
    return JSON.parse(json) as T;
  } catch {
    return null;
  }
}

export async function verifyFirebaseIdToken(
  idToken: string
): Promise<VerifiedFirebaseIdentity | null> {
  if (typeof idToken !== 'string') return null;
  const trimmed = idToken.trim();
  const parts = trimmed.split('.');
  if (parts.length !== 3) return null;

  const [headerB64, payloadB64, signatureB64] = parts;
  if (!headerB64 || !payloadB64 || !signatureB64) return null;

  const header = decodeBase64UrlJson<{ alg?: string; kid?: string }>(headerB64);
  if (!header || header.alg !== 'RS256' || typeof header.kid !== 'string' || !header.kid) {
    return null;
  }

  const payload = decodeBase64UrlJson<{
    aud?: string;
    iss?: string;
    sub?: string;
    exp?: number;
    iat?: number;
    auth_time?: number;
    email?: string;
    email_verified?: boolean;
    name?: string;
    picture?: string;
  }>(payloadB64);

  if (!payload) return null;

  const projectId = getFirebaseProjectId();
  const nowSec = Math.floor(Date.now() / 1000);

  if (payload.aud !== projectId) return null;
  if (payload.iss !== `https://securetoken.google.com/${projectId}`) return null;
  if (typeof payload.sub !== 'string' || payload.sub.length === 0 || payload.sub.length > 128) {
    return null;
  }
  if (typeof payload.exp !== 'number' || payload.exp <= nowSec) return null;
  if (typeof payload.iat !== 'number' || payload.iat > nowSec + 300) return null;
  if (typeof payload.auth_time === 'number' && payload.auth_time > nowSec + 300) return null;
  if (payload.email_verified !== true) return null;
  if (typeof payload.email !== 'string' || !payload.email.includes('@')) return null;

  let keys = await fetchFirebasePublicKeys(false);
  let pubKey = keys.get(header.kid);
  if (!pubKey) {
    keys = await fetchFirebasePublicKeys(true);
    pubKey = keys.get(header.kid);
  }
  if (!pubKey) return null;

  const signingInput = Buffer.from(`${headerB64}.${payloadB64}`, 'utf8');
  const signature = Buffer.from(signatureB64, 'base64url');
  const valid = crypto.verify('RSA-SHA256', signingInput, pubKey, signature);
  if (!valid) return null;

  return {
    uid: payload.sub,
    email: payload.email.trim().toLowerCase(),
    name: typeof payload.name === 'string' ? payload.name.trim().slice(0, 100) : '',
    picture: typeof payload.picture === 'string' ? payload.picture.trim().slice(0, 400) : '',
  };
}
