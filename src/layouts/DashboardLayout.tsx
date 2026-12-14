import {
  BarChart3,
  Bell,
  Bot,
  FileSpreadsheet,
  LayoutDashboard,
  Lightbulb,
  LogOut,
  Menu,
  Package,
  ReceiptIndianRupee,
  Settings,
  ShoppingCart,
  Trash2,
  X,
} from 'lucide-react';
import { useState } from 'react';
import { BrandMark } from '../components/BrandMark';
import { useAuth } from '../contexts/AuthContext';
import { translate } from '../i18n/translations';
import type { LanguageCode } from '../types';

export type AppRoute =
  | 'dashboard'
  | 'inventory'
  | 'sales'
  | 'expenses'
  | 'ai-assistant'
  | 'ai-insights'
  | 'analytics'
  | 'reports'
  | 'settings';

interface DashboardLayoutProps {
  activeRoute: AppRoute;
  onNavigate: (route: AppRoute) => void;
  unreadAlertsCount: number;
  hasDemoData: boolean;
  onClearDemoData: () => Promise<void>;
  children: React.ReactNode;
}

export function DashboardLayout({
  activeRoute,
  onNavigate,
  unreadAlertsCount,
  hasDemoData,
  onClearDemoData,
  children,
}: DashboardLayoutProps) {
  const { user, language, setLanguage, logout } = useAuth();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [avatarError, setAvatarError] = useState(false);
  const [clearingDemo, setClearingDemo] = useState(false);

  const navItems: Array<{ id: AppRoute; label: string; icon: React.ComponentType<{ className?: string }>; badge?: number }> = [
    { id: 'dashboard', label: translate(language, 'navDashboard'), icon: LayoutDashboard },
    {
      id: 'inventory',
      label: translate(language, 'navInventory'),
      icon: Package,
      badge: unreadAlertsCount > 0 ? unreadAlertsCount : undefined,
    },
    { id: 'sales', label: translate(language, 'navSales'), icon: ShoppingCart },
    { id: 'expenses', label: translate(language, 'navExpenses'), icon: ReceiptIndianRupee },
    { id: 'ai-assistant', label: translate(language, 'navAiAssistant'), icon: Bot },
    { id: 'ai-insights', label: translate(language, 'navAiInsights'), icon: Lightbulb },
    { id: 'analytics', label: translate(language, 'navAnalytics'), icon: BarChart3 },
    { id: 'reports', label: translate(language, 'navReports'), icon: FileSpreadsheet },
    { id: 'settings', label: translate(language, 'navSettings'), icon: Settings },
  ];

  const activeNav = navItems.find((n) => n.id === activeRoute);

  const handleSelectNav = (id: AppRoute) => {
    onNavigate(id);
    setMobileMenuOpen(false);
  };

  const handleClearDemo = async () => {
    setClearingDemo(true);
    try {
      await onClearDemoData();
    } finally {
      setClearingDemo(false);
    }
  };

  const SidebarContent = (
    <div className="flex h-full flex-col justify-between bg-[#0F2342] text-white">
      <div>
        <div className="flex items-center justify-between border-b border-white/10 px-5 py-4">
          <BrandMark lightText />
          <button
            type="button"
            onClick={() => setMobileMenuOpen(false)}
            className="rounded-md p-1 text-slate-300 hover:bg-white/10 hover:text-white lg:hidden cursor-pointer"
            aria-label="Close navigation menu"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <nav className="mt-4 space-y-1 px-3" aria-label="Main navigation">
          {navItems.map((item) => {
            const Icon = item.icon;
            const isActive = activeRoute === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => handleSelectNav(item.id)}
                className={`flex w-full items-center justify-between rounded-lg px-3.5 py-2.5 text-left text-sm font-medium transition-colors cursor-pointer ${
                  isActive
                    ? 'bg-teal-600 text-white'
                    : 'text-slate-200 hover:bg-white/10 hover:text-white'
                }`}
              >
                <span className="flex items-center gap-3 truncate">
                  <Icon className="h-4 w-4 shrink-0" />
                  <span className="truncate">{item.label}</span>
                </span>
                {item.badge !== undefined && (
                  <span className="ml-2 rounded bg-red-600 px-1.5 py-0.5 font-mono text-[11px] font-bold text-white tabular-nums">
                    {item.badge}
                  </span>
                )}
              </button>
            );
          })}
        </nav>
      </div>

      <div className="border-t border-white/10 p-4">
        <div className="flex items-center gap-3">
          <div className="h-10 w-10 shrink-0 overflow-hidden rounded-lg bg-white/10">
            {!avatarError ? (
              <img
                src="/src/assets/images/avatar_shop_owner_1797150237603.jpg"
                alt={user?.fullName || 'Shop Owner'}
                className="h-full w-full object-cover"
                referrerPolicy="no-referrer"
                onError={() => setAvatarError(true)}
              />
            ) : (
              <div className="flex h-full w-full items-center justify-center text-sm font-bold text-white">
                {(user?.fullName || 'V').slice(0, 1).toUpperCase()}
              </div>
            )}
          </div>
          <div className="min-w-0 flex-1">
            <p className="truncate text-sm font-semibold text-white">{user?.businessName}</p>
            <p className="truncate text-xs text-slate-300">{user?.fullName}</p>
          </div>
        </div>
        <button
          type="button"
          onClick={logout}
          className="mt-3 flex w-full items-center justify-center gap-2 rounded-lg border border-white/15 px-3 py-2 text-xs font-semibold text-slate-200 transition-colors hover:bg-white/10 hover:text-white cursor-pointer"
        >
          <LogOut className="h-3.5 w-3.5" />
          <span>{translate(language, 'logout')}</span>
        </button>
      </div>
    </div>
  );

  return (
    <div className="flex min-h-screen bg-slate-50 text-slate-900">
      {/* Desktop Sidebar */}
      <aside className="hidden w-64 shrink-0 lg:block">{SidebarContent}</aside>

      {/* Mobile Drawer */}
      {mobileMenuOpen && (
        <div className="fixed inset-0 z-50 flex lg:hidden">
          <div className="fixed inset-0 bg-slate-900/50" onClick={() => setMobileMenuOpen(false)} />
          <div className="relative z-10 w-72 max-w-[85vw]">{SidebarContent}</div>
        </div>
      )}

      {/* Main Content Area */}
      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-20 flex h-16 items-center justify-between gap-4 border-b border-slate-200 bg-white px-4 sm:px-6">
          <div className="flex min-w-0 items-center gap-3">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              className="rounded-lg border border-slate-200 p-2 text-slate-700 hover:bg-slate-50 lg:hidden cursor-pointer"
              aria-label="Open navigation menu"
            >
              <Menu className="h-5 w-5" />
            </button>
            <div className="min-w-0">
              <div className="flex items-center gap-2 text-xs text-slate-500">
                <span className="truncate">{user?.businessName}</span>
                <span aria-hidden="true">/</span>
                <span className="font-semibold text-slate-900 truncate">{activeNav?.label}</span>
              </div>
            </div>
          </div>

          <div className="flex items-center gap-3 shrink-0">
            {/* Language Segmented Selector */}
            <div className="flex items-center rounded-lg bg-slate-100 p-1" role="group" aria-label={translate(language, 'languageLabel')}>
              {([
                { code: 'en', label: 'EN' },
                { code: 'kn', label: 'ಕನ್ನಡ' },
                { code: 'hi', label: 'हिन्दी' },
              ] as Array<{ code: LanguageCode; label: string }>).map((opt) => (
                <button
                  key={opt.code}
                  type="button"
                  onClick={() => setLanguage(opt.code)}
                  className={`rounded-md px-2.5 py-1 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    language === opt.code ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>

            <button
              type="button"
              onClick={() => onNavigate('inventory')}
              title={translate(language, 'lowStockAlerts')}
              className="relative inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Bell className={`h-4 w-4 ${unreadAlertsCount > 0 ? 'text-amber-600' : 'text-slate-500'}`} />
              <span className="hidden sm:inline">{translate(language, 'lowStockAlerts')}</span>
              {unreadAlertsCount > 0 && (
                <span className="font-mono font-bold text-red-600 tabular-nums">({unreadAlertsCount})</span>
              )}
            </button>
          </div>
        </header>

        {hasDemoData && (
          <div className="no-print border-b border-amber-200 bg-amber-50 px-4 py-2.5 sm:px-6">
            <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-3 text-xs text-amber-950">
              <span>{translate(language, 'demoBannerText')}</span>
              <button
                type="button"
                onClick={handleClearDemo}
                disabled={clearingDemo}
                className="inline-flex items-center gap-1.5 rounded-md border border-amber-300 bg-white px-3 py-1 font-semibold text-amber-900 hover:bg-amber-100 whitespace-nowrap shrink-0 cursor-pointer"
              >
                <Trash2 className="h-3.5 w-3.5" />
                <span>{clearingDemo ? 'Removing...' : translate(language, 'removeDemoData')}</span>
              </button>
            </div>
          </div>
        )}

        <main className="mx-auto w-full max-w-7xl flex-1 p-4 sm:p-6">{children}</main>
      </div>
    </div>
  );
}
