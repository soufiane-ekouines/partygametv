import { useEffect, useState } from 'react';
import { onAuthStateChanged, signInWithPopup, signOut, type User } from 'firebase/auth';
import { doc, serverTimestamp, setDoc } from 'firebase/firestore';
import {
  AlertCircle,
  Ban,
  Check,
  Copy,
  History,
  KeyRound,
  LogOut,
  Plus,
  RefreshCw,
  Search,
  Shield,
  Trash2,
} from 'lucide-react';
import {
  auth,
  db,
  googleProvider,
  handleFirestoreError,
  OperationType,
} from '../lib/firebase';
import type {
  ActivationHistoryEvent,
  AdminLicenseRecord,
  LicenseType,
} from '../types/partyplay';
import type { AppRoute } from './Header';

interface AdminDashboardProps {
  onNavigate: (route: AppRoute) => void;
}

export function AdminDashboard({ onNavigate }: AdminDashboardProps) {
  const [authReady, setAuthReady] = useState(false);
  const [user, setUser] = useState<User | null>(null);
  const [licenses, setLicenses] = useState<AdminLicenseRecord[]>([]);
  const [history, setHistory] = useState<ActivationHistoryEvent[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Tabs & Filters
  const [activeTab, setActiveTab] = useState<'licenses' | 'history'>('licenses');
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | 'active' | 'revoked' | 'expired'>('all');

  // Key Generator Form
  const [genType, setGenType] = useState<LicenseType>('Family');
  const [genCount, setGenCount] = useState<number>(1);
  const [genMaxInstalls, setGenMaxInstalls] = useState<number>(3);
  const [genExpiresAt, setGenExpiresAt] = useState<string>('');
  const [genCustomerLabel, setGenCustomerLabel] = useState<string>('');
  const [newlyGenerated, setNewlyGenerated] = useState<AdminLicenseRecord[]>([]);
  const [copiedId, setCopiedId] = useState<string | null>(null);

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, (currentUser) => {
      setUser(currentUser);
      setAuthReady(true);
    });
    return unsubscribe;
  }, []);

  async function fetchAdminData(currentUser: User) {
    setLoading(true);
    setError(null);
    try {
      const token = await currentUser.getIdToken();
      const res = await fetch('/api/admin/licenses', {
        headers: { Authorization: `Bearer ${token}` },
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'Failed to load admin license records.');
      }
      setLicenses(data.licenses || []);
      setHistory(data.history || []);

      // Record verified admin profile in Firestore
      try {
        await setDoc(
          doc(db, 'admins', currentUser.uid),
          {
            uid: currentUser.uid,
            email: currentUser.email || '',
            role: 'admin',
            createdAt: serverTimestamp(),
          },
          { merge: true }
        );
      } catch (fsErr) {
        // Only log/surface if real Firestore permission issue while admin
        console.warn('Admin Firestore sync skipped:', fsErr);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load admin console.');
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    if (authReady && user) {
      fetchAdminData(user);
    }
  }, [authReady, user]);

  async function handleSignIn() {
    setError(null);
    try {
      await signInWithPopup(auth, googleProvider);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Sign-in was cancelled.');
    }
  }

  async function syncLicenseSnapshotToFirestore(currentUser: User, lic: AdminLicenseRecord) {
    const path = `licenses/${lic.id}`;
    try {
      await setDoc(doc(db, 'licenses', lic.id), {
        id: lic.id,
        code: lic.code,
        licenseType: lic.licenseType,
        status: lic.status,
        maxInstallations: lic.maxInstallations,
        usedInstallations: lic.usedInstallations,
        isDemo: lic.isDemo,
        customerLabel: lic.customerLabel || '',
        ownerUid: currentUser.uid,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, path);
    }
  }

  async function handleGenerateKeys(e: React.FormEvent) {
    e.preventDefault();
    if (!user) return;
    setLoading(true);
    setError(null);
    try {
      const token = await user.getIdToken();
      const res = await fetch('/api/admin/licenses', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          count: genCount,
          licenseType: genType,
          maxInstallations: genMaxInstalls,
          expiresAt: genType === 'Lifetime' || !genExpiresAt ? null : new Date(genExpiresAt).toISOString(),
          customerLabel: genCustomerLabel,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Could not generate license keys.');

      const created: AdminLicenseRecord[] = data.created || [];
      setNewlyGenerated(created);
      if (created.length > 0 && created.length <= 5) {
        for (const lic of created) {
          await syncLicenseSnapshotToFirestore(user, lic).catch(() => {});
        }
      }
      setGenCustomerLabel('');
      await fetchAdminData(user);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Generation error.');
    } finally {
      setLoading(false);
    }
  }

  async function handleUpdateLicense(
    id: string,
    updates: Record<string, unknown>
  ) {
    if (!user) return;
    setError(null);
    try {
      const token = await user.getIdToken();
      const res = await fetch(`/api/admin/licenses/${id}`, {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify(updates),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Could not update license.');
      await fetchAdminData(user);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Update failed.');
    }
  }

  async function handleDeleteLicense(id: string) {
    if (!user) return;
    setError(null);
    try {
      const token = await user.getIdToken();
      const res = await fetch(`/api/admin/licenses/${id}`, {
        method: 'DELETE',
        headers: { Authorization: `Bearer ${token}` },
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Could not delete license.');
      await fetchAdminData(user);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Delete failed.');
    }
  }

  function copyText(id: string, text: string) {
    navigator.clipboard.writeText(text).then(() => {
      setCopiedId(id);
      setTimeout(() => setCopiedId(null), 1800);
    });
  }

  function handleTypePresetChange(nextType: LicenseType) {
    setGenType(nextType);
    if (nextType === 'Personal') setGenMaxInstalls(1);
    else if (nextType === 'Family') setGenMaxInstalls(3);
    else {
      setGenMaxInstalls(5);
      setGenExpiresAt('');
    }
  }

  if (!authReady) {
    return (
      <div className="min-h-[calc(100vh-73px)] bg-[#0B0718] flex items-center justify-center p-6">
        <div className="w-10 h-10 rounded-full border-2 border-violet-500 border-t-transparent animate-spin" />
      </div>
    );
  }

  if (!user) {
    return (
      <div className="min-h-[calc(100vh-73px)] bg-[#0B0718] flex items-center justify-center p-6">
        <div className="max-w-md w-full bg-[#140E29] border border-white/10 rounded-3xl p-8 text-center">
          <div className="w-14 h-14 rounded-2xl bg-violet-600/20 border border-violet-400/30 flex items-center justify-center mx-auto mb-5">
            <Shield className="w-7 h-7 text-violet-300" />
          </div>
          <h1 className="font-display text-2xl font-bold text-white mb-2">
            Administrator Console
          </h1>
          <p className="text-sm text-slate-300 mb-6">
            Sign in with your authorized Etsy shop administrator Google account to generate and
            manage PartyPlay license keys.
          </p>
          {error && (
            <div className="mb-4 p-3 rounded-xl bg-rose-500/10 border border-rose-500/30 text-xs text-rose-200">
              {error}
            </div>
          )}
          <button
            type="button"
            onClick={handleSignIn}
            className="w-full py-3.5 px-6 bg-violet-600 hover:bg-violet-500 text-white font-semibold rounded-xl transition-colors cursor-pointer"
          >
            Sign In with Google
          </button>
          <button
            type="button"
            onClick={() => onNavigate('home')}
            className="mt-4 text-xs text-slate-400 hover:text-white cursor-pointer"
          >
            ← Back to PartyPlay
          </button>
        </div>
      </div>
    );
  }

  const filteredLicenses = licenses.filter((l) => {
    const matchesStatus = statusFilter === 'all' || l.status === statusFilter;
    const q = searchQuery.trim().toLowerCase();
    const matchesSearch =
      !q ||
      l.code.toLowerCase().includes(q) ||
      l.customerLabel.toLowerCase().includes(q) ||
      l.licenseType.toLowerCase().includes(q);
    return matchesStatus && matchesSearch;
  });

  const activeCount = licenses.filter((l) => l.status === 'active' && !l.isDemo).length;
  const totalInstalls = licenses.reduce((sum, l) => sum + l.usedInstallations, 0);

  return (
    <div className="min-h-screen bg-[#0B0718] text-slate-50 py-10 px-6">
      <div className="max-w-7xl mx-auto space-y-8">
        {/* Top Bar */}
        <div className="flex flex-wrap items-center justify-between gap-4 border-b border-white/10 pb-6">
          <div>
            <p className="text-xs font-medium text-violet-300 mb-1">
              PartyPlay Licensing Console · {user.email}
            </p>
            <h1 className="font-display text-3xl font-bold text-white">
              Etsy License Key Manager
            </h1>
          </div>

          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => fetchAdminData(user)}
              className="inline-flex items-center gap-2 px-4 py-2.5 bg-white/5 hover:bg-white/10 border border-white/10 text-sm font-semibold rounded-xl cursor-pointer"
            >
              <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
              Refresh
            </button>
            <button
              type="button"
              onClick={() => signOut(auth)}
              className="inline-flex items-center gap-2 px-4 py-2.5 bg-white/5 hover:bg-white/10 border border-white/10 text-sm font-semibold text-slate-300 rounded-xl cursor-pointer"
            >
              <LogOut className="w-4 h-4" />
              Sign Out
            </button>
          </div>
        </div>

        {error && (
          <div
            role="alert"
            className="flex items-center gap-3 p-4 bg-rose-500/10 border border-rose-500/30 rounded-2xl text-sm text-rose-200"
          >
            <AlertCircle className="w-5 h-5 text-rose-400 shrink-0" />
            <span>{error}</span>
          </div>
        )}

        {/* Summary Metrics */}
        <div className="grid sm:grid-cols-3 gap-4">
          <div className="bg-[#140E29] border border-white/10 rounded-2xl p-5">
            <p className="text-xs text-slate-400 mb-1">Active Production Keys</p>
            <p className="font-mono text-3xl font-bold text-white tabular-nums">
              {activeCount}
            </p>
          </div>
          <div className="bg-[#140E29] border border-white/10 rounded-2xl p-5">
            <p className="text-xs text-slate-400 mb-1">Active Device Installations</p>
            <p className="font-mono text-3xl font-bold text-emerald-300 tabular-nums">
              {totalInstalls}
            </p>
          </div>
          <div className="bg-[#140E29] border border-white/10 rounded-2xl p-5">
            <p className="text-xs text-slate-400 mb-1">Recorded Audit Events</p>
            <p className="font-mono text-3xl font-bold text-violet-300 tabular-nums">
              {history.length}
            </p>
          </div>
        </div>

        {/* License Key Generator */}
        <section className="bg-[#140E29] border border-white/10 rounded-3xl p-6 sm:p-8">
          <h2 className="font-display text-xl font-bold text-white mb-5 flex items-center gap-2">
            <Plus className="w-5 h-5 text-violet-400" />
            Generate Individual or Bulk Etsy License Keys
          </h2>

          <form onSubmit={handleGenerateKeys} className="grid sm:grid-cols-2 lg:grid-cols-5 gap-4">
            <div>
              <label className="block text-xs font-medium text-slate-300 mb-1.5">
                License Tier
              </label>
              <select
                value={genType}
                onChange={(e) => handleTypePresetChange(e.target.value as LicenseType)}
                className="w-full px-3.5 py-2.5 bg-[#0E091E] border border-white/15 rounded-xl text-sm text-white"
              >
                <option value="Personal">Personal (1 install)</option>
                <option value="Family">Family (3 installs)</option>
                <option value="Lifetime">Lifetime (No expiry)</option>
              </select>
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-300 mb-1.5">
                Quantity (1–100)
              </label>
              <input
                type="number"
                min={1}
                max={100}
                value={genCount}
                onChange={(e) => setGenCount(Number(e.target.value))}
                className="w-full px-3.5 py-2.5 bg-[#0E091E] border border-white/15 rounded-xl text-sm text-white font-mono"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-300 mb-1.5">
                Max Installations
              </label>
              <input
                type="number"
                min={1}
                max={100}
                value={genMaxInstalls}
                onChange={(e) => setGenMaxInstalls(Number(e.target.value))}
                className="w-full px-3.5 py-2.5 bg-[#0E091E] border border-white/15 rounded-xl text-sm text-white font-mono"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-300 mb-1.5">
                Expiration Date (Optional)
              </label>
              <input
                type="date"
                value={genExpiresAt}
                disabled={genType === 'Lifetime'}
                onChange={(e) => setGenExpiresAt(e.target.value)}
                className="w-full px-3.5 py-2.5 bg-[#0E091E] border border-white/15 rounded-xl text-sm text-white disabled:opacity-40"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-300 mb-1.5">
                Etsy Order / Note
              </label>
              <input
                type="text"
                value={genCustomerLabel}
                onChange={(e) => setGenCustomerLabel(e.target.value)}
                placeholder="Order #10492"
                maxLength={100}
                className="w-full px-3.5 py-2.5 bg-[#0E091E] border border-white/15 rounded-xl text-sm text-white"
              />
            </div>

            <div className="sm:col-span-2 lg:col-span-5 flex justify-end pt-2">
              <button
                type="submit"
                disabled={loading}
                className="px-6 py-3 bg-gradient-to-r from-violet-600 to-fuchsia-600 hover:brightness-110 disabled:opacity-50 text-white text-sm font-semibold rounded-xl cursor-pointer"
              >
                {genCount > 1 ? `Generate ${genCount} License Keys` : 'Generate License Key'}
              </button>
            </div>
          </form>

          {newlyGenerated.length > 0 && (
            <div className="mt-6 pt-6 border-t border-white/10">
              <div className="flex items-center justify-between gap-4 mb-3">
                <p className="text-sm font-semibold text-emerald-300">
                  Generated {newlyGenerated.length} New Key{newlyGenerated.length > 1 ? 's' : ''}
                </p>
                <button
                  type="button"
                  onClick={() =>
                    copyText(
                      'bulk',
                      newlyGenerated.map((k) => k.code).join('\n')
                    )
                  }
                  className="inline-flex items-center gap-1.5 text-xs font-semibold text-white bg-white/10 hover:bg-white/15 px-3 py-1.5 rounded-lg cursor-pointer"
                >
                  {copiedId === 'bulk' ? (
                    <>
                      <Check className="w-3.5 h-3.5 text-emerald-400" /> Copied All
                    </>
                  ) : (
                    <>
                      <Copy className="w-3.5 h-3.5" /> Copy All Keys
                    </>
                  )}
                </button>
              </div>
              <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-2">
                {newlyGenerated.map((item) => (
                  <div
                    key={item.id}
                    className="flex items-center justify-between bg-[#0E091E] border border-emerald-400/30 rounded-xl px-3.5 py-2"
                  >
                    <span className="font-mono text-xs font-bold text-white">
                      {item.code}
                    </span>
                    <button
                      type="button"
                      onClick={() => copyText(item.id, item.code)}
                      className="text-slate-400 hover:text-white cursor-pointer"
                      aria-label={`Copy ${item.code}`}
                    >
                      {copiedId === item.id ? (
                        <Check className="w-3.5 h-3.5 text-emerald-400" />
                      ) : (
                        <Copy className="w-3.5 h-3.5" />
                      )}
                    </button>
                  </div>
                ))}
              </div>
            </div>
          )}
        </section>

        {/* Licenses & History Tabs */}
        <section className="bg-[#140E29] border border-white/10 rounded-3xl overflow-hidden">
          <div className="px-6 py-4 border-b border-white/10 flex flex-wrap items-center justify-between gap-4">
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setActiveTab('licenses')}
                className={`inline-flex items-center gap-2 px-4 py-2 text-sm font-semibold rounded-xl cursor-pointer ${
                  activeTab === 'licenses'
                    ? 'bg-violet-600 text-white'
                    : 'text-slate-300 hover:text-white'
                }`}
              >
                <KeyRound className="w-4 h-4" />
                License Keys ({licenses.length})
              </button>
              <button
                type="button"
                onClick={() => setActiveTab('history')}
                className={`inline-flex items-center gap-2 px-4 py-2 text-sm font-semibold rounded-xl cursor-pointer ${
                  activeTab === 'history'
                    ? 'bg-violet-600 text-white'
                    : 'text-slate-300 hover:text-white'
                }`}
              >
                <History className="w-4 h-4" />
                Activation History
              </button>
            </div>

            {activeTab === 'licenses' && (
              <div className="flex flex-wrap items-center gap-3">
                <div className="relative">
                  <Search className="w-4 h-4 text-slate-500 absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder="Search key or note..."
                    className="pl-9 pr-3 py-2 bg-[#0E091E] border border-white/15 rounded-xl text-xs text-white"
                  />
                </div>
                <select
                  value={statusFilter}
                  onChange={(e) =>
                    setStatusFilter(e.target.value as 'all' | 'active' | 'revoked' | 'expired')
                  }
                  className="px-3 py-2 bg-[#0E091E] border border-white/15 rounded-xl text-xs text-white"
                >
                  <option value="all">All Statuses</option>
                  <option value="active">Active</option>
                  <option value="revoked">Revoked</option>
                  <option value="expired">Expired</option>
                </select>
              </div>
            )}
          </div>

          {activeTab === 'licenses' ? (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="bg-[#0E091E] text-xs text-slate-400 border-b border-white/10">
                  <tr>
                    <th className="py-3.5 px-5 font-semibold">License Code</th>
                    <th className="py-3.5 px-4 font-semibold">Tier</th>
                    <th className="py-3.5 px-4 font-semibold">Status</th>
                    <th className="py-3.5 px-4 font-semibold text-right">Installs</th>
                    <th className="py-3.5 px-4 font-semibold">Expires</th>
                    <th className="py-3.5 px-4 font-semibold">Customer Note</th>
                    <th className="py-3.5 px-5 font-semibold text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/10">
                  {filteredLicenses.length === 0 ? (
                    <tr>
                      <td colSpan={7} className="py-12 text-center text-slate-400">
                        No license keys match your current filter.
                      </td>
                    </tr>
                  ) : (
                    filteredLicenses.map((lic) => (
                      <tr key={lic.id} className="hover:bg-white/[0.02]">
                        <td className="py-3.5 px-5">
                          <div className="flex items-center gap-2">
                            <span className="font-mono text-xs font-bold text-white">
                              {lic.code}
                            </span>
                            <button
                              type="button"
                              onClick={() => copyText(lic.id, lic.code)}
                              className="text-slate-400 hover:text-white cursor-pointer"
                              aria-label={`Copy ${lic.code}`}
                            >
                              {copiedId === lic.id ? (
                                <Check className="w-3.5 h-3.5 text-emerald-400" />
                              ) : (
                                <Copy className="w-3.5 h-3.5" />
                              )}
                            </button>
                            {lic.isDemo && (
                              <span className="text-[11px] font-semibold text-amber-300">
                                Demo
                              </span>
                            )}
                          </div>
                        </td>
                        <td className="py-3.5 px-4 text-slate-200">{lic.licenseType}</td>
                        <td className="py-3.5 px-4">
                          <span
                            className={`text-xs font-semibold ${
                              lic.status === 'active'
                                ? 'text-emerald-400'
                                : lic.status === 'revoked'
                                ? 'text-rose-400'
                                : 'text-amber-400'
                            }`}
                          >
                            {lic.status.charAt(0).toUpperCase() + lic.status.slice(1)}
                          </span>
                        </td>
                        <td className="py-3.5 px-4 text-right font-mono tabular-nums text-slate-200">
                          {lic.usedInstallations} / {lic.maxInstallations}
                        </td>
                        <td className="py-3.5 px-4 text-xs text-slate-400 tabular-nums">
                          {lic.expiresAt
                            ? new Date(lic.expiresAt).toLocaleDateString()
                            : 'Never'}
                        </td>
                        <td className="py-3.5 px-4 text-xs text-slate-300 max-w-[180px] truncate">
                          {lic.customerLabel || '—'}
                        </td>
                        <td className="py-3.5 px-5 text-right">
                          <div className="inline-flex items-center gap-2">
                            {lic.usedInstallations > 0 && (
                              <button
                                type="button"
                                onClick={() =>
                                  handleUpdateLicense(lic.id, { resetInstallations: true })
                                }
                                className="text-xs px-2.5 py-1 bg-white/5 hover:bg-white/10 rounded-lg text-slate-300 cursor-pointer"
                              >
                                Reset Devices
                              </button>
                            )}
                            <button
                              type="button"
                              onClick={() =>
                                handleUpdateLicense(lic.id, {
                                  status: lic.status === 'revoked' ? 'active' : 'revoked',
                                })
                              }
                              className={`inline-flex items-center gap-1 text-xs px-2.5 py-1 rounded-lg cursor-pointer ${
                                lic.status === 'revoked'
                                  ? 'bg-emerald-500/15 text-emerald-300 hover:bg-emerald-500/25'
                                  : 'bg-amber-500/15 text-amber-300 hover:bg-amber-500/25'
                              }`}
                            >
                              <Ban className="w-3 h-3" />
                              {lic.status === 'revoked' ? 'Reactivate' : 'Revoke'}
                            </button>
                            {!lic.isDemo && (
                              <button
                                type="button"
                                onClick={() => handleDeleteLicense(lic.id)}
                                aria-label={`Delete ${lic.code}`}
                                className="p-1.5 text-slate-500 hover:text-rose-400 cursor-pointer"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            )}
                          </div>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          ) : (
            <div className="divide-y divide-white/10 max-h-[520px] overflow-y-auto">
              {history.length === 0 ? (
                <p className="py-12 text-center text-slate-400 text-sm">
                  No activation events recorded yet.
                </p>
              ) : (
                history.map((evt) => (
                  <div
                    key={evt.id}
                    className="px-6 py-4 flex flex-wrap items-center justify-between gap-4"
                  >
                    <div>
                      <div className="flex items-center gap-2 text-sm">
                        <span className="font-mono font-bold text-white">{evt.code}</span>
                        <span className="text-slate-500">·</span>
                        <span
                          className={`font-semibold text-xs ${
                            evt.action === 'denied' || evt.action === 'revoked'
                              ? 'text-rose-400'
                              : evt.action === 'activated' || evt.action === 'recovered'
                              ? 'text-emerald-400'
                              : 'text-violet-300'
                          }`}
                        >
                          {evt.action.toUpperCase()}
                        </span>
                      </div>
                      <p className="text-xs text-slate-400 mt-0.5">{evt.detail}</p>
                    </div>
                    <span className="font-mono text-xs text-slate-500 tabular-nums">
                      {new Date(evt.timestamp).toLocaleString()}
                    </span>
                  </div>
                ))
              )}
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
