import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import type {
  ActivationHistoryEvent,
  AdminLicenseRecord,
  InstallationRecord,
  LicenseStatus,
  LicenseType,
  PublicLicenseInfo,
} from '../src/types/partyplay';

interface ServerLicenseRecord {
  id: string;
  code: string;
  licenseType: LicenseType;
  status: LicenseStatus;
  maxInstallations: number;
  installations: InstallationRecord[];
  isDemo: boolean;
  customerLabel: string;
  createdAt: string;
  expiresAt: string | null;
  updatedAt: string;
}

interface LicenseDatabase {
  licenses: ServerLicenseRecord[];
  history: ActivationHistoryEvent[];
}

const DATA_DIR = path.resolve(process.cwd(), '.data');
const STORE_PATH = path.join(DATA_DIR, 'licenses-store.json');
const EPHEMERAL_HMAC_SECRET = crypto.randomBytes(32).toString('hex');

function getHmacSecret(): string {
  return process.env.LICENSE_HMAC_SECRET || EPHEMERAL_HMAC_SECRET;
}

const KEY_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';

function randomSegment(length: number): string {
  const bytes = crypto.randomBytes(length);
  let out = '';
  for (let i = 0; i < length; i++) {
    out += KEY_ALPHABET[bytes[i] % KEY_ALPHABET.length];
  }
  return out;
}

export function generateLicenseCode(): string {
  return `PPLAY-${randomSegment(4)}-${randomSegment(4)}-${randomSegment(4)}`;
}

export function generateRecoveryCode(): string {
  return `REC-${randomSegment(4)}-${randomSegment(4)}`;
}

function normalizeCode(raw: string): string {
  return raw.trim().toUpperCase().replace(/\s+/g, '');
}

function isExpiredDate(expiresAt: string | null): boolean {
  if (!expiresAt) return false;
  const ts = Date.parse(expiresAt);
  return Number.isFinite(ts) && ts < Date.now();
}

function computeEffectiveStatus(lic: ServerLicenseRecord): LicenseStatus {
  if (lic.status === 'revoked') return 'revoked';
  if (isExpiredDate(lic.expiresAt)) return 'expired';
  return 'active';
}

function signActivationToken(payload: {
  licenseId: string;
  code: string;
  deviceId: string;
  issuedAt: number;
}): string {
  const encoded = Buffer.from(JSON.stringify(payload), 'utf8').toString('base64url');
  const sig = crypto
    .createHmac('sha256', getHmacSecret())
    .update(encoded)
    .digest('base64url');
  return `${encoded}.${sig}`;
}

function verifyTokenSignature(token: string): {
  licenseId: string;
  code: string;
  deviceId: string;
  issuedAt: number;
} | null {
  const parts = token.split('.');
  if (parts.length !== 2) return null;
  const [encoded, providedSig] = parts;
  const expectedSig = crypto
    .createHmac('sha256', getHmacSecret())
    .update(encoded)
    .digest('base64url');

  const a = Buffer.from(providedSig, 'utf8');
  const b = Buffer.from(expectedSig, 'utf8');
  if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) {
    return null;
  }

  try {
    const parsed = JSON.parse(Buffer.from(encoded, 'base64url').toString('utf8'));
    if (
      typeof parsed.licenseId === 'string' &&
      typeof parsed.code === 'string' &&
      typeof parsed.deviceId === 'string'
    ) {
      return parsed;
    }
    return null;
  } catch {
    return null;
  }
}

class LicenseStore {
  private db: LicenseDatabase;

  constructor() {
    this.db = this.loadOrInitialize();
  }

  private loadOrInitialize(): LicenseDatabase {
    let db: LicenseDatabase | null = null;
    try {
      if (!fs.existsSync(DATA_DIR)) {
        fs.mkdirSync(DATA_DIR, { recursive: true });
      }
      if (fs.existsSync(STORE_PATH)) {
        const raw = fs.readFileSync(STORE_PATH, 'utf8');
        const parsed = JSON.parse(raw) as LicenseDatabase;
        if (Array.isArray(parsed.licenses) && Array.isArray(parsed.history)) {
          db = parsed;
        }
      }
    } catch (err) {
      console.error('Failed to load license store, initializing fresh store:', err);
    }

    const now = new Date().toISOString();
    if (!db) {
      db = { licenses: [], history: [] };
    }

    let changed = false;
    if (!db.licenses.some((l) => l.code === 'PARTY-PLAY-2026')) {
      const stdId = 'lic_standard_party_2026';
      db.licenses.unshift({
        id: stdId,
        code: 'PARTY-PLAY-2026',
        licenseType: 'Lifetime',
        status: 'active',
        maxInstallations: 99,
        installations: [],
        isDemo: false,
        customerLabel: 'Standard PartyPlay Access Code',
        createdAt: now,
        expiresAt: null,
        updatedAt: now,
      });
      db.history.unshift({
        id: `evt_${crypto.randomUUID().slice(0, 8)}`,
        licenseId: stdId,
        code: 'PARTY-PLAY-2026',
        action: 'created',
        detail: 'Standard PartyPlay activation code initialized',
        timestamp: now,
      });
      changed = true;
    }

    const prevLen = db.licenses.length;
    db.licenses = db.licenses.filter((l) => l.code !== 'DEMO-PPLAY-2026-TRIAL');
    if (db.licenses.length !== prevLen) {
      changed = true;
    }

    if (changed) {
      this.save(db);
    }
    return db;
  }

