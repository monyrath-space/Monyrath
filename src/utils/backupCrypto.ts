import type { AlbumPhoto, EventAlbum, NgoPage, NgoProject, TrashItem } from '../types';

export const BACKUP_SCHEMA_VERSION = 1;
export const BACKUP_ENCRYPTED_FORMAT = 'ngo-archive-encrypted-backup-v1';
export const BACKUP_PLAIN_FORMAT = 'ngo-archive-backup-v1';
const PBKDF2_ITERATIONS = 210_000;

export interface ArchiveBackupData {
  page: NgoPage;
  projects: NgoProject[];
  albums: EventAlbum[];
  photos: AlbumPhoto[];
  trashItems: TrashItem[];
}

export interface ArchiveBackupCounts {
  projects: number;
  albums: number;
  photos: number;
  annualTargets: number;
  trashItems: number;
}

export interface ArchiveBackupEnvelope {
  format: typeof BACKUP_PLAIN_FORMAT;
  schemaVersion: number;
  createdAt: string;
  organizationName: string;
  counts: ArchiveBackupCounts;
  checksumSha256: string;
  data: ArchiveBackupData;
}

export interface EncryptedArchiveBackupEnvelope {
  format: typeof BACKUP_ENCRYPTED_FORMAT;
  schemaVersion: number;
  createdAt: string;
  organizationName: string;
  counts: ArchiveBackupCounts;
  cipher: 'AES-256-GCM';
  kdf: 'PBKDF2-SHA256';
  iterations: number;
  saltBase64: string;
  ivBase64: string;
  ciphertextBase64: string;
}

export interface VerifiedBackupResult {
  encrypted: boolean;
  createdAt: string;
  organizationName: string;
  counts: ArchiveBackupCounts;
  checksumSha256: string;
  data: ArchiveBackupData;
}

function bytesToBase64(bytes: Uint8Array): string {
  if (typeof Buffer !== 'undefined') {
    return Buffer.from(bytes).toString('base64');
  }
  let binary = '';
  for (let i = 0; i < bytes.length; i += 1) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary);
}

function base64ToBytes(base64: string): Uint8Array {
  if (typeof Buffer !== 'undefined') {
    return new Uint8Array(Buffer.from(base64, 'base64'));
  }
  const binary = atob(base64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i += 1) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes;
}

function getSubtleCrypto(): SubtleCrypto {
  const subtle = globalThis.crypto?.subtle;
  if (!subtle) {
    throw new Error('This browser does not support built-in encryption (Web Crypto API).');
  }
  return subtle;
}

