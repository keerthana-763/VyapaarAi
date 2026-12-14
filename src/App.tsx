import { useCallback, useEffect, useState } from 'react';
import { AuthProvider, useAuth } from './contexts/AuthContext';
import { type AppRoute, DashboardLayout } from './layouts/DashboardLayout';
import { AiAssistantPage } from './pages/AiAssistantPage';
import { AiInsightsPage } from './pages/AiInsightsPage';
import { AnalyticsPage } from './pages/AnalyticsPage';
import { AuthPage } from './pages/AuthPage';
import { DashboardPage } from './pages/DashboardPage';
import { ExpensesPage } from './pages/ExpensesPage';
import { InventoryPage } from './pages/InventoryPage';
import { LandingPage } from './pages/LandingPage';
import { ReportsPage } from './pages/ReportsPage';
import { SalesPage } from './pages/SalesPage';
import { SettingsPage } from './pages/SettingsPage';
import { apiRequest } from './services/api';
import type { BusinessMetricsSummary } from './types';

function VyapaarAppShell() {
  const { user, loading, justLoggedOut, clearLoggedOutFlag } = useAuth();
  const [publicScreen, setPublicScreen] = useState<'landing' | 'auth'>('landing');
  const [authMode, setAuthMode] = useState<'login' | 'register'>('login');
  const [activeRoute, setActiveRoute] = useState<AppRoute>('dashboard');

  const [unreadAlertsCount, setUnreadAlertsCount] = useState(0);
  const [hasDemoData, setHasDemoData] = useState(false);
  const [refreshCounter, setRefreshCounter] = useState(0);

  const syncShellMeta = useCallback(async () => {
    if (!user) return;
    try {
      const res = await apiRequest<BusinessMetricsSummary>('/api/analytics/summary?period=all');
      setUnreadAlertsCount(res.summary.unreadAlertsCount || 0);
      setHasDemoData(Boolean(res.hasDemoData));
    } catch {
      // ignore transient error
    }
  }, [user]);

  useEffect(() => {
    syncShellMeta();
  }, [syncShellMeta]);

  useEffect(() => {
    if (justLoggedOut) {
      setActiveRoute('dashboard');
      setAuthMode('login');
      setPublicScreen('auth');
    }
  }, [justLoggedOut]);

  const handleClearDemoData = async () => {
    try {
      await apiRequest('/api/settings/demo/clear', { method: 'DELETE' });
      await syncShellMeta();
      setRefreshCounter((c) => c + 1);
    } catch {
      // keep UI safe on transient network error
    }
  };

  if (loading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-slate-50">
        <div className="text-center">
          <div className="mx-auto h-8 w-8 animate-spin rounded-full border-2 border-[#0F2342] border-t-transparent" />
          <p className="mt-3 text-sm font-medium text-slate-600">Loading VyapaarAI...</p>
        </div>
      </div>
    );
  }

  if (!user) {
    if (publicScreen === 'auth') {
      return (
        <AuthPage
          initialMode={authMode}
          loggedOutMessage={justLoggedOut}
          onBackToLanding={() => {
            clearLoggedOutFlag();
            setPublicScreen('landing');
          }}
        />
      );
    }
    return (
      <LandingPage
        onNavigateAuth={(mode) => {
          clearLoggedOutFlag();
          setAuthMode(mode);
          setPublicScreen('auth');
        }}
      />
    );
  }

  const handleDataChanged = () => {
    syncShellMeta();
  };

  return (
    <DashboardLayout
      activeRoute={activeRoute}
      onNavigate={setActiveRoute}
      unreadAlertsCount={unreadAlertsCount}
      hasDemoData={hasDemoData}
      onClearDemoData={handleClearDemoData}
    >
      <div key={`${activeRoute}-${refreshCounter}`}>
        {activeRoute === 'dashboard' && (
          <DashboardPage onNavigate={setActiveRoute} onDataChanged={handleDataChanged} />
        )}
        {activeRoute === 'inventory' && <InventoryPage onDataChanged={handleDataChanged} />}
        {activeRoute === 'sales' && <SalesPage onDataChanged={handleDataChanged} />}
        {activeRoute === 'expenses' && <ExpensesPage onDataChanged={handleDataChanged} />}
        {activeRoute === 'ai-assistant' && <AiAssistantPage />}
        {activeRoute === 'ai-insights' && <AiInsightsPage />}
        {activeRoute === 'analytics' && <AnalyticsPage />}
        {activeRoute === 'reports' && <ReportsPage />}
        {activeRoute === 'settings' && (
          <SettingsPage hasDemoData={hasDemoData} onDataChanged={handleDataChanged} />
        )}
      </div>
    </DashboardLayout>
  );
}

export default function App() {
  return (
    <AuthProvider>
      <VyapaarAppShell />
    </AuthProvider>
  );
}
