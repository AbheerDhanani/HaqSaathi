import React, { useState } from 'react';
import { Shield, CheckCircle, AlertTriangle } from 'lucide-react';
import { apiUrl } from '../utils/api.js';

export default function AdminWorkspace({ slug }) {
  const [accessKey, setAccessKey] = useState('');
  const [token, setToken] = useState('');
  const [schemes, setSchemes] = useState([]);
  const [error, setError] = useState('');

  const handleAuthenticate = async (e) => {
    e.preventDefault();
    setError('');
    try {
      const res = await fetch(apiUrl(`/api/governance/${encodeURIComponent(slug)}/session`), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ accessKey }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Unauthorized');
      setToken(data.token);
      setAccessKey('');

      const listRes = await fetch(apiUrl(`/api/governance/${encodeURIComponent(slug)}/schemes`), {
        headers: { Authorization: `Bearer ${data.token}` },
      });
      const listData = await listRes.json();
      setSchemes(listData.schemes || []);
    } catch (err) {
      setError(err.message);
    }
  };

  const handleMarkVerifiedToday = async (scheme) => {
    const today = new Date().toISOString().slice(0, 10);
    const res = await fetch(apiUrl(`/api/governance/${encodeURIComponent(slug)}/schemes/${scheme.id}`), {
      method: 'PATCH',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({ last_verified_date: today, verification_status: 'verified' }),
    });
    if (res.ok) {
      const { scheme: updated } = await res.json();
      setSchemes((prev) =>
        prev.map((s) => (s.id === updated.id ? { ...updated, staleOver30Days: false, ageDays: 0 } : s))
      );
    }
  };

  const handleToggleActive = async (scheme) => {
    const res = await fetch(apiUrl(`/api/governance/${encodeURIComponent(slug)}/schemes/${scheme.id}`), {
      method: 'PATCH',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({ is_active: scheme.is_active === false }),
    });
    if (res.ok) {
      const { scheme: updated } = await res.json();
      setSchemes((prev) => prev.map((s) => (s.id === updated.id ? { ...s, ...updated } : s)));
    }
  };

  if (!token) {
    return (
      <div className="mx-auto max-w-md rounded-3xl border-2 border-[var(--border-subtle)] bg-[var(--bg-surface)] p-6 shadow-sm">
        <div className="flex items-center gap-2 text-lg font-extrabold">
          <Shield className="h-5 w-5 text-[#0b4f43] dark:text-[#6ee7b7]" aria-hidden="true" />
          <span>Authorized Scheme Governance</span>
        </div>
        <form onSubmit={handleAuthenticate} className="mt-4 space-y-3">
          <label htmlFor="gov-key" className="block text-sm font-bold">
            Access Key
          </label>
          <input
            id="gov-key"
            type="password"
            required
            value={accessKey}
            onChange={(e) => setAccessKey(e.target.value)}
            className="min-h-[48px] w-full rounded-xl border-2 border-[var(--border-subtle)] bg-[var(--bg-page)] px-3.5 text-sm font-medium"
          />
          {error && <p className="text-xs font-bold text-red-700">{error}</p>}
          <button
            type="submit"
            className="crisp-btn-primary min-h-[48px] w-full rounded-xl text-sm font-extrabold"
          >
            Authenticate
          </button>
        </form>
      </div>
    );
  }

  return (
    <div className="space-y-4 pb-12">
      <h1 className="text-2xl font-extrabold">Scheme Governance ({schemes.length} schemes)</h1>
      <div className="space-y-2.5">
        {schemes.map((s) => (
          <div
            key={s.id}
            className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border-2 border-[var(--border-subtle)] bg-[var(--bg-surface)] p-4 text-sm"
          >
            <div>
              <div className="font-extrabold">{s.name?.en || s.id}</div>
              <div className="text-xs font-medium text-[var(--text-secondary)]">
                Verified: {s.last_verified_date} • Status: {s.is_active === false ? 'Inactive' : 'Active'}
                {s.staleOver30Days && (
                  <span className="ml-2 inline-flex items-center gap-1 font-extrabold text-[#c25710]">
                    <AlertTriangle className="h-3.5 w-3.5" aria-hidden="true" /> Stale ({s.ageDays}d)
                  </span>
                )}
              </div>
            </div>
            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => handleMarkVerifiedToday(s)}
                className="crisp-btn-primary inline-flex min-h-[42px] items-center gap-1.5 rounded-xl px-3.5 text-xs font-extrabold"
              >
                <CheckCircle className="h-4 w-4" aria-hidden="true" /> Verify Today
              </button>
              <button
                type="button"
                onClick={() => handleToggleActive(s)}
                className="min-h-[42px] rounded-xl border-2 border-[var(--border-subtle)] bg-[var(--bg-page)] px-3.5 text-xs font-bold hover:border-[#0b4f43]"
              >
                {s.is_active === false ? 'Activate' : 'Deactivate'}
              </button>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
