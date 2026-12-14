import { CheckCircle2, Database, KeyRound, LogOut, Trash2 } from 'lucide-react';
import { useEffect, useState } from 'react';
import { useAuth } from '../contexts/AuthContext';
import { BUSINESS_CATEGORIES, translate } from '../i18n/translations';
import { apiRequest } from '../services/api';
import type { LanguageCode, PublicUser, UserPreferences } from '../types';

interface SettingsPageProps {
  hasDemoData: boolean;
  onDataChanged: () => void;
}

export function SettingsPage({ hasDemoData, onDataChanged }: SettingsPageProps) {
  const { user, preferences, language, setLanguage, refreshSession, logout } = useAuth();

  const [fullName, setFullName] = useState(user?.fullName || '');
  const [businessName, setBusinessName] = useState(user?.businessName || '');
  const [phone, setPhone] = useState(user?.phone || '');
  const [businessCategory, setBusinessCategory] = useState(user?.businessCategory || BUSINESS_CATEGORIES[0]);
  const [lowStockAlertsEnabled, setLowStockAlertsEnabled] = useState(preferences?.lowStockAlertsEnabled ?? true);
  const [dailySummaryEnabled, setDailySummaryEnabled] = useState(preferences?.dailySummaryEnabled ?? true);

  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');

  const [savingProfile, setSavingProfile] = useState(false);
  const [savingPwd, setSavingPwd] = useState(false);
  const [busyDemo, setBusyDemo] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  useEffect(() => {
    if (user) {
      setFullName(user.fullName);
      setBusinessName(user.businessName);
      setPhone(user.phone || '');
      setBusinessCategory(user.businessCategory);
    }
    if (preferences) {
      setLowStockAlertsEnabled(preferences.lowStockAlertsEnabled);
      setDailySummaryEnabled(preferences.dailySummaryEnabled);
    }
  }, [user, preferences]);

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingProfile(true);
    setError(null);
    setSuccess(null);
    try {
      await apiRequest<{ user: PublicUser }>('/api/settings/profile', {
        method: 'PUT',
        body: JSON.stringify({ fullName, businessName, phone, businessCategory }),
      });
      await apiRequest<{ preferences: UserPreferences }>('/api/settings/preferences', {
        method: 'PUT',
        body: JSON.stringify({ language, lowStockAlertsEnabled, dailySummaryEnabled }),
      });
      await refreshSession();
      setSuccess('Business profile and preferences saved.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to save profile.');
    } finally {
      setSavingProfile(false);
    }
  };

  const handleChangePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSuccess(null);
    if (newPassword !== confirmPassword) {
      setError('New password and confirm password must match.');
      return;
    }
    setSavingPwd(true);
    try {
      const res = await apiRequest<{ message: string }>('/api/settings/change-password', {
        method: 'POST',
        body: JSON.stringify({ currentPassword, newPassword, confirmPassword }),
      });
      setCurrentPassword('');
      setNewPassword('');
      setConfirmPassword('');
      setSuccess(res.message);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to update password.');
    } finally {
      setSavingPwd(false);
    }
  };

  const handleLoadDemo = async () => {
    setBusyDemo(true);
    setError(null);
    setSuccess(null);
    try {
      const res = await apiRequest<{ message: string }>('/api/settings/demo/load', { method: 'POST' });
      setSuccess(res.message);
      onDataChanged();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not load demo data.');
    } finally {
      setBusyDemo(false);
    }
  };

  const handleClearDemo = async () => {
    setBusyDemo(true);
    setError(null);
    setSuccess(null);
    try {
      const res = await apiRequest<{ message: string }>('/api/settings/demo/clear', { method: 'DELETE' });
      setSuccess(res.message);
      onDataChanged();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not clear demo data.');
    } finally {
      setBusyDemo(false);
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-display text-2xl font-bold text-slate-900">{translate(language, 'navSettings')}</h1>
        <p className="mt-0.5 text-sm text-slate-500">
          Manage your business details, preferred language, notification rules, and security.
        </p>
      </div>

      {error && (
        <div className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800">{error}</div>
      )}
      {success && (
        <div className="flex items-center gap-2 rounded-lg border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-800">
          <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-600" />
          <span>{success}</span>
        </div>
      )}

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* Profile & Preferences */}
        <form
          onSubmit={handleSaveProfile}
          className="space-y-5 rounded-xl border border-slate-200 bg-white p-6 lg:col-span-7"
        >
          <h2 className="font-display text-lg font-bold text-slate-900">Business Profile &amp; Preferences</h2>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-700">Full Name</label>
              <input
                type="text"
                required
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-700">Business Name</label>
              <input
                type="text"
                required
                value={businessName}
                onChange={(e) => setBusinessName(e.target.value)}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-700">Email Address</label>
              <input
                type="email"
                disabled
                value={user?.email || ''}
                className="w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-sm text-slate-500"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-700">Phone Number (Optional)</label>
              <input
                type="tel"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                placeholder="Optional contact number"
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-700">Business Category</label>
              <select
                value={businessCategory}
                onChange={(e) => setBusinessCategory(e.target.value)}
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
              >
                {BUSINESS_CATEGORIES.map((cat) => (
                  <option key={cat} value={cat}>
                    {cat}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-700">Preferred Language</label>
              <select
                value={language}
                onChange={(e) => setLanguage(e.target.value as LanguageCode)}
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
              >
                <option value="en">English</option>
                <option value="kn">ಕನ್ನಡ (Kannada)</option>
                <option value="hi">हिन्दी (Hindi)</option>
              </select>
            </div>
          </div>

          <div className="space-y-3 border-t border-slate-100 pt-4">
            <label className="flex items-center justify-between text-sm text-slate-700 cursor-pointer">
              <span>Enable automatic low-stock alerts</span>
              <input
                type="checkbox"
                checked={lowStockAlertsEnabled}
                onChange={(e) => setLowStockAlertsEnabled(e.target.checked)}
                className="h-4 w-4 accent-[#0F2342]"
              />
            </label>
            <label className="flex items-center justify-between text-sm text-slate-700 cursor-pointer">
              <span>Enable daily business summary insights</span>
              <input
                type="checkbox"
                checked={dailySummaryEnabled}
                onChange={(e) => setDailySummaryEnabled(e.target.checked)}
                className="h-4 w-4 accent-[#0F2342]"
              />
            </label>
          </div>

          <button
            type="submit"
            disabled={savingProfile}
            className="rounded-lg bg-[#0F2342] px-5 py-2.5 text-sm font-semibold text-white hover:bg-[#17345E] disabled:opacity-60 cursor-pointer"
          >
            {savingProfile ? 'Saving...' : translate(language, 'saveChanges')}
          </button>
        </form>

        {/* Right Column: Password, Demo Data, Environment Info, Logout */}
        <div className="space-y-6 lg:col-span-5">
          <form
            onSubmit={handleChangePassword}
            className="space-y-3.5 rounded-xl border border-slate-200 bg-white p-6"
          >
            <div className="flex items-center gap-2">
              <KeyRound className="h-4 w-4 text-[#0F2342]" />
              <h2 className="font-display text-base font-bold text-slate-900">Change Password</h2>
            </div>
            <input
              type="password"
              required
              placeholder="Current password"
              value={currentPassword}
              onChange={(e) => setCurrentPassword(e.target.value)}
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
            />
            <input
              type="password"
              required
              minLength={8}
              placeholder="New password (8+ chars, A-Z, a-z, 0-9, symbol)"
              value={newPassword}
              onChange={(e) => setNewPassword(e.target.value)}
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
            />
            <input
              type="password"
              required
              minLength={8}
              placeholder="Confirm new password"
              value={confirmPassword}
              onChange={(e) => setConfirmPassword(e.target.value)}
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
            />
            <button
              type="submit"
              disabled={savingPwd}
              className="w-full rounded-lg border border-slate-300 bg-white px-4 py-2 text-xs font-semibold text-slate-800 hover:bg-slate-50 cursor-pointer"
            >
              {savingPwd ? 'Updating...' : 'Update Password'}
            </button>
          </form>

          <div className="rounded-xl border border-slate-200 bg-white p-6">
            <h2 className="font-display text-base font-bold text-slate-900">Sample Shop Data</h2>
            <p className="mt-1 text-xs leading-relaxed text-slate-500">
              Load Rice, Sugar, Cooking Oil, Biscuits, Milk, and Soap as tagged demo records—or remove demo records without touching real transactions.
            </p>
            <div className="mt-4 flex flex-wrap gap-2">
              <button
                type="button"
                onClick={handleLoadDemo}
                disabled={busyDemo}
                className="inline-flex items-center gap-1.5 rounded-lg bg-teal-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-teal-700 cursor-pointer"
              >
                <Database className="h-3.5 w-3.5" />
                <span>{translate(language, 'loadSampleData')}</span>
              </button>
              {hasDemoData && (
                <button
                  type="button"
                  onClick={handleClearDemo}
                  disabled={busyDemo}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-red-300 bg-red-50 px-3.5 py-2 text-xs font-semibold text-red-700 hover:bg-red-100 cursor-pointer"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                  <span>{translate(language, 'removeDemoData')}</span>
                </button>
              )}
            </div>

            <div className="mt-4 border-t border-slate-100 pt-3 text-xs text-slate-500 space-y-1">
              <p>
                Database Engine:{' '}
                <strong className="text-slate-800">SQLite (./data/vyapaarai.db)</strong>
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={logout}
            className="flex w-full items-center justify-center gap-2 rounded-xl border border-red-200 bg-white px-4 py-3 text-sm font-semibold text-red-600 hover:bg-red-50 cursor-pointer"
          >
            <LogOut className="h-4 w-4" />
            <span>{translate(language, 'logout')}</span>
          </button>
        </div>
      </div>
    </div>
  );
}
