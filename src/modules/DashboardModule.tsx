import { useMemo, useState } from 'react';
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
} from 'recharts';
import { ArrowUpRight, Database } from 'lucide-react';
import { useApp } from '../context/AppContext';
import { PageHeader, StatTile, StatusText, btnPrimaryCls, inputCls } from '../components/ui/Primitives';
import { formatDZD, formatDate, daysUntil } from '../lib/formatters';
import { seedDemoData } from '../lib/dataService';

export function DashboardModule() {
  const {
    t,
    lang,
    actor,
    isAdmin,
    notify,
    setActiveModule,
    clients,
    entreprises,
    taches,
    factures,
    reglements,
    piecesAttendues,
    users,
    settings,
    dataLoading,
  } = useApp();

  const [filterEntreprise, setFilterEntreprise] = useState('');
  const [filterUser, setFilterUser] = useState('');
  const [seeding, setSeeding] = useState(false);

  const entMap = useMemo(() => {
    const m = new Map<string, string>();
    entreprises.forEach((e) => m.set(e.id, lang === 'ar' && e.raisonSocialeAr ? e.raisonSocialeAr : e.raisonSociale));
    return m;
  }, [entreprises, lang]);

  const metrics = useMemo(() => {
    const activeClients = clients.filter((c) => c.statut === 'actif').length;
    const activeEnts = entreprises.filter((e) => e.statut === 'active').length;

    const scopedTaches = taches.filter(
      (tk) =>
        (!filterEntreprise || tk.entrepriseId === filterEntreprise) &&
        (!filterUser || tk.assigneeId === filterUser)
    );
    const todo = scopedTaches.filter((tk) => tk.statut === 'a_faire').length;
    const inProgress = scopedTaches.filter((tk) => tk.statut === 'en_cours' || tk.statut === 'en_attente' || tk.statut === 'a_corriger').length;
    const overdue = scopedTaches.filter(
      (tk) => tk.statut !== 'validee' && tk.statut !== 'annulee' && daysUntil(tk.dateLimite) < 0
    ).length;
    const pendingVal = scopedTaches.filter((tk) => tk.statut === 'a_valider').length;

    const scopedFactures = factures.filter(
      (f) => f.type === 'facture' && (!filterEntreprise || f.entrepriseId === filterEntreprise)
    );
    const issued = scopedFactures.filter((f) => ['emise', 'partielle', 'payee'].includes(f.statut));
    const totalInvoiced = issued.reduce((s, f) => s + (f.totalTTC || 0), 0);
    const totalCollectedFromInv = issued.reduce((s, f) => s + (f.montantPaye || 0), 0);
    const totalCollectedReg = reglements
      .filter((r) => !filterEntreprise || r.entrepriseId === filterEntreprise)
      .reduce((s, r) => s + (r.montant || 0), 0);
    const receivables = Math.max(0, totalInvoiced - totalCollectedFromInv);

    const upcoming = scopedTaches
      .filter((tk) => tk.statut !== 'validee' && tk.statut !== 'annulee')
      .sort((a, b) => a.dateLimite.localeCompare(b.dateLimite))
      .slice(0, 6);

    const pendingQueue = scopedTaches.filter((tk) => tk.statut === 'a_valider').slice(0, 5);

    const missingQueue = piecesAttendues
      .filter(
        (p) =>
          (p.statut === 'manquant' || p.statut === 'incomplet') &&
          (!filterEntreprise || p.entrepriseId === filterEntreprise)
      )
      .slice(0, 5);

    // Revenue chart by month
    const monthBuckets = new Map<string, { month: string; invoiced: number; collected: number }>();
    issued.forEach((f) => {
      const m = (f.dateEmission || '').slice(0, 7);
      if (!m) return;
      const cur = monthBuckets.get(m) || { month: m, invoiced: 0, collected: 0 };
      cur.invoiced += f.totalTTC || 0;
      monthBuckets.set(m, cur);
    });
    reglements.forEach((r) => {
      if (filterEntreprise && r.entrepriseId !== filterEntreprise) return;
      const m = (r.date || '').slice(0, 7);
      if (!m) return;
      const cur = monthBuckets.get(m) || { month: m, invoiced: 0, collected: 0 };
      cur.collected += r.montant || 0;
      monthBuckets.set(m, cur);
    });
    const revenueSeries = Array.from(monthBuckets.values()).sort((a, b) => a.month.localeCompare(b.month));

    // Workload chart by collaborator
    const workBuckets = new Map<string, { name: string; count: number }>();
    taches
      .filter((tk) => tk.statut !== 'validee' && tk.statut !== 'annulee')
      .forEach((tk) => {
        const key = tk.assigneeId || 'unassigned';
        const userObj = users.find((u) => u.uid === tk.assigneeId);
        const name = userObj?.displayName || tk.assigneeNom || (lang === 'ar' ? 'غير معين' : 'Non affecté');
        const cur = workBuckets.get(key) || { name, count: 0 };
        cur.count += 1;
        workBuckets.set(key, cur);
      });
    const workloadSeries = Array.from(workBuckets.values()).slice(0, 8);

    return {
      activeClients,
      activeEnts,
      todo,
      inProgress,
      overdue,
      pendingVal,
      issuedCount: issued.length,
      totalInvoiced,
      totalCollected: totalCollectedReg || totalCollectedFromInv,
      receivables,
      upcoming,
      pendingQueue,
      missingQueue,
      revenueSeries,
      workloadSeries,
    };
  }, [clients, entreprises, taches, factures, reglements, piecesAttendues, users, filterEntreprise, filterUser, lang]);

  const handleSeedDemo = async () => {
    if (!actor || !isAdmin) return;
    setSeeding(true);
    try {
      await seedDemoData(actor);
      notify(t.savedSuccess);
    } catch {
      notify(t.errorGeneric, 'error');
    } finally {
      setSeeding(false);
    }
  };

  const isEmpty = !dataLoading && clients.length === 0 && entreprises.length === 0 && taches.length === 0;

  return (
    <div>
      <PageHeader
        title={t.dash.title}
        subtitle={t.dash.subtitle}
        actions={
          <div className="flex items-center gap-2 flex-wrap">
            <select
              value={filterEntreprise}
              onChange={(e) => setFilterEntreprise(e.target.value)}
              className={`${inputCls} w-auto min-w-[170px] py-1.5 text-xs`}
              aria-label={t.dash.filterCompany}
            >
              <option value="">{t.dash.filterCompany}: {t.filterAll}</option>
              {entreprises.map((e) => (
                <option key={e.id} value={e.id}>
                  {lang === 'ar' && e.raisonSocialeAr ? e.raisonSocialeAr : e.raisonSociale}
                </option>
              ))}
            </select>
            <select
              value={filterUser}
              onChange={(e) => setFilterUser(e.target.value)}
              className={`${inputCls} w-auto min-w-[160px] py-1.5 text-xs`}
              aria-label={t.dash.filterCollaborator}
            >
              <option value="">{t.dash.filterCollaborator}: {t.filterAll}</option>
              {users.map((u) => (
                <option key={u.uid} value={u.uid}>
                  {lang === 'ar' && u.displayNameAr ? u.displayNameAr : u.displayName}
                </option>
              ))}
            </select>
          </div>
        }
      />

      {/* Explicit Demo Seeder Callout (only shown when empty & user is admin) */}
      {isEmpty && isAdmin && !settings.demoSeeded && (
        <div className="bg-white border border-slate-200 rounded-xl p-6 mb-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-start gap-3">
            <div className="w-10 h-10 rounded-lg bg-slate-100 text-[#0e6b5e] flex items-center justify-center shrink-0">
              <Database className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-sm font-bold text-slate-900">{t.dash.seedPromptTitle}</h2>
              <p className="text-xs text-slate-500 mt-1 max-w-xl leading-relaxed">
                {t.dash.seedPromptDesc}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={handleSeedDemo}
            disabled={seeding}
            className={btnPrimaryCls}
          >
            {seeding ? t.loading : t.dash.seedBtn}
          </button>
        </div>
      )}

      {/* Primary KPI Grid */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 mb-6">
        <StatTile label={t.dash.kpiClients} value={metrics.activeClients} onClick={() => setActiveModule('clients')} />
        <StatTile label={t.dash.kpiEntreprises} value={metrics.activeEnts} onClick={() => setActiveModule('entreprises')} />
        <StatTile
          label={t.dash.kpiOverdue}
          value={metrics.overdue}
          tone={metrics.overdue > 0 ? 'danger' : 'neutral'}
          sub={`${metrics.todo} ${t.dash.kpiTodo.toLowerCase()} · ${metrics.inProgress} ${t.tacheStatut.en_cours.toLowerCase()}`}
          onClick={() => setActiveModule('travaux')}
        />
        <StatTile
          label={t.dash.kpiPendingVal}
          value={metrics.pendingVal}
          tone={metrics.pendingVal > 0 ? 'warning' : 'neutral'}
          onClick={() => setActiveModule('travaux')}
        />
      </div>

      {/* Financial KPI Row */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 mb-6">
        <StatTile
          label={t.dash.kpiInvoiced}
          value={formatDZD(metrics.totalInvoiced, lang)}
          sub={`${metrics.issuedCount} ${t.nav.facturation.toLowerCase()}`}
          onClick={() => setActiveModule('facturation')}
        />
        <StatTile
          label={t.dash.kpiCollected}
          value={formatDZD(metrics.totalCollected, lang)}
          tone="accent"
          onClick={() => setActiveModule('tresorerie')}
        />
        <StatTile
          label={t.dash.kpiReceivables}
          value={formatDZD(metrics.receivables, lang)}
          tone={metrics.receivables > 0 ? 'warning' : 'success'}
          onClick={() => setActiveModule('tresorerie')}
        />
      </div>

      {/* Charts */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 mb-6">
        <section className="bg-white border border-slate-200 rounded-lg p-5">
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-sm font-bold text-slate-900">{t.dash.chartRevenue}</h2>
            <span className="text-xs text-slate-400 font-mono">DA</span>
          </div>
          {metrics.revenueSeries.length === 0 ? (
            <div className="h-56 flex items-center justify-center text-xs text-slate-400">
              {t.noData}
            </div>
          ) : (
            <div className="h-56" dir="ltr">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={metrics.revenueSeries} margin={{ top: 4, right: 8, left: 0, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" vertical={false} />
                  <XAxis dataKey="month" tick={{ fontSize: 11, fill: '#64748b' }} axisLine={false} tickLine={false} />
                  <YAxis tick={{ fontSize: 11, fill: '#64748b' }} axisLine={false} tickLine={false} width={60} />
                  <Tooltip
                    formatter={(val) => formatDZD(Number(val), lang)}
                    contentStyle={{ fontSize: 12, borderRadius: 8, borderColor: '#e2e8f0' }}
                  />
                  <Bar dataKey="invoiced" name={t.dash.invoicedLabel} fill="#0f2330" radius={[4, 4, 0, 0]} />
                  <Bar dataKey="collected" name={t.dash.collectedLabel} fill="#0e6b5e" radius={[4, 4, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          )}
        </section>

        <section className="bg-white border border-slate-200 rounded-lg p-5">
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-sm font-bold text-slate-900">{t.dash.chartWorkload}</h2>
            <span className="text-xs text-slate-400">{t.dash.tasksCount}</span>
          </div>
          {metrics.workloadSeries.length === 0 ? (
            <div className="h-56 flex items-center justify-center text-xs text-slate-400">
              {t.noData}
            </div>
          ) : (
            <div className="h-56" dir="ltr">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={metrics.workloadSeries} layout="vertical" margin={{ top: 4, right: 16, left: 10, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" horizontal={false} />
                  <XAxis type="number" allowDecimals={false} tick={{ fontSize: 11, fill: '#64748b' }} axisLine={false} tickLine={false} />
                  <YAxis type="category" dataKey="name" tick={{ fontSize: 11, fill: '#334155' }} axisLine={false} tickLine={false} width={110} />
                  <Tooltip contentStyle={{ fontSize: 12, borderRadius: 8, borderColor: '#e2e8f0' }} />
                  <Bar dataKey="count" name={t.dash.tasksCount} fill="#0e6b5e" radius={[0, 4, 4, 0]} barSize={22} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          )}
        </section>
      </div>

      {/* Operational Lists */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        {/* Upcoming Deadlines */}
        <section className="bg-white border border-slate-200 rounded-lg p-5">
          <div className="flex items-center justify-between mb-3">
            <h2 className="text-sm font-bold text-slate-900">{t.dash.upcomingDeadlines}</h2>
            <button
              type="button"
              onClick={() => setActiveModule('travaux')}
              className="text-xs font-semibold text-[#0e6b5e] hover:underline inline-flex items-center gap-0.5 cursor-pointer"
            >
              {t.view}
              <ArrowUpRight className="w-3.5 h-3.5" />
            </button>
          </div>
          {metrics.upcoming.length === 0 ? (
            <p className="text-xs text-slate-400 py-6 text-center">{t.dash.noUpcoming}</p>
          ) : (
            <div className="divide-y divide-slate-100">
              {metrics.upcoming.map((tk) => {
                const days = daysUntil(tk.dateLimite);
                return (
                  <div key={tk.id} className="py-2.5 flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <div className="text-xs font-semibold text-slate-900 truncate">{tk.titre}</div>
                      <div className="text-[11px] text-slate-500 truncate mt-0.5">
                        {entMap.get(tk.entrepriseId) || '—'} · {t.tacheStatut[tk.statut]}
                      </div>
                    </div>
                    <span className={`text-[11px] font-mono tabular-nums whitespace-nowrap shrink-0 ${days < 0 ? 'text-red-700 font-semibold' : days <= 5 ? 'text-amber-700 font-semibold' : 'text-slate-500'}`}>
                      {formatDate(tk.dateLimite, lang)}
                    </span>
                  </div>
                );
              })}
            </div>
          )}
        </section>

        {/* Validation Queue */}
        <section className="bg-white border border-slate-200 rounded-lg p-5">
          <div className="flex items-center justify-between mb-3">
            <h2 className="text-sm font-bold text-slate-900">{t.dash.validationQueue}</h2>
            <button
              type="button"
              onClick={() => setActiveModule('travaux')}
              className="text-xs font-semibold text-[#0e6b5e] hover:underline inline-flex items-center gap-0.5 cursor-pointer"
            >
              {t.view}
              <ArrowUpRight className="w-3.5 h-3.5" />
            </button>
          </div>
          {metrics.pendingQueue.length === 0 ? (
            <p className="text-xs text-slate-400 py-6 text-center">{t.dash.noPendingVal}</p>
          ) : (
            <div className="divide-y divide-slate-100">
              {metrics.pendingQueue.map((tk) => (
                <div key={tk.id} className="py-2.5 flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <div className="text-xs font-semibold text-slate-900 truncate">{tk.titre}</div>
                    <div className="text-[11px] text-slate-500 truncate mt-0.5">
                      {tk.assigneeNom || '—'} · {tk.periode}
                    </div>
                  </div>
                  <StatusText label={t.tacheStatut.a_valider} tone="warning" />
                </div>
              ))}
            </div>
          )}
        </section>

        {/* Missing Docs Queue */}
        <section className="bg-white border border-slate-200 rounded-lg p-5">
          <div className="flex items-center justify-between mb-3">
            <h2 className="text-sm font-bold text-slate-900">{t.dash.missingDocsQueue}</h2>
            <button
              type="button"
              onClick={() => setActiveModule('documents')}
              className="text-xs font-semibold text-[#0e6b5e] hover:underline inline-flex items-center gap-0.5 cursor-pointer"
            >
              {t.view}
              <ArrowUpRight className="w-3.5 h-3.5" />
            </button>
          </div>
          {metrics.missingQueue.length === 0 ? (
            <p className="text-xs text-slate-400 py-6 text-center">{t.dash.noMissingDocs}</p>
          ) : (
            <div className="divide-y divide-slate-100">
              {metrics.missingQueue.map((p) => (
                <div key={p.id} className="py-2.5 flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <div className="text-xs font-semibold text-slate-900 truncate">{p.libelle}</div>
                    <div className="text-[11px] text-slate-500 truncate mt-0.5">
                      {entMap.get(p.entrepriseId) || '—'} · {p.periode}
                    </div>
                  </div>
                  <StatusText
                    label={t.pieceStatut[p.statut]}
                    tone={p.statut === 'manquant' ? 'danger' : 'warning'}
                  />
                </div>
              ))}
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
