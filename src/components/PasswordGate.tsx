import {useState, type FormEvent} from 'react';
import {Eye, EyeOff, Lock, ShieldCheck} from 'lucide-react';

interface PasswordGateProps {
  onUnlock: (password: string) => void;
}

export function PasswordGate({onUnlock}: PasswordGateProps) {
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const trimmed = password;
    if (!trimmed) {
      setError('Enter the team password to continue.');
      return;
    }

    setError(null);
    setIsSubmitting(true);

    try {
      const response = await fetch('/api/auth/verify', {
        method: 'POST',
        headers: {'Content-Type': 'application/json'},
        body: JSON.stringify({password: trimmed}),
      });

      const payload = (await response.json().catch(() => null)) as {error?: string; ok?: boolean} | null;

      if (!response.ok) {
        setError(payload?.error || `Sign-in failed (HTTP ${response.status}).`);
        return;
      }

      onUnlock(trimmed);
    } catch {
      setError('Unable to reach the server. Please check your connection and try again.');
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <div className="min-h-screen bg-[#F6F7F9] flex flex-col">
      <header className="w-full border-b border-[#E2E6EC] bg-[#FFFFFF]">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-8">
          <div className="flex items-center gap-2.5 whitespace-nowrap shrink-0">
            <ShieldCheck className="w-5 h-5 text-[#1E3A5F]" aria-hidden="true" />
            <span className="font-display text-lg font-semibold tracking-tight text-[#0F172A]">
              ChurnGuard
            </span>
          </div>
          <span className="text-xs text-[#64748B] whitespace-nowrap shrink-0">
            Telecom Retention Workspace
          </span>
        </div>
      </header>

      <main className="flex-1 flex items-center justify-center px-4 py-12">
        <div className="w-full max-w-md bg-[#FFFFFF] border border-[#E2E6EC] rounded-xl p-6 sm:p-8">
          <div className="flex items-center justify-center w-11 h-11 rounded-lg bg-[#EEF3F8] text-[#1E3A5F] mb-5">
            <Lock className="w-5 h-5" aria-hidden="true" />
          </div>

          <h1 className="font-display text-2xl font-semibold tracking-tight text-[#0F172A] mb-2">
            Sign in to ChurnGuard
          </h1>
          <p className="text-sm leading-relaxed text-[#475569] mb-6">
            Enter your team access password to review customer churn risk and coordinate retention actions.
          </p>

          <form onSubmit={handleSubmit} className="space-y-4" noValidate>
            <div>
              <label
                htmlFor="gate-password"
                className="block text-sm font-medium text-[#0F172A] mb-1.5"
              >
                Access password
              </label>
              <div className="relative">
                <input
                  id="gate-password"
                  type={showPassword ? 'text' : 'password'}
                  autoComplete="current-password"
                  autoFocus
                  value={password}
                  onChange={(e) => {
                    setPassword(e.target.value);
                    if (error) setError(null);
                  }}
                  disabled={isSubmitting}
                  placeholder="Enter password"
                  className="w-full min-h-[44px] pl-3.5 pr-11 py-2.5 text-sm text-[#0F172A] placeholder:text-[#94A3B8] bg-[#FFFFFF] border border-[#CBD3DE] rounded-lg focus:outline-none focus:ring-2 focus:ring-[#1E3A5F]/20 focus:border-[#1E3A5F] disabled:opacity-60"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((prev) => !prev)}
                  aria-label={showPassword ? 'Hide password' : 'Show password'}
                  disabled={isSubmitting}
                  className="absolute right-1.5 top-1/2 -translate-y-1/2 w-9 h-9 flex items-center justify-center rounded-md text-[#64748B] hover:text-[#0F172A] hover:bg-[#F0F2F5] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1E3A5F]"
                >
                  {showPassword ? (
                    <EyeOff className="w-4 h-4" aria-hidden="true" />
                  ) : (
                    <Eye className="w-4 h-4" aria-hidden="true" />
                  )}
                </button>
              </div>
            </div>

            {error && (
              <div
                role="alert"
                className="text-sm text-[#B91C1C] bg-[#FEF2F2] border border-[#FECACA] rounded-lg px-3.5 py-2.5"
              >
                {error}
              </div>
            )}

            <button
              type="submit"
              disabled={isSubmitting}
              className="w-full min-h-[44px] px-4 py-2.5 text-sm font-medium text-[#FFFFFF] bg-[#1E3A5F] hover:bg-[#152A45] rounded-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1E3A5F] focus-visible:ring-offset-2 disabled:opacity-60 disabled:cursor-not-allowed cursor-pointer"
            >
              {isSubmitting ? 'Checking password...' : 'Unlock workspace'}
            </button>
          </form>

          <p className="mt-6 text-xs leading-relaxed text-[#64748B]">
            Your password is verified by the server on every request and is never stored in your browser.
          </p>
        </div>
      </main>
    </div>
  );
}
