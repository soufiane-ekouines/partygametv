import { useState } from 'react';
import {
  AlertCircle,
  Check,
  Copy,
  KeyRound,
  Lock,
  ShieldCheck,
  Tv,
} from 'lucide-react';
import {
  activateLicenseOnServer,
  getDefaultDeviceLabel,
  recoverLicenseOnServer,
  saveStoredLicense,
} from '../lib/licenseClient';
import type { PublicLicenseInfo } from '../types/partyplay';
import type { AppRoute } from './Header';

interface ActivationPageProps {
  license: PublicLicenseInfo | null;
  requiresActivation?: boolean;
  onLicenseUpdated: (lic: PublicLicenseInfo | null) => void;
  onNavigate: (route: AppRoute) => void;
}

export function ActivationPage({
  license,
  requiresActivation,
  onLicenseUpdated,
  onNavigate,
}: ActivationPageProps) {
  const [mode, setMode] = useState<'activate' | 'recover'>('activate');
  const [code, setCode] = useState('');
  const [recoveryCode, setRecoveryCode] = useState('');
  const [deviceLabel, setDeviceLabel] = useState(getDefaultDeviceLabel());
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [copiedRecovery, setCopiedRecovery] = useState(false);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setLoading(true);
    try {
      const activated =
        mode === 'activate'
          ? await activateLicenseOnServer({ code, deviceLabel })
          : await recoverLicenseOnServer({ code, recoveryCode, deviceLabel });
      onLicenseUpdated(activated);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Activation failed.');
    } finally {
      setLoading(false);
    }
  }

  function handleCopyRecovery(text: string) {
    navigator.clipboard.writeText(text).then(() => {
      setCopiedRecovery(true);
      setTimeout(() => setCopiedRecovery(false), 2000);
    });
  }

  function handleSignOutDevice() {
    saveStoredLicense(null);
    onLicenseUpdated(null);
  }

  return (
    <div className="min-h-[calc(100vh-73px)] bg-[#0B0718] py-14 px-6 flex items-center justify-center">
      <div className="max-w-xl w-full bg-[#140E29] border border-white/10 rounded-3xl p-8 sm:p-10 shadow-2xl animate-settle">
        {license ? (
          <div>
            <div className="flex items-center gap-3 mb-6">
              <div className="w-12 h-12 rounded-2xl bg-emerald-500/15 border border-emerald-400/30 flex items-center justify-center">
                <ShieldCheck className="w-6 h-6 text-emerald-400" />
              </div>
              <div>
                <p className="text-xs font-medium text-emerald-300">
                  {license.isDemo ? 'Preview Demo License Active' : 'Verified Commercial License'}
                </p>
                <h1 className="font-display text-2xl font-bold text-white">
                  Console Ready to Host
                </h1>
              </div>
            </div>

            <div className="bg-[#0E091E] border border-white/10 rounded-2xl p-6 space-y-4 mb-6">
              <div className="flex items-center justify-between gap-4">
                <span className="text-sm text-slate-400">License Key</span>
                <span className="font-mono text-sm font-bold text-white">{license.code}</span>
              </div>
              <div className="flex items-center justify-between gap-4">
                <span className="text-sm text-slate-400">Plan Tier</span>
                <span className="text-sm font-semibold text-violet-300">
                  {license.licenseType} Edition
                </span>
              </div>
              <div className="flex items-center justify-between gap-4">
                <span className="text-sm text-slate-400">Installations Used</span>
                <span className="font-mono text-sm font-semibold text-white tabular-nums">
                  {license.usedInstallations} / {license.maxInstallations}
                </span>
              </div>
              <div className="flex items-center justify-between gap-4">
                <span className="text-sm text-slate-400">Expiration</span>
                <span className="text-sm text-slate-200">
                  {license.expiresAt
                    ? new Date(license.expiresAt).toLocaleDateString()
                    : 'No Expiration'}
                </span>
              </div>

              <div className="pt-4 border-t border-white/10">
                <div className="flex items-center justify-between gap-4 mb-1.5">
                  <span className="text-xs font-medium text-amber-300">
                    Device Recovery Code (save for browser resets)
                  </span>
                  <button
                    type="button"
                    onClick={() => handleCopyRecovery(license.recoveryCode)}
                    className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-200 hover:text-white cursor-pointer"
                  >
                    {copiedRecovery ? (
                      <>
                        <Check className="w-3.5 h-3.5 text-emerald-400" /> Copied
                      </>
                    ) : (
                      <>
                        <Copy className="w-3.5 h-3.5" /> Copy
                      </>
                    )}
                  </button>
                </div>
                <p className="font-mono text-sm font-bold text-white bg-white/5 rounded-xl px-3 py-2">
                  {license.recoveryCode}
                </p>
              </div>
            </div>

            <div className="flex flex-col sm:flex-row gap-3">
              <button
                type="button"
                onClick={() => onNavigate('tv')}
                className="flex-1 inline-flex items-center justify-center gap-2 py-3.5 px-6 bg-gradient-to-r from-violet-600 to-fuchsia-600 hover:brightness-110 text-white font-semibold rounded-xl transition-all cursor-pointer"
              >
                <Tv className="w-5 h-5" />
                Open TV Mode
              </button>
              <button
                type="button"
                onClick={handleSignOutDevice}
                className="py-3.5 px-5 bg-white/5 hover:bg-white/10 text-slate-300 text-sm font-semibold rounded-xl transition-colors cursor-pointer"
              >
                Switch Key
              </button>
            </div>
          </div>
        ) : (
          <div>
            {requiresActivation && (
              <div className="mb-6 flex items-start gap-3 p-4 bg-amber-500/10 border border-amber-400/30 rounded-2xl text-sm text-amber-200">
                <Lock className="w-4 h-4 text-amber-300 shrink-0 mt-0.5" />
                <span>
                  Activation required: enter your PartyPlay code below to unlock TV Mode and play.
                </span>
              </div>
            )}

            <div className="flex items-center gap-3 mb-6">
              <div className="w-12 h-12 rounded-2xl bg-violet-600/20 border border-violet-400/30 flex items-center justify-center">
                <KeyRound className="w-6 h-6 text-violet-300" />
              </div>
              <div>
                <h1 className="font-display text-2xl sm:text-3xl font-bold text-white">
                  Activate PartyPlay
                </h1>
                <p className="text-sm text-slate-400">
                  Enter your access code from your Etsy digital order to play.
                </p>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-1 p-1 bg-[#0E091E] border border-white/10 rounded-xl mb-6">
              <button
                type="button"
                onClick={() => {
                  setMode('activate');
                  setError(null);
                }}
                className={`py-2.5 text-sm font-semibold rounded-lg transition-colors cursor-pointer ${
                  mode === 'activate'
                    ? 'bg-violet-600 text-white'
                    : 'text-slate-400 hover:text-white'
                }`}
              >
                New Activation
              </button>
              <button
                type="button"
                onClick={() => {
                  setMode('recover');
                  setError(null);
                }}
                className={`py-2.5 text-sm font-semibold rounded-lg transition-colors cursor-pointer ${
                  mode === 'recover'
                    ? 'bg-violet-600 text-white'
                    : 'text-slate-400 hover:text-white'
                }`}
              >
                Recover Device
              </button>
            </div>

            <form onSubmit={handleSubmit} className="space-y-4">
              <div>
                <label
                  htmlFor="license-code-input"
                  className="block text-sm font-medium text-slate-200 mb-1.5"
                >
                  Activation Code
                </label>
                <input
                  id="license-code-input"
                  type="text"
                  value={code}
                  onChange={(e) => setCode(e.target.value.toUpperCase())}
                  placeholder="PPLAY-XXXX-XXXX-XXXX"
                  required
                  className="w-full px-4 py-3.5 bg-[#0E091E] border border-white/15 focus:border-violet-500 focus:outline-none rounded-xl font-mono text-white placeholder:text-slate-600"
                />
              </div>

              {mode === 'recover' && (
                <div>
                  <label
                    htmlFor="recovery-code-input"
                    className="block text-sm font-medium text-slate-200 mb-1.5"
                  >
                    Recovery Code
                  </label>
                  <input
                    id="recovery-code-input"
                    type="text"
                    value={recoveryCode}
                    onChange={(e) => setRecoveryCode(e.target.value.toUpperCase())}
                    placeholder="REC-XXXX-XXXX"
                    required
                    className="w-full px-4 py-3.5 bg-[#0E091E] border border-white/15 focus:border-violet-500 focus:outline-none rounded-xl font-mono text-white placeholder:text-slate-600"
                  />
                </div>
              )}

              <div>
                <label
                  htmlFor="device-label-input"
                  className="block text-sm font-medium text-slate-200 mb-1.5"
                >
                  Device Name
                </label>
                <input
                  id="device-label-input"
                  type="text"
                  value={deviceLabel}
                  onChange={(e) => setDeviceLabel(e.target.value)}
                  maxLength={60}
                  placeholder="Living Room Smart TV"
                  className="w-full px-4 py-3 bg-[#0E091E] border border-white/15 focus:border-violet-500 focus:outline-none rounded-xl text-sm text-white placeholder:text-slate-600"
                />
              </div>

              {error && (
                <div
                  role="alert"
                  className="flex items-start gap-2.5 p-3.5 bg-rose-500/10 border border-rose-500/30 rounded-xl text-sm text-rose-200"
                >
                  <AlertCircle className="w-4 h-4 text-rose-400 shrink-0 mt-0.5" />
                  <span>{error}</span>
                </div>
              )}

              <button
                type="submit"
                disabled={loading}
                className="w-full py-3.5 px-6 bg-gradient-to-r from-violet-600 to-fuchsia-600 hover:brightness-110 disabled:opacity-50 text-white font-semibold rounded-xl transition-all cursor-pointer"
              >
                {loading
                  ? 'Verifying with Server...'
                  : mode === 'activate'
                  ? 'Verify & Activate License'
                  : 'Recover Existing Installation'}
              </button>
            </form>
          </div>
        )}
      </div>
    </div>
  );
}
