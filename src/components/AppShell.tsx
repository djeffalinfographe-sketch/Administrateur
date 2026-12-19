import React, { useState, useMemo, useRef, useEffect } from 'react';
import {
  LayoutDashboard,
  Users,
  Building2,
  FolderOpen,
  CheckSquare,
  Receipt,
  ShieldCheck,
  FileSignature,
  FileText,
  Wallet,
  Files,
  Calendar,
  UserCog,
  BarChart3,
  Settings,
  Search,
  Bell,
  LogOut,
  Menu,
  X,
  Landmark,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import { daysUntil } from '../lib/formatters';
import type { ModuleKey } from '../types';

interface NavGroup {
  labelKey: 'navGroupMain' | 'navGroupPortfolio' | 'navGroupOperations' | 'navGroupFinance' | 'navGroupAdmin';
  items: { key: ModuleKey; icon: React.ComponentType<{ className?: string }> }[];
}

const NAV_GROUPS: NavGroup[] = [
  {
    labelKey: 'navGroupMain',
    items: [{ key: 'dashboard', icon: LayoutDashboard }],
  },
  {
    labelKey: 'navGroupPortfolio',
    items: [
      { key: 'clients', icon: Users },
      { key: 'entreprises', icon: Building2 },
      { key: 'dossiers', icon: FolderOpen },
    ],
  },
  {
    labelKey: 'navGroupOperations',
    items: [
      { key: 'travaux', icon: CheckSquare },
      { key: 'fiscalite', icon: Receipt },
      { key: 'social', icon: ShieldCheck },
      { key: 'documents', icon: Files },
      { key: 'agenda', icon: Calendar },
    ],
  },
  {
    labelKey: 'navGroupFinance',
    items: [
      { key: 'contrats', icon: FileSignature },
      { key: 'facturation', icon: FileText },
      { key: 'tresorerie', icon: Wallet },
    ],
  },
  {
    labelKey: 'navGroupAdmin',
    items: [
      { key: 'collaborateurs', icon: UserCog },
      { key: 'rapports', icon: BarChart3 },
      { key: 'administration', icon: Settings },
    ],
  },
];

export function AppShell({ children }: { children: React.ReactNode }) {
  const {
    t,
    lang,
    setLang,
    activeModule,
    setActiveModule,
    globalSearch,
    setGlobalSearch,
    profile,
    settings,
    signOutUser,
    taches,
    piecesAttendues,
    factures,
    toasts,
  } = useApp();

  const [mobileOpen, setMobileOpen] = useState(false);
  const [notifOpen, setNotifOpen] = useState(false);
  const notifRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const handleClick = (e: MouseEvent) => {
      if (notifRef.current && !notifRef.current.contains(e.target as Node)) {
        setNotifOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClick);
    return () => document.removeEventListener('mousedown', handleClick);
  }, []);

  const alerts = useMemo(() => {
    const overdue = taches.filter(
      (tk) => tk.statut !== 'validee' && tk.statut !== 'annulee' && daysUntil(tk.dateLimite) < 0
    ).length;
    const toValidate = taches.filter((tk) => tk.statut === 'a_valider').length;
    const missing = piecesAttendues.filter((p) => p.statut === 'manquant' || p.statut === 'incomplet').length;
    const pendingInv = factures.filter((f) => f.statut === 'soumise').length;
    const items: { label: string; count: number; target: ModuleKey; tone: string }[] = [];
    if (overdue > 0) items.push({ label: t.overdueTasksAlert, count: overdue, target: 'travaux', tone: 'text-red-700' });
    if (toValidate > 0) items.push({ label: t.pendingValidationsAlert, count: toValidate, target: 'travaux', tone: 'text-amber-700' });
    if (pendingInv > 0) items.push({ label: t.pendingInvoicesAlert, count: pendingInv, target: 'facturation', tone: 'text-[#0e6b5e]' });
    if (missing > 0) items.push({ label: t.missingDocsAlert, count: missing, target: 'documents', tone: 'text-slate-700' });
    return { items, total: overdue + toValidate + missing + pendingInv };
  }, [taches, piecesAttendues, factures, t]);

  const selectModule = (key: ModuleKey) => {
    setActiveModule(key);
    setMobileOpen(false);
  };

  const sidebarContent = (
    <div className="flex flex-col h-full bg-[#0f2330] text-slate-100 select-none">
      {/* Brand header */}
      <div className="h-14 px-4 flex items-center justify-between gap-2 border-b border-white/10 shrink-0">
        <button
          type="button"
          onClick={() => selectModule('dashboard')}
          className="flex items-center gap-2.5 min-w-0 text-start cursor-pointer"
        >
          <div className="w-8 h-8 rounded-lg bg-[#0e6b5e] flex items-center justify-center shrink-0">
            <Landmark className="w-4 h-4 text-white" />
          </div>
          <span className="text-sm font-bold tracking-tight truncate">
            {lang === 'ar' ? settings.nomAr || t.appName : settings.nomFr || t.appName}
          </span>
        </button>
        <button
          type="button"
          onClick={() => setMobileOpen(false)}
          className="lg:hidden p-1 text-slate-400 hover:text-white cursor-pointer"
          aria-label={t.close}
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      {/* Navigation groups */}
      <nav className="flex-1 overflow-y-auto py-3 px-2.5 space-y-4">
        {NAV_GROUPS.map((group) => (
          <div key={group.labelKey}>
            <div className="px-2.5 mb-1.5 text-[11px] font-semibold text-slate-400/90">
              {t[group.labelKey]}
            </div>
            <div className="space-y-0.5">
              {group.items.map(({ key, icon: Icon }) => {
                const isActive = activeModule === key;
                const badgeCount =
                  key === 'travaux'
                    ? taches.filter((tk) => tk.statut === 'a_valider').length
                    : key === 'facturation'
                      ? factures.filter((f) => f.statut === 'soumise').length
                      : 0;
                return (
                  <button
                    key={key}
                    type="button"
                    onClick={() => selectModule(key)}
                    className={`w-full flex items-center justify-between gap-2 px-2.5 py-2 text-[13px] font-medium rounded-lg transition-colors cursor-pointer ${
                      isActive
                        ? 'bg-[#0e6b5e] text-white'
                        : 'text-slate-300 hover:bg-[#173244] hover:text-white'
                    }`}
                  >
                    <span className="flex items-center gap-2.5 min-w-0">
                      <Icon className="w-4 h-4 shrink-0" />
                      <span className="truncate">{t.nav[key]}</span>
                    </span>
                    {badgeCount > 0 && (
                      <span className={`font-mono tabular-nums text-[11px] shrink-0 ${isActive ? 'text-white/90' : 'text-emerald-300'}`}>
                        {badgeCount}
                      </span>
                    )}
                  </button>
                );
              })}
            </div>
          </div>
        ))}
      </nav>

      {/* Current user footer */}
      <div className="p-3 border-t border-white/10 shrink-0">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-8 h-8 rounded-full bg-white/10 text-xs font-bold flex items-center justify-center shrink-0">
              {profile?.initials || 'CP'}
            </div>
            <div className="min-w-0">
              <div className="text-xs font-semibold text-white truncate">
                {lang === 'ar' && profile?.displayNameAr ? profile.displayNameAr : profile?.displayName}
              </div>
              <div className="text-[11px] text-slate-400 truncate">
                {profile ? t.roles[profile.role] : ''}
              </div>
            </div>
          </div>
          <button
            type="button"
            onClick={signOutUser}
            title={t.logout}
            aria-label={t.logout}
            className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-white/10 transition-colors shrink-0 cursor-pointer"
          >
            <LogOut className="w-4 h-4" />
          </button>
        </div>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen flex bg-[#f6f7f8]">
      {/* Desktop sidebar */}
      <aside className="hidden lg:block w-60 shrink-0 sticky top-0 h-screen no-print">
        {sidebarContent}
      </aside>

      {/* Mobile drawer */}
      {mobileOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex no-print">
          <div
            className="fixed inset-0 bg-slate-900/50"
            onClick={() => setMobileOpen(false)}
          />
          <aside className="relative w-64 max-w-[82vw] h-full z-10">{sidebarContent}</aside>
        </div>
      )}

      {/* Main content area */}
      <div className="flex-1 flex flex-col min-w-0">
        {/* Clean 1-row Top Bar */}
        <header className="h-14 bg-white border-b border-slate-200 sticky top-0 z-30 px-4 lg:px-6 flex items-center justify-between gap-4 no-print">
          <div className="flex items-center gap-3 min-w-0 shrink-0">
            <button
              type="button"
              onClick={() => setMobileOpen(true)}
              className="lg:hidden p-1.5 rounded-lg text-slate-600 hover:bg-slate-100 cursor-pointer"
              aria-label="Menu"
            >
              <Menu className="w-5 h-5" />
            </button>
            <span className="text-sm font-bold text-slate-900 whitespace-nowrap truncate">
              {t.nav[activeModule]}
            </span>
          </div>

          <div className="hidden md:flex flex-1 max-w-md relative">
            <Search className="w-4 h-4 text-slate-400 absolute start-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="search"
              value={globalSearch}
              onChange={(e) => setGlobalSearch(e.target.value)}
              placeholder={t.searchPlaceholder}
              className="w-full ps-9 pe-3 py-1.5 text-xs bg-slate-50 border border-slate-200 rounded-lg text-slate-900 placeholder:text-slate-400 focus:outline-none focus:bg-white focus:border-[#0e6b5e] transition-colors"
            />
          </div>

          <div className="flex items-center gap-2.5 shrink-0">
            {/* Language toggle */}
            <div className="inline-flex items-center gap-0.5 p-0.5 bg-slate-100 rounded-lg">
              <button
                type="button"
                onClick={() => setLang('fr')}
                className={`px-2 py-1 text-xs font-semibold rounded-md transition-colors whitespace-nowrap cursor-pointer ${
                  lang === 'fr' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-500 hover:text-slate-900'
                }`}
              >
                FR
              </button>
              <button
                type="button"
                onClick={() => setLang('ar')}
                className={`px-2 py-1 text-xs font-semibold rounded-md transition-colors whitespace-nowrap cursor-pointer ${
                  lang === 'ar' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-500 hover:text-slate-900'
                }`}
              >
                العربية
              </button>
            </div>

            {/* Internal notifications popover */}
            <div className="relative" ref={notifRef}>
              <button
                type="button"
                onClick={() => setNotifOpen((o) => !o)}
                className="relative p-2 rounded-lg text-slate-600 hover:bg-slate-100 transition-colors cursor-pointer"
                aria-label={t.notifications}
              >
                <Bell className="w-4 h-4" />
                {alerts.total > 0 && (
                  <span className="absolute top-1 end-1 min-w-[16px] h-4 px-1 rounded-full bg-red-600 text-white text-[10px] font-bold font-mono flex items-center justify-center leading-none">
                    {alerts.total > 99 ? '99+' : alerts.total}
                  </span>
                )}
              </button>

              {notifOpen && (
                <div className="absolute end-0 mt-2 w-72 bg-white border border-slate-200 rounded-xl shadow-lg p-3 z-50">
                  <div className="text-xs font-bold text-slate-900 pb-2 mb-2 border-b border-slate-100">
                    {t.notifications}
                  </div>
                  {alerts.items.length === 0 ? (
                    <div className="text-xs text-slate-500 py-4 text-center">{t.noNotifications}</div>
                  ) : (
                    <div className="space-y-1">
                      {alerts.items.map((item) => (
                        <button
                          key={item.label}
                          type="button"
                          onClick={() => {
                            setActiveModule(item.target);
                            setNotifOpen(false);
                          }}
                          className="w-full flex items-center justify-between gap-2 px-2.5 py-2 rounded-lg hover:bg-slate-50 text-start cursor-pointer"
                        >
                          <span className="text-xs text-slate-700">{item.label}</span>
                          <span className={`text-xs font-bold font-mono tabular-nums ${item.tone}`}>
                            {item.count}
                          </span>
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              )}
            </div>
          </div>
        </header>

        {/* Active module viewport */}
        <main className="flex-1 p-4 sm:p-6 max-w-[1440px] w-full mx-auto">
          {children}
        </main>
      </div>

      {/* Toast notifications */}
      {toasts.length > 0 && (
        <div className="fixed bottom-4 end-4 z-[60] flex flex-col gap-2 no-print max-w-sm">
          {toasts.map((item) => (
            <div
              key={item.id}
              className={`px-4 py-2.5 rounded-lg text-xs font-semibold border shadow-sm ${
                item.tone === 'error'
                  ? 'bg-red-50 text-red-800 border-red-200'
                  : item.tone === 'info'
                    ? 'bg-slate-900 text-white border-slate-800'
                    : 'bg-[#0f2330] text-white border-[#0e6b5e]'
              }`}
            >
              {item.message}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