  private save(nextDb: LicenseDatabase = this.db): void {
    try {
      if (!fs.existsSync(DATA_DIR)) {
        fs.mkdirSync(DATA_DIR, { recursive: true });
      }
      const tmpPath = `${STORE_PATH}.${crypto.randomBytes(4).toString('hex')}.tmp`;
      fs.writeFileSync(tmpPath, JSON.stringify(nextDb, null, 2), 'utf8');
      fs.renameSync(tmpPath, STORE_PATH);
    } catch (err) {
      console.error('Failed to persist license store:', err);
    }
  }

  private addHistory(event: Omit<ActivationHistoryEvent, 'id' | 'timestamp'>): void {
    this.db.history.unshift({
      id: `evt_${crypto.randomUUID().slice(0, 8)}`,
      timestamp: new Date().toISOString(),
      ...event,
    });
    if (this.db.history.length > 500) {
      this.db.history = this.db.history.slice(0, 500);
    }
  }

  private toPublicInfo(
    lic: ServerLicenseRecord,
    installation: InstallationRecord,
    activationToken: string
  ): PublicLicenseInfo {
    return {
      valid: true,
      code: lic.code,
      licenseType: lic.licenseType,
      status: computeEffectiveStatus(lic),
      maxInstallations: lic.maxInstallations,
      usedInstallations: lic.installations.length,
      isDemo: lic.isDemo,
      expiresAt: lic.expiresAt,
      activatedAt: installation.activatedAt,
      deviceId: installation.deviceId,
      recoveryCode: installation.recoveryCode,
      activationToken,
    };
  }

  private toAdminRecord(lic: ServerLicenseRecord): AdminLicenseRecord {
    return {
      id: lic.id,
      code: lic.code,
      licenseType: lic.licenseType,
      status: computeEffectiveStatus(lic),
      maxInstallations: lic.maxInstallations,
      usedInstallations: lic.installations.length,
      installations: lic.installations.map(({ deviceId, deviceLabel, activatedAt, lastSeenAt }) => ({
        deviceId,
        deviceLabel,
        activatedAt,
        lastSeenAt,
      })),
      isDemo: lic.isDemo,
      customerLabel: lic.customerLabel,
      createdAt: lic.createdAt,
      expiresAt: lic.expiresAt,
      updatedAt: lic.updatedAt,
    };
  }