export async function sha256Hex(text: string): Promise<string> {
  const subtle = getSubtleCrypto();
  const data = new TextEncoder().encode(text);
  const hashBuffer = await subtle.digest('SHA-256', data);
  return Array.from(new Uint8Array(hashBuffer))
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

export function computeBackupCounts(data: ArchiveBackupData): ArchiveBackupCounts {
  return {
    projects: data.projects.length,
    albums: data.albums.length,
    photos: data.photos.length,
    annualTargets: data.page.annualTargets?.length ?? 0,
    trashItems: data.trashItems.length,
  };
}

function stripTransientFields(data: ArchiveBackupData): ArchiveBackupData {
  // Never store ephemeral blob: preview URLs in portable backups.
  return {
    page: { ...data.page },
    projects: data.projects.map((p) => ({ ...p })),
    albums: data.albums.map((a) => ({ ...a })),
    photos: data.photos.map(({ localPreviewUrl: _drop, ...rest }) => ({ ...rest })),
    trashItems: data.trashItems.map((t) => ({ ...t })),
  };
}

export async function createArchiveBackupEnvelope(
  rawData: ArchiveBackupData,
  createdAt: string = new Date().toISOString()
): Promise<ArchiveBackupEnvelope> {
  const cleanData = stripTransientFields(rawData);
  const canonicalJson = JSON.stringify(cleanData);
  const checksumSha256 = await sha256Hex(canonicalJson);

  return {
    format: BACKUP_PLAIN_FORMAT,
    schemaVersion: BACKUP_SCHEMA_VERSION,
    createdAt,
    organizationName: cleanData.page.name || 'NGO Field Work Update',
    counts: computeBackupCounts(cleanData),
    checksumSha256,
    data: cleanData,
  };
}

async function deriveAesKey(
  passphrase: string,
  salt: Uint8Array,
  iterations: number
): Promise<CryptoKey> {
  const subtle = getSubtleCrypto();
  const keyMaterial = await subtle.importKey(
    'raw',
    new TextEncoder().encode(passphrase),
    'PBKDF2',
    false,
    ['deriveKey']
  );
  return subtle.deriveKey(
    {
      name: 'PBKDF2',
      salt: salt as BufferSource,
      iterations,
      hash: 'SHA-256',
    },
    keyMaterial,
    { name: 'AES-GCM', length: 256 },
    false,
    ['encrypt', 'decrypt']
  );
}

export async function encryptArchiveBackup(
  rawData: ArchiveBackupData,
  passphrase: string,
  createdAt: string = new Date().toISOString()
): Promise<EncryptedArchiveBackupEnvelope> {
  if (passphrase.trim().length < 8) {
    throw new Error('Use a backup passphrase of at least 8 characters.');
  }
  const plainEnvelope = await createArchiveBackupEnvelope(rawData, createdAt);
  const subtle = getSubtleCrypto();
  const salt = globalThis.crypto.getRandomValues(new Uint8Array(16));
  const iv = globalThis.crypto.getRandomValues(new Uint8Array(12));
  const key = await deriveAesKey(passphrase, salt, PBKDF2_ITERATIONS);
  const encoded = new TextEncoder().encode(JSON.stringify(plainEnvelope));
  const ciphertext = await subtle.encrypt({ name: 'AES-GCM', iv }, key, encoded);

  return {
    format: BACKUP_ENCRYPTED_FORMAT,
    schemaVersion: BACKUP_SCHEMA_VERSION,
    createdAt: plainEnvelope.createdAt,
    organizationName: plainEnvelope.organizationName,
    counts: plainEnvelope.counts,
    cipher: 'AES-256-GCM',
    kdf: 'PBKDF2-SHA256',
    iterations: PBKDF2_ITERATIONS,
    saltBase64: bytesToBase64(salt),
    ivBase64: bytesToBase64(iv),
    ciphertextBase64: bytesToBase64(new Uint8Array(ciphertext)),
  };
}

function validatePlainBackupShape(value: unknown): ArchiveBackupEnvelope {
  if (!value || typeof value !== 'object') {
    throw new Error('Invalid backup file format.');
  }
  const env = value as Partial<ArchiveBackupEnvelope>;
  if (env.format !== BACKUP_PLAIN_FORMAT || !env.data || typeof env.checksumSha256 !== 'string') {
    throw new Error('This file is not a supported NGO archive backup.');
  }
  const d = env.data;
  if (
    !d.page ||
    typeof d.page !== 'object' ||
    !Array.isArray(d.projects) ||
    !Array.isArray(d.albums) ||
    !Array.isArray(d.photos) ||
    !Array.isArray(d.trashItems)
  ) {
    throw new Error('Backup file is missing required archive collections.');
  }
  return env as ArchiveBackupEnvelope;
}

export function isEncryptedBackupText(rawText: string): boolean {
  try {
    const parsed = JSON.parse(rawText) as { format?: string };
    return parsed?.format === BACKUP_ENCRYPTED_FORMAT;
  } catch {
    return false;
  }
}

export async function decryptAndVerifyArchiveBackup(
  rawText: string,
  passphrase?: string
): Promise<VerifiedBackupResult> {
  let parsed: unknown;
  try {
    parsed = JSON.parse(rawText);
  } catch {
    throw new Error('Backup file could not be read as valid JSON.');
  }

  let encrypted = false;
  let plainEnvelope: ArchiveBackupEnvelope;

  if ((parsed as { format?: string })?.format === BACKUP_ENCRYPTED_FORMAT) {
    encrypted = true;
    if (!passphrase || passphrase.length === 0) {
      throw new Error('Enter the passphrase to unlock and verify this encrypted backup.');
    }
    const env = parsed as Partial<EncryptedArchiveBackupEnvelope>;
    if (
      !env.saltBase64 ||
      !env.ivBase64 ||
      !env.ciphertextBase64 ||
      typeof env.iterations !== 'number' ||
      env.iterations < 10_000
    ) {
      throw new Error('Encrypted backup file is incomplete or corrupted.');
    }
    try {
      const salt = base64ToBytes(env.saltBase64);
      const iv = base64ToBytes(env.ivBase64);
      const ciphertext = base64ToBytes(env.ciphertextBase64);
      const key = await deriveAesKey(passphrase, salt, env.iterations);
      const decryptedBuffer = await getSubtleCrypto().decrypt(
        { name: 'AES-GCM', iv: iv as BufferSource },
        key,
        ciphertext as BufferSource
      );
      const decryptedText = new TextDecoder().decode(decryptedBuffer);
      plainEnvelope = validatePlainBackupShape(JSON.parse(decryptedText));
    } catch {
      throw new Error('Incorrect passphrase or backup file has been modified.');
    }
  } else {
    plainEnvelope = validatePlainBackupShape(parsed);
  }

  const computedChecksum = await sha256Hex(JSON.stringify(plainEnvelope.data));
  if (computedChecksum !== plainEnvelope.checksumSha256) {
    throw new Error('Backup integrity check failed: checksum mismatch. File may be corrupted or altered.');
  }

  return {
    encrypted,
    createdAt: plainEnvelope.createdAt,
    organizationName: plainEnvelope.organizationName,
    counts: computeBackupCounts(plainEnvelope.data),
    checksumSha256: computedChecksum,
    data: plainEnvelope.data,
  };
}
