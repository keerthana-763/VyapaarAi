import {
  ArrowRight,
  BarChart3,
  Bot,
  CheckCircle2,
  FileSpreadsheet,
  Globe2,
  PackageCheck,
  ReceiptIndianRupee,
  ShieldCheck,
} from 'lucide-react';
import { useState } from 'react';
import { BrandMark } from '../components/BrandMark';

interface LandingPageProps {
  onNavigateAuth: (mode: 'login' | 'register') => void;
}

export function LandingPage({ onNavigateAuth }: LandingPageProps) {
  const [heroImgError, setHeroImgError] = useState(false);
  const [shelfImgError, setShelfImgError] = useState(false);

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900">
      {/* Top Navigation: 3-zone contract */}
      <header className="sticky top-0 z-30 border-b border-slate-200 bg-white/95 backdrop-blur-sm">
        <div className="mx-auto flex max-w-7xl items-center justify-between gap-8 px-4 py-3.5 sm:px-6 lg:px-8">
          <a href="#top" className="shrink-0">
            <BrandMark />
          </a>

          <nav className="hidden items-center gap-7 text-sm font-medium text-slate-600 md:flex">
            <a href="#features" className="whitespace-nowrap shrink-0 transition-colors hover:text-slate-900 hover:underline underline-offset-4">
              Features
            </a>
            <a href="#how-it-works" className="whitespace-nowrap shrink-0 transition-colors hover:text-slate-900 hover:underline underline-offset-4">
              How It Works
            </a>
            <a href="#benefits" className="whitespace-nowrap shrink-0 transition-colors hover:text-slate-900 hover:underline underline-offset-4">
              Benefits
            </a>
            <a href="#languages" className="whitespace-nowrap shrink-0 transition-colors hover:text-slate-900 hover:underline underline-offset-4">
              Languages
            </a>
          </nav>

          <div className="flex items-center gap-4 shrink-0">
            <button
              type="button"
              onClick={() => onNavigateAuth('login')}
              className="whitespace-nowrap shrink-0 text-sm font-semibold text-slate-700 transition-colors hover:text-slate-900 cursor-pointer"
            >
              Log In
            </button>
            <button
              type="button"
              onClick={() => onNavigateAuth('register')}
              className="whitespace-nowrap shrink-0 rounded-lg bg-[#0F2342] px-4 py-2 text-sm font-semibold text-white transition-colors hover:bg-[#17345E] cursor-pointer"
            >
              Sign Up Free
            </button>
          </div>
        </div>
      </header>

      <main id="top">
        {/* Hero Section */}
        <section className="border-b border-slate-200 bg-white">
          <div className="mx-auto grid max-w-7xl grid-cols-1 items-stretch gap-10 px-4 py-12 sm:px-6 lg:grid-cols-12 lg:gap-12 lg:px-8 lg:py-20">
            <div className="flex flex-col justify-center lg:col-span-6">
              <p className="text-xs font-semibold tracking-wider text-teal-700">
                VyapaarAI · Smarter Business, Simpler Growth
              </p>
              <h1 className="mt-3 font-display text-[clamp(2.25rem,4vw,3.5rem)] font-bold leading-[1.1] tracking-tight text-slate-900 [text-wrap:balance]">
                Replace paper notebooks with a smart shop assistant.
              </h1>
              <p className="mt-5 max-w-xl text-base leading-relaxed text-slate-600 sm:text-lg">
                Manage your inventory, record daily bills, track expenses, calculate real net profit, and get clear AI advice in English, Kannada, or Hindi—built for Indian shopkeepers.
              </p>

              <div className="mt-8 flex flex-wrap items-center gap-4">
                <button
                  type="button"
                  onClick={() => onNavigateAuth('register')}
                  className="inline-flex items-center gap-2 rounded-lg bg-[#0F2342] px-6 py-3 text-sm font-semibold text-white transition-colors hover:bg-[#17345E] whitespace-nowrap shrink-0 cursor-pointer"
                >
                  Create Business Account
                  <ArrowRight className="h-4 w-4" />
                </button>
                <button
                  type="button"
                  onClick={() => onNavigateAuth('login')}
                  className="inline-flex items-center gap-2 rounded-lg border border-slate-300 bg-white px-5 py-3 text-sm font-semibold text-slate-800 transition-colors hover:bg-slate-50 whitespace-nowrap shrink-0 cursor-pointer"
                >
                  Sign In to Dashboard
                </button>
              </div>

              <div className="mt-8 flex flex-wrap items-center gap-x-6 gap-y-2 text-xs font-medium text-slate-500">
                <span>Secure Email &amp; Password Login</span>
                <span aria-hidden="true">·</span>
                <span>Automatic Stock Deduction</span>
                <span aria-hidden="true">·</span>
                <span>English, ಕನ್ನಡ &amp; हिन्दी</span>
              </div>
            </div>

            <div className="lg:col-span-6">
              <div className="h-full overflow-hidden rounded-xl border border-slate-200 bg-slate-100">
                {!heroImgError ? (
                  <img
                    src="/src/assets/images/hero_indian_retail_shop_1797150236893.jpg"
                    alt="Indian shopkeeper managing daily retail sales and inventory on a digital tablet"
                    className="h-full min-h-[280px] w-full object-cover"
                    referrerPolicy="no-referrer"
                    onError={() => setHeroImgError(true)}
                  />
                ) : (
                  <div className="flex h-full min-h-[320px] flex-col items-center justify-center bg-gradient-to-br from-[#0F2342] to-[#0D9488] p-8 text-center text-white">
                    <ReceiptIndianRupee className="h-12 w-12 opacity-90" />
                    <p className="mt-3 font-display text-xl font-semibold">VyapaarAI Shop Console</p>
                    <p className="mt-1 text-sm text-slate-200">Daily billing, inventory alerts, and net profit clarity</p>
                  </div>
                )}
              </div>
            </div>
          </div>
        </section>

        {/* Features Section */}
        <section id="features" className="mx-auto max-w-7xl px-4 py-16 sm:px-6 lg:px-8 lg:py-20">
          <div className="max-w-2xl">
            <p className="text-xs font-semibold tracking-wider text-teal-700">Core Capabilities</p>
            <h2 className="mt-2 font-display text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl [text-wrap:balance]">
              Every daily shop workflow connected in one place
            </h2>
            <p className="mt-3 text-base text-slate-600">
              No spreadsheets or double entry. Recording a sale automatically updates your stock, gross profit, and low-stock alerts.
            </p>
          </div>

          <div className="mt-10 grid grid-cols-1 gap-6 lg:grid-cols-12">
            {/* Wide Marquee Feature Card */}
            <div className="grid grid-cols-1 overflow-hidden rounded-xl border border-slate-200 bg-white md:grid-cols-2 lg:col-span-8">
              <div className="flex flex-col justify-between p-6 sm:p-8">
                <div>
                  <div className="inline-flex h-10 w-10 items-center justify-center rounded-lg bg-teal-50 text-teal-700">
                    <PackageCheck className="h-5 w-5" />
                  </div>
                  <h3 className="mt-4 font-display text-xl font-bold text-slate-900">
                    01. Smart Inventory &amp; Instant Low-Stock Alerts
                  </h3>
                  <p className="mt-2 text-sm leading-relaxed text-slate-600">
                    Track purchase price, selling price, suppliers, and minimum thresholds. Whenever stock dips below your limit after a sale, VyapaarAI flags the exact restocking quantity needed.
                  </p>
                </div>
                <div className="mt-6 flex items-center gap-3 text-xs font-medium text-slate-500">
                  <span>Stock valuation</span>
                  <span aria-hidden="true">·</span>
                  <span>Zero negative stock</span>
                  <span aria-hidden="true">·</span>
                  <span>Read/unread alerts</span>
                </div>
              </div>
              <div className="min-h-[220px] border-t border-slate-200 bg-slate-100 md:border-t-0 md:border-l">
                {!shelfImgError ? (
                  <img
                    src="/src/assets/images/feature_inventory_shelves_1797150237045.jpg"
                    alt="Neatly organized Indian retail store grocery shelves"
                    className="h-full w-full object-cover"
                    referrerPolicy="no-referrer"
                    onError={() => setShelfImgError(true)}
                  />
                ) : (
                  <div className="flex h-full items-center justify-center bg-slate-100 p-6 text-slate-500">
                    <PackageCheck className="h-10 w-10" />
                  </div>
                )}
              </div>
            </div>

            {/* AI Business Assistant Card */}
            <div className="flex flex-col justify-between rounded-xl border border-slate-200 bg-[#0F2342] p-6 text-white sm:p-8 lg:col-span-4">
              <div>
                <div className="inline-flex h-10 w-10 items-center justify-center rounded-lg bg-white/10 text-teal-300">
                  <Bot className="h-5 w-5" />
                </div>
                <h3 className="mt-4 font-display text-xl font-bold">
                  02. Gemini AI Business Assistant
                </h3>
                <p className="mt-2 text-sm leading-relaxed text-slate-300">
                  Ask questions in plain language like &ldquo;Which product sells the most?&rdquo; or &ldquo;What was my profit after rent?&rdquo; Answers are grounded strictly in your real database records.
                </p>
              </div>
              <p className="mt-6 text-xs font-medium text-teal-300">
                Zero fabricated numbers · Actionable restock advice
              </p>
            </div>

            {/* Secondary Capability Cards */}
            <div className="rounded-xl border border-slate-200 bg-white p-6 lg:col-span-4">
              <div className="inline-flex h-10 w-10 items-center justify-center rounded-lg bg-slate-100 text-[#0F2342]">
                <ReceiptIndianRupee className="h-5 w-5" />
              </div>
              <h3 className="mt-4 font-display text-lg font-bold text-slate-900">
                03. Billing &amp; Expense Accounting
              </h3>
              <p className="mt-2 text-sm leading-relaxed text-slate-600">
                Record Cash, UPI, or Card sales with discounts and track rent, electricity, transport, and salaries separately from stock purchases so profit is never double-deducted.
              </p>
            </div>

            <div className="rounded-xl border border-slate-200 bg-white p-6 lg:col-span-4">
              <div className="inline-flex h-10 w-10 items-center justify-center rounded-lg bg-slate-100 text-[#0F2342]">
                <BarChart3 className="h-5 w-5" />
              </div>
              <h3 className="mt-4 font-display text-lg font-bold text-slate-900">
                04. Real-Time Sales Trends
              </h3>
              <p className="mt-2 text-sm leading-relaxed text-slate-600">
                Inspect daily, weekly, and monthly revenue curves, category pie charts, best-selling items, and profit trends updated immediately with every transaction.
              </p>
            </div>

            <div className="rounded-xl border border-slate-200 bg-white p-6 lg:col-span-4">
              <div className="inline-flex h-10 w-10 items-center justify-center rounded-lg bg-slate-100 text-[#0F2342]">
                <FileSpreadsheet className="h-5 w-5" />
              </div>
              <h3 className="mt-4 font-display text-lg font-bold text-slate-900">
                05. One-Click CSV &amp; Print Reports
              </h3>
              <p className="mt-2 text-sm leading-relaxed text-slate-600">
                Download daily, weekly, monthly, expense, profit, and inventory reports as CSV files or clean printable summaries for your records or CA.
              </p>
            </div>
          </div>
        </section>

        {/* How It Works */}
        <section id="how-it-works" className="border-y border-slate-200 bg-white">
          <div className="mx-auto max-w-7xl px-4 py-16 sm:px-6 lg:px-8">
            <div className="max-w-2xl">
              <p className="text-xs font-semibold tracking-wider text-teal-700">How It Works</p>
              <h2 className="mt-2 font-display text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl">
                Built for shopkeepers with zero technical training
              </h2>
            </div>

            <div className="mt-10 grid grid-cols-1 gap-8 md:grid-cols-3">
              <div className="border-t border-slate-200 pt-6">
                <p className="font-mono text-sm font-semibold text-teal-700">Step 01</p>
                <h3 className="mt-2 font-display text-lg font-bold text-slate-900">Create Your Shop Account</h3>
                <p className="mt-2 text-sm leading-relaxed text-slate-600">
                  Register with your full name, business name, category, email, and strong password. Optionally load sample grocery items to explore first.
                </p>
              </div>
              <div className="border-t border-slate-200 pt-6">
                <p className="font-mono text-sm font-semibold text-teal-700">Step 02</p>
                <h3 className="mt-2 font-display text-lg font-bold text-slate-900">Log Sales &amp; Daily Expenses</h3>
                <p className="mt-2 text-sm leading-relaxed text-slate-600">
                  Pick items at the counter, apply any discount, and choose UPI or Cash. Stock deducts atomically and gross profit updates right away.
                </p>
              </div>
              <div className="border-t border-slate-200 pt-6">
                <p className="font-mono text-sm font-semibold text-teal-700">Step 03</p>
                <h3 className="mt-2 font-display text-lg font-bold text-slate-900">Get AI Insights &amp; Restock Alerts</h3>
                <p className="mt-2 text-sm leading-relaxed text-slate-600">
                  Review shortage warnings, slow-moving items, and personalized AI suggestions in your preferred language before placing wholesale orders.
                </p>
              </div>
            </div>
          </div>
        </section>

        {/* Benefits + Languages */}
        <section id="benefits" className="mx-auto max-w-7xl px-4 py-16 sm:px-6 lg:px-8">
          <div className="grid grid-cols-1 gap-10 lg:grid-cols-12 lg:items-start">
            <div className="lg:col-span-7">
              <p className="text-xs font-semibold tracking-wider text-teal-700">Benefits for Small Businesses</p>
              <h2 className="mt-2 font-display text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl">
                Clarity on cash, margins, and stock without guesswork
              </h2>
              <div className="mt-8 grid grid-cols-1 gap-4 sm:grid-cols-2">
                {[
                  {
                    title: 'Prevent Stockouts on Fast Movers',
                    desc: 'Automatic alerts trigger the moment an item drops below your minimum level.',
                  },
                  {
                    title: 'Accurate Net Profit Formula',
                    desc: 'Distinguishes cost of goods sold from rent, electricity, and salary expenses.',
                  },
                  {
                    title: 'Private Per-Shop Isolation',
                    desc: 'Every product, sale, and AI chat is strictly isolated to your authenticated account.',
                  },
                  {
                    title: 'Mobile-Friendly Counter Layout',
                    desc: 'Large touch targets and readable rupee figures work cleanly on phones and desktops.',
                  },
                ].map((item) => (
                  <div key={item.title} className="rounded-xl border border-slate-200 bg-white p-5">
                    <div className="flex items-start gap-3">
                      <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-teal-700" />
                      <div>
                        <h3 className="font-display text-sm font-bold text-slate-900">{item.title}</h3>
                        <p className="mt-1 text-sm text-slate-600">{item.desc}</p>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </div>

            <div id="languages" className="rounded-xl border border-slate-200 bg-white p-6 sm:p-8 lg:col-span-5">
              <div className="inline-flex h-10 w-10 items-center justify-center rounded-lg bg-teal-50 text-teal-700">
                <Globe2 className="h-5 w-5" />
              </div>
              <h3 className="mt-4 font-display text-xl font-bold text-slate-900">
                Use VyapaarAI in your language
              </h3>
              <p className="mt-2 text-sm leading-relaxed text-slate-600">
                Switch anytime between English, Kannada, and Hindi. Navigation, forms, dashboard metrics, and AI business assistant replies adapt to your saved preference.
              </p>
              <div className="mt-6 space-y-3 border-t border-slate-200 pt-5 text-sm">
                <div className="flex items-center justify-between">
                  <span className="font-semibold text-slate-900">English</span>
                  <span className="text-slate-500">Full Dashboard &amp; AI</span>
                </div>
                <div className="flex items-center justify-between">
                  <span className="font-semibold text-slate-900">ಕನ್ನಡ (Kannada)</span>
                  <span className="text-slate-500">ಸಂಪೂರ್ಣ ಡ್ಯಾಶ್‌ಬೋರ್ಡ್ ಮತ್ತು AI</span>
                </div>
                <div className="flex items-center justify-between">
                  <span className="font-semibold text-slate-900">हिन्दी (Hindi)</span>
                  <span className="text-slate-500">पूर्ण डैशबोर्ड और AI सहायक</span>
                </div>
              </div>
              <div className="mt-7 flex items-center gap-3 border-t border-slate-200 pt-6">
                <ShieldCheck className="h-5 w-5 shrink-0 text-[#0F2342]" />
                <p className="text-xs text-slate-500">
                  Protected by bcrypt password hashing, signed sessions, and server-side API key security.
                </p>
              </div>
            </div>
          </div>
        </section>

        {/* Bottom CTA */}
        <section className="border-t border-slate-200 bg-[#0F2342] text-white">
          <div className="mx-auto flex max-w-7xl flex-col items-start justify-between gap-6 px-4 py-12 sm:px-6 md:flex-row md:items-center lg:px-8">
            <div>
              <h2 className="font-display text-2xl font-bold tracking-tight">
                Ready to simplify your shop&apos;s daily accounts?
              </h2>
              <p className="mt-1 text-sm text-slate-300">
                VyapaarAI – Smarter Business, Simpler Growth.
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-3">
              <button
                type="button"
                onClick={() => onNavigateAuth('register')}
                className="rounded-lg bg-teal-600 px-5 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-teal-500 whitespace-nowrap shrink-0 cursor-pointer"
              >
                Create Business Account
              </button>
              <button
                type="button"
                onClick={() => onNavigateAuth('login')}
                className="rounded-lg border border-white/25 px-5 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-white/10 whitespace-nowrap shrink-0 cursor-pointer"
              >
                Log In
              </button>
            </div>
          </div>
        </section>
      </main>

      <footer className="border-t border-slate-200 bg-white">
        <div className="mx-auto flex max-w-7xl flex-col items-center justify-between gap-4 px-4 py-6 text-xs text-slate-500 sm:flex-row sm:px-6 lg:px-8">
          <BrandMark />
          <p>VyapaarAI – Smart Business Assistant for Local Businesses</p>
        </div>
      </footer>
    </div>
  );
}
