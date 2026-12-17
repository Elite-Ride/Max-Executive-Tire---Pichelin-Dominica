import React, { useEffect, useState } from 'react';
import { X, Lock, ShieldCheck, KeyRound, AlertCircle, Eye, EyeOff, Loader2 } from 'lucide-react';

interface AdminLoginModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSuccessLogin: (token: string) => void;
}

type AuthMode = 'loading' | 'unclaimed' | 'env' | 'claimed';

export const AdminLoginModal: React.FC<AdminLoginModalProps> = ({
  isOpen,
  onClose,
  onSuccessLogin,
}) => {
  const [authMode, setAuthMode] = useState<AuthMode>('loading');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!isOpen) return;

    let cancelled = false;
    setError('');
    setPassword('');
    setConfirmPassword('');
    setAuthMode('loading');

    fetch('/api/admin/auth/status')
      .then((res) => res.json())
      .then((data) => {
        if (cancelled) return;
        const mode = data?.mode;
        if (mode === 'unclaimed' || mode === 'env' || mode === 'claimed') {
          setAuthMode(mode);
        } else {
          setAuthMode('claimed');
        }
      })
      .catch(() => {
        if (!cancelled) {
          setAuthMode('claimed');
          setError('Unable to reach authentication server. Please verify the server is running.');
        }
      });

    return () => {
      cancelled = true;
    };
  }, [isOpen]);

  if (!isOpen) return null;

  const isFirstRunSetup = authMode === 'unclaimed';

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');

    const trimmed = password.trim();
    if (!trimmed) {
      setError('Please enter your admin password.');
      return;
    }

    if (isFirstRunSetup) {
      if (trimmed.length < 6) {
        setError('Please choose a password with at least 6 characters.');
        return;
      }
      if (trimmed !== confirmPassword.trim()) {
        setError('Passwords do not match.');
        return;
      }
    }

    setSubmitting(true);
    try {
      const endpoint = isFirstRunSetup ? '/api/admin/auth/setup' : '/api/admin/auth/login';
      const res = await fetch(endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ password: trimmed }),
      });

      const data = await res.json().catch(() => ({}));
      if (!res.ok || !data?.token) {
        setError(data?.error || 'Authentication failed. Please check your password.');
        return;
      }

      setPassword('');
      setConfirmPassword('');
      onSuccessLogin(data.token);
    } catch {
      setError('Network error communicating with authentication server.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/75 backdrop-blur-xs p-4 overflow-y-auto animate-fade-in">
      <div className="bg-white rounded-2xl max-w-md w-full p-6 sm:p-8 shadow-2xl border border-slate-200 space-y-6 relative">
        <button
          type="button"
          onClick={onClose}
          aria-label="Close admin login"
          className="absolute top-4 right-4 p-2 text-slate-400 hover:text-slate-700 rounded-full transition cursor-pointer"
        >
          <X className="w-5 h-5" />
        </button>

        <div className="text-center space-y-2">
          <div className="w-12 h-12 rounded-2xl bg-blue-50 text-[#0984E3] flex items-center justify-center mx-auto border border-blue-200 shadow-inner">
            <Lock className="w-6 h-6" />
          </div>
          <h3 className="text-xl font-extrabold text-[#2D3436]">
            {isFirstRunSetup ? 'Set Up Manager Admin Access' : 'Maranatha Square Manager Login'}
          </h3>
          <p className="text-xs text-slate-500">
            {isFirstRunSetup
              ? 'Create your workshop manager password to lock and protect admin operations.'
              : 'Server-verified admin sign-in to manage orders, inventory, staff, and payroll.'}
          </p>
        </div>

        {error && (
          <div className="flex items-center gap-2 bg-red-50 text-red-700 p-3 rounded-xl border border-red-200 text-xs font-semibold">
            <AlertCircle className="w-4 h-4 shrink-0 text-red-500" />
            <span>{error}</span>
          </div>
        )}

        {authMode === 'loading' ? (
          <div className="py-8 flex items-center justify-center gap-2 text-xs font-semibold text-slate-500">
            <Loader2 className="w-4 h-4 animate-spin text-[#0984E3]" />
            <span>Checking server security configuration...</span>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="space-y-4">
            {isFirstRunSetup && (
              <div className="bg-blue-50 border border-blue-200 text-blue-900 text-xs p-3 rounded-xl leading-relaxed">
                <strong>First-Run Security Setup:</strong> No server admin passcode is configured yet. Choose an admin password below (or configure <code className="font-mono bg-blue-100 px-1 rounded">ADMIN_PASSCODE</code> in Settings &rarr; Secrets).
              </div>
            )}

            <div className="space-y-1.5">
              <div className="flex justify-between items-center">
                <label className="text-xs font-bold text-slate-700 block">
                  {isFirstRunSetup ? 'Create Manager Password' : 'Manager Password'}
                </label>
                <button
                  type="button"
                  onClick={() => setShowPassword((prev) => !prev)}
                  className="text-[11px] text-[#0984E3] hover:text-[#0770c2] font-semibold flex items-center gap-1 transition cursor-pointer"
                >
                  {showPassword ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                  <span>{showPassword ? 'Hide' : 'Show'}</span>
                </button>
              </div>
              <div className="relative">
                <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none text-slate-400">
                  <KeyRound className="w-4 h-4" />
                </div>
                <input
                  type={showPassword ? 'text' : 'password'}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="w-full pl-10 pr-10 py-2.5 rounded-xl border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-[#0984E3] bg-slate-50 font-medium text-slate-900"
                  placeholder={isFirstRunSetup ? 'At least 6 characters...' : 'Enter manager password...'}
                  required
                  autoComplete={isFirstRunSetup ? 'new-password' : 'current-password'}
                />
              </div>
            </div>

            {isFirstRunSetup && (
              <div className="space-y-1.5">
                <label className="text-xs font-bold text-slate-700 block">
                  Confirm Manager Password
                </label>
                <div className="relative">
                  <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none text-slate-400">
                    <KeyRound className="w-4 h-4" />
                  </div>
                  <input
                    type={showPassword ? 'text' : 'password'}
                    value={confirmPassword}
                    onChange={(e) => setConfirmPassword(e.target.value)}
                    className="w-full pl-10 pr-4 py-2.5 rounded-xl border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-[#0984E3] bg-slate-50 font-medium text-slate-900"
                    placeholder="Re-enter password..."
                    required
                    autoComplete="new-password"
                  />
                </div>
              </div>
            )}

            <button
              type="submit"
              disabled={submitting}
              className="w-full bg-[#0984E3] hover:bg-[#0873c4] disabled:opacity-50 text-white font-bold py-3 px-4 rounded-xl shadow-md transition flex items-center justify-center gap-2 text-sm cursor-pointer"
            >
              {submitting ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  <span>{isFirstRunSetup ? 'Saving Admin Password...' : 'Verifying...'}</span>
                </>
              ) : (
                <>
                  <ShieldCheck className="w-4 h-4" />
                  <span>{isFirstRunSetup ? 'Claim Admin Password & Sign In' : 'Sign In to Admin Portal'}</span>
                </>
              )}
            </button>
          </form>
        )}

        <div className="bg-slate-50 rounded-xl p-3 border border-slate-200 text-[11px] text-slate-500 text-center">
          Authorized personnel only. Session tokens are verified on the server and cleared when you close or sign out.
        </div>
      </div>
    </div>
  );
};
