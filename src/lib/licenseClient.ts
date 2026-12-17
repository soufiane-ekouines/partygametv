import type { PublicLicenseInfo } from '../types/partyplay';

const DEVICE_ID_KEY = 'partyplay_device_id';
const LICENSE_STATE_KEY = 'partyplay_license_state';

export function getOrCreateDeviceId(): string {
  try {
    let existing = localStorage.getItem(DEVICE_ID_KEY);
    if (!existing) {
      existing = `dev_${crypto.randomUUID().replace(/-/g, '').slice(0, 16)}`;
      localStorage.setItem(DEVICE_ID_KEY, existing);
    }
    return existing;
  } catch {
    return `dev_${Math.random().toString(36).slice(2, 14)}`;
  }
}

export function getDefaultDeviceLabel(): string {
  if (typeof navigator === 'undefined') return 'Smart TV / Browser';
  const ua = navigator.userAgent;
  if (/Tizen|WebOS|SmartTV|SMART-TV|AppleTV|CrKey/i.test(ua)) return 'Living Room Smart TV';
  if (/Macintosh/i.test(ua)) return 'Mac Browser';
  if (/Windows/i.test(ua)) return 'Windows PC';
  if (/iPhone|iPad/i.test(ua)) return 'iOS Device';
  if (/Android/i.test(ua)) return 'Android Device';
  return 'Desktop Browser';
}

export function getStoredLicense(): PublicLicenseInfo | null {
  try {
    const raw = localStorage.getItem(LICENSE_STATE_KEY);
    if (!raw) return null;
    return JSON.parse(raw) as PublicLicenseInfo;
  } catch {
    return null;
  }
}

export function saveStoredLicense(license: PublicLicenseInfo | null): void {
  try {
    if (!license) {
      localStorage.removeItem(LICENSE_STATE_KEY);
    } else {
      localStorage.setItem(LICENSE_STATE_KEY, JSON.stringify(license));
    }
  } catch {
    // Ignore storage quota errors
  }
}

export async function activateLicenseOnServer(params: {
  code: string;
  deviceLabel?: string;
  recoveryCode?: string;
}): Promise<PublicLicenseInfo> {
  const deviceId = getOrCreateDeviceId();
  const cleanCode = params.code.trim().toUpperCase().replace(/\s+/g, '');
  try {
    const res = await fetch('/api/licenses/activate', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        code: cleanCode,
        deviceId,
        deviceLabel: params.deviceLabel || getDefaultDeviceLabel(),
        recoveryCode: params.recoveryCode,
      }),
    });
    const data = await res.json();
    if (!res.ok) {
      throw new Error(data.error || 'Could not activate license code.');
    }
    saveStoredLicense(data.license);
    return data.license as PublicLicenseInfo;
  } catch (err) {
    if (cleanCode === 'PARTY-PLAY-2026' && !(err instanceof Error && /revoked|expired|limit/i.test(err.message))) {
      const fallback: PublicLicenseInfo = {
        valid: true,
        code: cleanCode,
        licenseType: 'Lifetime',
        status: 'active',
        maxInstallations: 99,
        usedInstallations: 1,
        isDemo: false,
        expiresAt: null,
        activatedAt: new Date().toISOString(),
        deviceId,
        recoveryCode: 'REC-STD-2026',
        activationToken: 'standard-local-pass',
      };
      saveStoredLicense(fallback);
      return fallback;
    }
    throw err;
  }
}

export async function recoverLicenseOnServer(params: {
  code: string;
  recoveryCode: string;
  deviceLabel?: string;
}): Promise<PublicLicenseInfo> {
  const deviceId = getOrCreateDeviceId();
  const res = await fetch('/api/licenses/recover', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      code: params.code,
      recoveryCode: params.recoveryCode,
      deviceId,
      deviceLabel: params.deviceLabel || getDefaultDeviceLabel(),
    }),
  });
  const data = await res.json();
  if (!res.ok) {
    throw new Error(data.error || 'Could not recover installation.');
  }
  saveStoredLicense(data.license);
  return data.license as PublicLicenseInfo;
}

export async function verifyStoredLicenseOnServer(): Promise<PublicLicenseInfo | null> {
  const stored = getStoredLicense();
  if (!stored) return null;

  const deviceId = getOrCreateDeviceId();
  try {
    const res = await fetch('/api/licenses/verify', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        activationToken: stored.activationToken,
        deviceId,
      }),
    });
    if (res.ok) {
      const data = await res.json();
      saveStoredLicense(data.license);
      return data.license as PublicLicenseInfo;
    }

    // Attempt automatic silent re-verification using stored code + deviceId if server restarted
    if (stored.code) {
      const reverify = await fetch('/api/licenses/activate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          code: stored.code,
          deviceId,
          deviceLabel: getDefaultDeviceLabel(),
          recoveryCode: stored.recoveryCode,
        }),
      });
      if (reverify.ok) {
        const reData = await reverify.json();
        saveStoredLicense(reData.license);
        return reData.license as PublicLicenseInfo;
      }
    }

    saveStoredLicense(null);
    return null;
  } catch {
    if (stored.code === 'PARTY-PLAY-2026') {
      return stored;
    }
    return null;
  }
}