  activateLicense(params: {
    code: string;
    deviceId: string;
    deviceLabel: string;
    recoveryCode?: string;
  }): { ok: true; license: PublicLicenseInfo } | { ok: false; status: number; error: string } {
    const cleanCode = normalizeCode(params.code);
    const deviceId = params.deviceId.trim().slice(0, 100);
    const deviceLabel = (params.deviceLabel || 'Smart TV / Browser').trim().slice(0, 80);

    if (!cleanCode || cleanCode.length < 8) {
      return { ok: false, status: 400, error: 'Please enter a valid activation code.' };
    }
    if (!deviceId || deviceId.length < 6) {
      return { ok: false, status: 400, error: 'Device identifier could not be verified.' };
    }

    const lic = this.db.licenses.find((l) => l.code === cleanCode);
    if (!lic) {
      this.addHistory({
        licenseId: 'unknown',
        code: cleanCode,
        action: 'denied',
        detail: 'Invalid activation code attempted',
        deviceId,
        deviceLabel,
      });
      this.save();
      return {
        ok: false,
        status: 404,
        error: 'Activation code not found. Please check your Etsy order receipt for typos.',
      };
    }

    const effectiveStatus = computeEffectiveStatus(lic);
    if (effectiveStatus === 'revoked') {
      this.addHistory({
        licenseId: lic.id,
        code: lic.code,
        action: 'denied',
        detail: 'Attempted activation on a revoked license',
        deviceId,
        deviceLabel,
      });
      this.save();
      return {
        ok: false,
        status: 403,
        error: 'This license key has been disabled or revoked. Please contact Etsy shop support.',
      };
    }

    if (effectiveStatus === 'expired') {
      lic.status = 'expired';
      this.addHistory({
        licenseId: lic.id,
        code: lic.code,
        action: 'denied',
        detail: 'Attempted activation on an expired license',
        deviceId,
        deviceLabel,
      });
      this.save();
      return {
        ok: false,
        status: 403,
        error: 'This license key has expired. Contact support to renew or upgrade to Lifetime.',
      };
    }

    const now = new Date().toISOString();

    // Check if this deviceId is already registered on this license
    const existingDevice = lic.installations.find((inst) => inst.deviceId === deviceId);
    if (existingDevice) {
      existingDevice.lastSeenAt = now;
      existingDevice.deviceLabel = deviceLabel || existingDevice.deviceLabel;
      lic.updatedAt = now;
      this.addHistory({
        licenseId: lic.id,
        code: lic.code,
        action: 'recovered',
        detail: `Existing installation re-verified (${existingDevice.deviceLabel})`,
        deviceId,
        deviceLabel: existingDevice.deviceLabel,
      });
      this.save();
      const token = signActivationToken({
        licenseId: lic.id,
        code: lic.code,
        deviceId,
        issuedAt: Date.now(),
      });
      return { ok: true, license: this.toPublicInfo(lic, existingDevice, token) };
    }

    // Optional recovery code check to rebind an existing slot if browser storage was cleared
    if (params.recoveryCode) {
      const cleanRec = normalizeCode(params.recoveryCode);
      const matchedByRec = lic.installations.find((inst) => inst.recoveryCode === cleanRec);
      if (!matchedByRec) {
        return {
          ok: false,
          status: 403,
          error: 'Recovery code did not match any active installation for this license.',
        };
      }
      matchedByRec.deviceId = deviceId;
      matchedByRec.deviceLabel = deviceLabel;
      matchedByRec.lastSeenAt = now;
      lic.updatedAt = now;
      this.addHistory({
        licenseId: lic.id,
        code: lic.code,
        action: 'recovered',
        detail: `Installation recovered via recovery code onto ${deviceLabel}`,
        deviceId,
        deviceLabel,
      });
      this.save();
      const token = signActivationToken({
        licenseId: lic.id,
        code: lic.code,
        deviceId,
        issuedAt: Date.now(),
      });
      return { ok: true, license: this.toPublicInfo(lic, matchedByRec, token) };
    }

    // Check installation capacity
    if (lic.installations.length >= lic.maxInstallations) {
      this.addHistory({
        licenseId: lic.id,
        code: lic.code,
        action: 'denied',
        detail: `Installation limit reached (${lic.installations.length}/${lic.maxInstallations})`,
        deviceId,
        deviceLabel,
      });
      this.save();
      return {
        ok: false,
        status: 409,
        error: `All ${lic.maxInstallations} installation slot${lic.maxInstallations > 1 ? 's' : ''} for this ${lic.licenseType} license are already in use. Use your recovery code to restore an existing device.`,
      };
    }

    const newInstall: InstallationRecord = {
      deviceId,
      deviceLabel,
      recoveryCode: generateRecoveryCode(),
      activatedAt: now,
      lastSeenAt: now,
    };

    lic.installations.push(newInstall);
    lic.updatedAt = now;
    this.addHistory({
      licenseId: lic.id,
      code: lic.code,
      action: 'activated',
      detail: `Activated ${lic.licenseType} license (${lic.installations.length}/${lic.maxInstallations})`,
      deviceId,
      deviceLabel,
    });
    this.save();

    const token = signActivationToken({
      licenseId: lic.id,
      code: lic.code,
      deviceId,
      issuedAt: Date.now(),
    });
    return { ok: true, license: this.toPublicInfo(lic, newInstall, token) };
  }

