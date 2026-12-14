import { AlertCircle, ArrowLeft, CheckCircle2, Eye, EyeOff, Info } from 'lucide-react';
import { useEffect, useState } from 'react';
import { BrandMark } from '../components/BrandMark';
import { useAuth } from '../contexts/AuthContext';
import { BUSINESS_CATEGORIES } from '../i18n/translations';
import { apiRequest } from '../services/api';
import type { PublicUser, UserPreferences } from '../types';

type AuthView = 'login' | 'register';

interface AuthPageProps {
  initialMode?: 'login' | 'register';
  loggedOutMessage?: boolean;
  onBackToLanding: () => void;
}

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function validateStrongPassword(password: string): string | null {
  if (password.length < 8) {
    return 'Password must be at least 8 characters long.';
  }
  if (!/[A-Z]/.test(password)) {
    return 'Password must include at least one uppercase letter (A-Z).';
  }
  if (!/[a-z]/.test(password)) {
    return 'Password must include at least one lowercase letter (a-z).';
  }
  if (!/[0-9]/.test(password)) {
    return 'Password must include at least one number (0-9).';
  }
  if (!/[^A-Za-z0-9]/.test(password)) {
    return 'Password must include at least one special character (e.g. !@#$%).';
  }
  return null;
}

export function AuthPage({
  initialMode = 'login',
  loggedOutMessage = false,
  onBackToLanding,
}: AuthPageProps) {
  const { setSession } = useAuth();
  const [view, setView] = useState<AuthView>(initialMode);
  const [busy, setBusy] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(
    loggedOutMessage ? 'You have been logged out securely.' : null
  );

  // Login fields
  const [loginEmail, setLoginEmail] = useState('');
  const [loginPassword, setLoginPassword] = useState('');
  const [showLoginPwd, setShowLoginPwd] = useState(false);
  const [rememberMe, setRememberMe] = useState(false);
  const [showForgotNotice, setShowForgotNotice] = useState(false);

  // Registration fields
  const [fullName, setFullName] = useState('');
  const [businessName, setBusinessName] = useState('');
  const [regEmail, setRegEmail] = useState('');
  const [businessCategory, setBusinessCategory] = useState(BUSINESS_CATEGORIES[0]);
  const [regPassword, setRegPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showRegPwd, setShowRegPwd] = useState(false);

  useEffect(() => {
    setView(initialMode);
  }, [initialMode]);

  const switchView = (nextView: AuthView) => {
    setView(nextView);
    setErrorMsg(null);
    setSuccessMsg(null);
    setShowForgotNotice(false);
  };

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setSuccessMsg(null);

    const trimmedEmail = loginEmail.trim();
    if (!trimmedEmail || !loginPassword) {
      setErrorMsg('Please enter both your email address and password.');
      return;
    }
    if (!EMAIL_REGEX.test(trimmedEmail)) {
      setErrorMsg('Please enter a valid email address.');
      return;
    }

    setBusy(true);
    try {
      const res = await apiRequest<{
        token: string;
        user: PublicUser;
        preferences: UserPreferences;
      }>('/api/auth/login', {
        method: 'POST',
        body: JSON.stringify({
          email: trimmedEmail,
          password: loginPassword,
          rememberMe,
        }),
      });
      setSession(res);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Unable to sign in.');
    } finally {
      setBusy(false);
    }
  };

  const handleRegister = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setSuccessMsg(null);

    const cleanName = fullName.trim();
    const cleanBiz = businessName.trim();
    const cleanEmail = regEmail.trim();

    if (!cleanName || !cleanBiz || !cleanEmail || !regPassword || !confirmPassword || !businessCategory) {
      setErrorMsg('All registration fields are required.');
      return;
    }
    if (cleanName.length < 2) {
      setErrorMsg('Full Name must be at least 2 characters.');
      return;
    }
    if (cleanBiz.length < 2) {
      setErrorMsg('Business Name must be at least 2 characters.');
      return;
    }
    if (!EMAIL_REGEX.test(cleanEmail)) {
      setErrorMsg('Please enter a valid email address.');
      return;
    }

    const pwdError = validateStrongPassword(regPassword);
    if (pwdError) {
      setErrorMsg(pwdError);
      return;
    }
    if (regPassword !== confirmPassword) {
      setErrorMsg('Password and Confirm Password do not match.');
      return;
    }

    setBusy(true);
    try {
      const res = await apiRequest<{ message: string; user: PublicUser }>('/api/auth/register', {
        method: 'POST',
        body: JSON.stringify({
          fullName: cleanName,
          businessName: cleanBiz,
          email: cleanEmail,
          businessCategory,
          password: regPassword,
          confirmPassword,
        }),
      });

      // Redirect to Login page with registered email pre-filled and success message
      setLoginEmail(res.user.email);
      setLoginPassword('');
      setFullName('');
      setBusinessName('');
      setRegEmail('');
      setRegPassword('');
      setConfirmPassword('');
      setView('login');
      setErrorMsg(null);
      setSuccessMsg(res.message);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Registration failed.');
    } finally {
      setBusy(false);
    }
  };

  const passwordRules = [
    { label: 'At least 8 characters', ok: regPassword.length >= 8 },
    { label: 'Uppercase letter (A-Z)', ok: /[A-Z]/.test(regPassword) },
    { label: 'Lowercase letter (a-z)', ok: /[a-z]/.test(regPassword) },
    { label: 'Number (0-9)', ok: /[0-9]/.test(regPassword) },
    { label: 'Special character (!@#$%)', ok: /[^A-Za-z0-9]/.test(regPassword) },
  ];

  return (
    <div className="flex min-h-screen flex-col justify-between bg-slate-50">
      <header className="border-b border-slate-200 bg-white">
        <div className="mx-auto flex max-w-5xl items-center justify-between px-4 py-3.5 sm:px-6">
          <button
            type="button"
            onClick={onBackToLanding}
            className="inline-flex items-center gap-2 text-sm font-medium text-slate-600 hover:text-slate-900 cursor-pointer"
          >
            <ArrowLeft className="h-4 w-4" />
            <span>Back to Home</span>
          </button>
          <BrandMark />
        </div>
      </header>

      <main className="mx-auto w-full max-w-lg px-4 py-10 sm:px-6">
        <div className="rounded-xl border border-slate-200 bg-white p-6 shadow-xs sm:p-8">
          <div className="mb-6 flex rounded-lg bg-slate-100 p-1">
            <button
              type="button"
              onClick={() => switchView('login')}
              className={`flex-1 rounded-md py-2 text-sm font-semibold transition-colors cursor-pointer ${
                view === 'login' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Log In
            </button>
            <button
              type="button"
              onClick={() => switchView('register')}
              className={`flex-1 rounded-md py-2 text-sm font-semibold transition-colors cursor-pointer ${
                view === 'register' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Sign Up
            </button>
          </div>

          {errorMsg && (
            <div className="mb-5 flex items-start gap-2.5 rounded-lg border border-red-200 bg-red-50 p-3.5 text-sm text-red-800" role="alert">
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-red-600" />
              <span>{errorMsg}</span>
            </div>
          )}

          {successMsg && (
            <div className="mb-5 flex items-start gap-2.5 rounded-lg border border-emerald-200 bg-emerald-50 p-3.5 text-sm text-emerald-800" role="status">
              <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" />
              <span>{successMsg}</span>
            </div>
          )}

          {/* LOGIN VIEW */}
          {view === 'login' && (
            <form onSubmit={handleLogin} noValidate className="space-y-4">
              <div>
                <h1 className="font-display text-xl font-bold text-slate-900">Sign in to VyapaarAI</h1>
                <p className="mt-1 text-sm text-slate-500">
                  Access your business dashboard, inventory, sales, and AI assistant.
                </p>
              </div>

              <div>
                <label className="mb-1.5 block text-sm font-medium text-slate-700" htmlFor="login-email">
                  Email Address
                </label>
                <input
                  id="login-email"
                  type="email"
                  required
                  value={loginEmail}
                  onChange={(e) => setLoginEmail(e.target.value)}
                  placeholder="shopowner@example.com"
                  className="w-full rounded-lg border border-slate-300 px-3.5 py-2.5 text-sm text-slate-900 focus:border-[#0F2342] focus:outline-none"
                />
              </div>

              <div>
                <div className="mb-1.5 flex items-center justify-between">
                  <label className="text-sm font-medium text-slate-700" htmlFor="login-password">
                    Password
                  </label>
                  <button
                    type="button"
                    onClick={() => setShowForgotNotice((v) => !v)}
                    className="text-xs font-semibold text-teal-700 hover:underline cursor-pointer"
                  >
                    Forgot password?
                  </button>
                </div>
                <div className="relative">
                  <input
                    id="login-password"
                    type={showLoginPwd ? 'text' : 'password'}
                    required
                    value={loginPassword}
                    onChange={(e) => setLoginPassword(e.target.value)}
                    placeholder="Enter your password"
                    className="w-full rounded-lg border border-slate-300 px-3.5 py-2.5 pr-10 text-sm text-slate-900 focus:border-[#0F2342] focus:outline-none"
                  />
                  <button
                    type="button"
                    onClick={() => setShowLoginPwd((v) => !v)}
                    aria-label={showLoginPwd ? 'Hide password' : 'Show password'}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700 cursor-pointer"
                  >
                    {showLoginPwd ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                  </button>
                </div>
              </div>

              {showForgotNotice && (
                <div className="flex items-start gap-2.5 rounded-lg border border-slate-200 bg-slate-50 p-3.5 text-xs leading-relaxed text-slate-700">
                  <Info className="mt-0.5 h-4 w-4 shrink-0 text-[#0F2342]" />
                  <span>
                    Password recovery requires administrator assistance. Please contact your VyapaarAI administrator to reset access to your business account.
                  </span>
                </div>
              )}

              <label className="flex items-center gap-2 text-sm text-slate-700 cursor-pointer">
                <input
                  type="checkbox"
                  checked={rememberMe}
                  onChange={(e) => setRememberMe(e.target.checked)}
                  className="h-4 w-4 rounded border-slate-300 accent-[#0F2342]"
                />
                <span>Remember me on this device</span>
              </label>

              <button
                type="submit"
                disabled={busy}
                className="w-full rounded-lg bg-[#0F2342] px-4 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-[#17345E] disabled:opacity-60 cursor-pointer"
              >
                {busy ? 'Logging In...' : 'Login'}
              </button>

              <p className="pt-2 text-center text-xs text-slate-600">
                New to VyapaarAI?{' '}
                <button
                  type="button"
                  onClick={() => switchView('register')}
                  className="font-semibold text-teal-700 hover:underline cursor-pointer"
                >
                  Create an Account
                </button>
              </p>
            </form>
          )}

          {/* SIGN UP VIEW */}
          {view === 'register' && (
            <form onSubmit={handleRegister} noValidate className="space-y-4">
              <div>
                <h1 className="font-display text-xl font-bold text-slate-900">Create your business account</h1>
                <p className="mt-1 text-sm text-slate-500">
                  Set up your shop ledger with email and password protection.
                </p>
              </div>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block text-sm font-medium text-slate-700" htmlFor="reg-fullname">
                    Full Name
                  </label>
                  <input
                    id="reg-fullname"
                    type="text"
                    required
                    value={fullName}
                    onChange={(e) => setFullName(e.target.value)}
                    placeholder="e.g. Rajesh Kumar"
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-[#0F2342] focus:outline-none"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-sm font-medium text-slate-700" htmlFor="reg-bizname">
                    Business Name
                  </label>
                  <input
                    id="reg-bizname"
                    type="text"
                    required
                    value={businessName}
                    onChange={(e) => setBusinessName(e.target.value)}
                    placeholder="e.g. Sri Lakshmi Stores"
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-[#0F2342] focus:outline-none"
                  />
                </div>
              </div>

              <div>
                <label className="mb-1 block text-sm font-medium text-slate-700" htmlFor="reg-email">
                  Email Address
                </label>
                <input
                  id="reg-email"
                  type="email"
                  required
                  value={regEmail}
                  onChange={(e) => setRegEmail(e.target.value)}
                  placeholder="name@business.com"
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-[#0F2342] focus:outline-none"
                />
              </div>

              <div>
                <label className="mb-1 block text-sm font-medium text-slate-700" htmlFor="reg-category">
                  Business Category
                </label>
                <select
                  id="reg-category"
                  value={businessCategory}
                  onChange={(e) => setBusinessCategory(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm focus:border-[#0F2342] focus:outline-none"
                >
                  {BUSINESS_CATEGORIES.map((cat) => (
                    <option key={cat} value={cat}>
                      {cat}
                    </option>
                  ))}
                </select>
              </div>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block text-sm font-medium text-slate-700" htmlFor="reg-pwd">
                    Password
                  </label>
                  <div className="relative">
                    <input
                      id="reg-pwd"
                      type={showRegPwd ? 'text' : 'password'}
                      required
                      value={regPassword}
                      onChange={(e) => setRegPassword(e.target.value)}
                      placeholder="Strong password"
                      className="w-full rounded-lg border border-slate-300 px-3 py-2 pr-9 text-sm focus:border-[#0F2342] focus:outline-none"
                    />
                    <button
                      type="button"
                      onClick={() => setShowRegPwd((v) => !v)}
                      aria-label={showRegPwd ? 'Hide password' : 'Show password'}
                      className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700 cursor-pointer"
                    >
                      {showRegPwd ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                    </button>
                  </div>
                </div>
                <div>
                  <label className="mb-1 block text-sm font-medium text-slate-700" htmlFor="reg-cpwd">
                    Confirm Password
                  </label>
                  <input
                    id="reg-cpwd"
                    type={showRegPwd ? 'text' : 'password'}
                    required
                    value={confirmPassword}
                    onChange={(e) => setConfirmPassword(e.target.value)}
                    placeholder="Re-enter password"
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-[#0F2342] focus:outline-none"
                  />
                </div>
              </div>

              <div className="rounded-lg border border-slate-200 bg-slate-50 p-3">
                <p className="mb-1.5 text-xs font-semibold text-slate-700">Password Requirements</p>
                <div className="grid grid-cols-1 gap-1 sm:grid-cols-2">
                  {passwordRules.map((rule) => (
                    <span
                      key={rule.label}
                      className={`text-xs ${rule.ok ? 'font-medium text-emerald-700' : 'text-slate-500'}`}
                    >
                      {rule.ok ? '✓ ' : '· '}
                      {rule.label}
                    </span>
                  ))}
                </div>
              </div>

              <button
                type="submit"
                disabled={busy}
                className="w-full rounded-lg bg-[#0F2342] px-4 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-[#17345E] disabled:opacity-60 cursor-pointer"
              >
                {busy ? 'Creating Account...' : 'Sign Up'}
              </button>

              <p className="pt-2 text-center text-xs text-slate-600">
                Already have an account?{' '}
                <button
                  type="button"
                  onClick={() => switchView('login')}
                  className="font-semibold text-teal-700 hover:underline cursor-pointer"
                >
                  Log In
                </button>
              </p>
            </form>
          )}
        </div>
      </main>

      <footer className="py-5 text-center text-xs text-slate-500">
        VyapaarAI – Smarter Business, Simpler Growth
      </footer>
    </div>
  );
}
