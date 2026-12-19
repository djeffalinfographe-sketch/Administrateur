import { useMemo, useState } from 'react';
import { RefreshCw } from 'lucide-react';
import { useApp } from '../context/AppContext';
import { PageHeader, StatTile, StatusText, btnPrimaryCls, inputCls } from '../components/ui/Primitives';
import { generateRecurringTasks } from '../lib/dataService';
import { currentMonthKey, formatDate, daysUntil } from '../lib/formatters';

export function SocialModule() {
  const { t, lang, actor, notify, entreprises, taches, modelesTaches } = useApp();
  const [periode, setPeriode] = useState(currentMonthKey());
  const [generating, setGenerating] = useState(false);

  const entMap = useMemo(() => {
    const m = new Map<string, (typeof entreprises)[number]>();
    entreprises.forEach((e) => m.set(e.id, e));
    return m;
  }, [entreprises]);

  const affiliated = entreprises.filter((e) => Boolean(e.numCnas || e.numCasnos || (e.effectif || 0) > 0));
  const totalHeadcount = affiliated.reduce((s, e) => s + (e.effectif || 0), 0);
  const socialTasks = useMemo(
    () =>
      taches
        .filter((tk) => tk.categorie === 'social' || ['CNAS', 'CASNOS', 'DAS', 'PAIE'].includes(tk.typeTravail))
        .sort((a, b) => a.dateLimite.localeCompare(b.dateLimite)),
    [taches]
  );

  const handleGenSocial = async () => {
    if (!actor) return;
    setGenerating(true);
    try {
      const count = await generateRecurringTasks(actor, periode, lang, modelesTaches, entreprises, taches, 'social');
      notify(`${count} ${t.travaux.generatedMsg}`);
    } catch {
      notify(t.errorGeneric, 'error');
    } finally {
      setGenerating(false);
    }
  };

  return (
    <div>
      <PageHeader
        title={t.social.title}
        subtitle={t.social.subtitle}
        actions={
          <div className="flex items-center gap-2">
            <input type="month" className={`${inputCls} w-auto py-1.5 text-xs font-mono`} value={periode} onChange={(e) => setPeriode(e.target.value)} />
            <button type="button" onClick={handleGenSocial} disabled={generating} className={btnPrimaryCls}>
              <RefreshCw className="w-4 h-4" />
              {t.social.genCnasBtn}
            </button>
          </div>
        }
      />

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 mb-6">
        <StatTile label={t.social.affiliatedCompanies} value={affiliated.length} />
        <StatTile label={t.social.totalHeadcount} value={totalHeadcount} tone="accent" />
        <StatTile label={t.social.pendingSocial} value={socialTasks.filter((tk) => tk.statut !== 'validee').length} tone="warning" />
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        {/* Affiliated companies */}
        <section className="bg-white border border-slate-200 rounded-lg overflow-hidden">
          <div className="px-4 py-3 border-b border-slate-200 text-sm font-bold text-slate-900">
            {t.social.affiliatedCompanies}
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="bg-slate-50 border-b border-slate-200 text-xs text-slate-600">
                <tr>
                  <th className="px-4 py-2.5 text-start font-semibold">{t.dossiers.entreprise}</th>
                  <th className="px-4 py-2.5 text-start font-semibold">CNAS / CASNOS</th>
                  <th className="px-4 py-2.5 text-end font-semibold">{t.entreprises.effectif}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {affiliated.length === 0 ? (
                  <tr><td colSpan={3} className="px-4 py-8 text-center text-xs text-slate-400">{t.noData}</td></tr>
                ) : (
                  affiliated.map((e) => (
                    <tr key={e.id}>
                      <td className="px-4 py-2.5 font-semibold text-slate-900 text-xs">
                        {lang === 'ar' && e.raisonSocialeAr ? e.raisonSocialeAr : e.raisonSociale}
                      </td>
                      <td className="px-4 py-2.5 font-mono text-xs text-slate-600">
                        {e.numCnas || e.numCasnos || '—'}
                      </td>
                      <td className="px-4 py-2.5 font-mono tabular-nums text-xs text-end text-slate-900">
                        {e.effectif || 0}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </section>

        {/* Social tasks */}
        <section className="bg-white border border-slate-200 rounded-lg overflow-hidden">
          <div className="px-4 py-3 border-b border-slate-200 text-sm font-bold text-slate-900">
            {t.nav.travaux} ({t.categorieTravail.social})
          </div>
          <div className="divide-y divide-slate-100">
            {socialTasks.length === 0 ? (
              <div className="px-4 py-8 text-center text-xs text-slate-400">{t.noData}</div>
            ) : (
              socialTasks.map((tk) => {
                const ent = entMap.get(tk.entrepriseId);
                const overdue = tk.statut !== 'validee' && daysUntil(tk.dateLimite) < 0;
                return (
                  <div key={tk.id} className="px-4 py-3 flex items-center justify-between gap-3">
                    <div className="min-w-0">
                      <div className="text-xs font-semibold text-slate-900 truncate">{tk.titre}</div>
                      <div className="text-[11px] text-slate-500 mt-0.5 truncate">
                        {ent?.raisonSociale || '—'} · <span className={overdue ? 'text-red-700 font-semibold' : ''}>{formatDate(tk.dateLimite, lang)}</span>
                      </div>
                    </div>
                    <StatusText
                      label={t.tacheStatut[tk.statut]}
                      tone={tk.statut === 'validee' ? 'success' : overdue ? 'danger' : 'info'}
                    />
                  </div>
                );
              })
            )}
          </div>
        </section>
      </div>
    </div>
  );
}