  verifyActivationToken(
    token: string,
    deviceId: string
  ): { ok: true; license: PublicLicenseInfo } | { ok: false; error: string } {
    if (!token || !deviceId) {
      return { ok: false, error: 'Missing activation token or device identifier.' };
    }

    const payload = verifyTokenSignature(token);
    if (!payload || payload.deviceId !== deviceId) {
      return { ok: false, error: 'Activation session expired or invalid. Please re-verify your code.' };
    }

    const lic = this.db.licenses.find((l) => l.id === payload.licenseId);
    if (!lic) {
      return { ok: false, error: 'License record no longer exists.' };
    }

    const status = computeEffectiveStatus(lic);
    if (status !== 'active') {
      return {
        ok: false,
        error: status === 'revoked' ? 'This license has been revoked.' : 'This license has expired.',
      };
    }

    const inst = lic.installations.find((i) => i.deviceId === deviceId);
    if (!inst) {
      return { ok: false, error: 'This device installation is no longer active on this license.' };
    }

    inst.lastSeenAt = new Date().toISOString();
    return { ok: true, license: this.toPublicInfo(lic, inst, token) };
  }

  // Admin Methods
  listLicenses(): AdminLicenseRecord[] {
    return this.db.licenses.map((l) => this.toAdminRecord(l));
  }

  listHistory(): ActivationHistoryEvent[] {
    return this.db.history;
  }

  createLicenses(params: {
    count: number;
    licenseType: LicenseType;
    maxInstallations?: number;
    expiresAt?: string | null;
    customerLabel?: string;
    isDemo?: boolean;
  }): AdminLicenseRecord[] {
    const count = Math.min(Math.max(1, Math.floor(params.count || 1)), 100);
    const defaultMax =
      params.licenseType === 'Personal' ? 1 : params.licenseType === 'Family' ? 3 : 5;
    const maxInstallations = Math.min(
      Math.max(1, Math.floor(params.maxInstallations || defaultMax)),
      100
    );
    const expiresAt =
      params.licenseType === 'Lifetime' ? null : params.expiresAt ? params.expiresAt : null;
    const now = new Date().toISOString();
    const created: AdminLicenseRecord[] = [];

    for (let i = 0; i < count; i++) {
      let code = generateLicenseCode();
      while (this.db.licenses.some((l) => l.code === code)) {
        code = generateLicenseCode();
      }
      const id = `lic_${crypto.randomUUID().slice(0, 12)}`;
      const record: ServerLicenseRecord = {
        id,
        code,
        licenseType: params.licenseType,
        status: 'active',
        maxInstallations,
        installations: [],
        isDemo: Boolean(params.isDemo),
        customerLabel: (params.customerLabel || '').trim().slice(0, 120),
        createdAt: now,
        expiresAt,
        updatedAt: now,
      };
      this.db.licenses.unshift(record);
      this.addHistory({
        licenseId: id,
        code,
        action: 'created',
        detail: `Generated ${params.licenseType} license (limit: ${maxInstallations})`,
      });
      created.push(this.toAdminRecord(record));
    }

    this.save();
    return created;
  }

  updateLicense(
    id: string,
    updates: {
      status?: 'active' | 'revoked';
      maxInstallations?: number;
      expiresAt?: string | null;
      customerLabel?: string;
      resetInstallations?: boolean;
    }
  ): AdminLicenseRecord | null {
    const lic = this.db.licenses.find((l) => l.id === id);
    if (!lic) return null;

    const now = new Date().toISOString();
    if (updates.status && (updates.status === 'active' || updates.status === 'revoked')) {
      lic.status = updates.status;
      this.addHistory({
        licenseId: lic.id,
        code: lic.code,
        action: updates.status === 'revoked' ? 'revoked' : 'reactivated',
        detail:
          updates.status === 'revoked'
            ? 'License disabled/revoked by administrator'
            : 'License reactivated by administrator',
      });
    }
    if (typeof updates.maxInstallations === 'number') {
      lic.maxInstallations = Math.min(Math.max(1, Math.floor(updates.maxInstallations)), 100);
    }
    if (updates.expiresAt !== undefined) {
      lic.expiresAt = lic.licenseType === 'Lifetime' ? null : updates.expiresAt;
    }
    if (typeof updates.customerLabel === 'string') {
      lic.customerLabel = updates.customerLabel.trim().slice(0, 120);
    }
    if (updates.resetInstallations) {
      lic.installations = [];
      this.addHistory({
        licenseId: lic.id,
        code: lic.code,
        action: 'reactivated',
        detail: 'Cleared device installations by administrator',
      });
    }

    lic.updatedAt = now;
    this.save();
    return this.toAdminRecord(lic);
  }

  deleteLicense(id: string): boolean {
    const idx = this.db.licenses.findIndex((l) => l.id === id);
    if (idx === -1) return false;
    const [removed] = this.db.licenses.splice(idx, 1);
    this.addHistory({
      licenseId: removed.id,
      code: removed.code,
      action: 'deleted',
      detail: 'License permanently deleted by administrator',
    });
    this.save();
    return true;
  }
}

export const licenseStore = new LicenseStore();
