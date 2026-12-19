import { useMemo, useState } from 'react';
import { RefreshCw, CheckCircle2 } from 'lucide-react';
import { useApp } from '../context/AppContext';
import { PageHeader, StatTile, StatusText, btnPrimaryCls, inputCls } from '../components/ui/Primitives';
import { generateRecurringTasks, updateTacheManager } from '../lib/dataService';
import { currentMonthKey, formatDate, formatDZD, daysUntil } from '../lib/formatters';
import type { RegimeFiscal } from '../types';

export function FiscaliteModule() {
  const { t, lang, actor, isManager, notify, entreprises, taches, modelesTaches } = useApp();
  const [periode, setPeriode] = useState(currentMonthKey());
  const [regimeFilter, setRegimeFilter] = useState<'all' | RegimeFiscal>('all');
  const [generating, setGenerating] = useState(false);

  const entMap = useMemo(() => {
    const m = new Map<string, (typeof entreprises)[number]>();
    entreprises.forEach((e) => m.set(e.id, e));
    return m;
  }, [entreprises]);

  const fiscalTasks = useMemo(
    () =>
      taches
        .filter((tk) => tk.categorie === 'fiscal' || ['G50', 'TVA', 'IBS', 'IRG', 'IFU', 'BILAN'].includes(tk.typeTravail))
        .filter((tk) => {
          if (regimeFilter === 'all') return true;
          return entMap.get(tk.entrepriseId)?.regimeFiscal === regimeFilter;
        })
        .sort((a, b) => a.dateLimite.localeCompare(b.dateLimite)),
    [taches, regimeFilter, entMap]
  );

  const activeReel = entreprises.filter((e) => e.statut === 'active' && e.regimeFiscal === 'reel').length;
  const activeIfu = entreprises.filter((e) => e.statut === 'active' && e.regimeFiscal === 'ifu').length;
  const validatedCount = fiscalTasks.filter((tk) => tk.statut === 'validee').length;
  const totalDeclared = fiscalTasks.reduce((s, tk) => s + (tk.montantDeclaration || 0), 0);

  const handleGenFiscal = async () => {
    if (!actor) return;
    setGenerating(true);
    try {
      const count = await generateRecurringTasks(actor, periode, lang, modelesTaches, entreprises, taches, 'fiscal');
      notify(`${count} ${t.travaux.generatedMsg}`);
    } catch {
      notify(t.errorGeneric, 'error');
    } finally {
      setGenerating(false);
    }
  };

  const quickValidate = async (id: string) => {
    if (!actor || !isManager) return;
    try {
      await updateTacheManager(
        actor,
        id,
        { statut: 'validee', validatedBy: actor.uid, validatedByNom: actor.name, validatedAt: new Date().toISOString() },
        'validate_fiscal'
      );
      notify(t.savedSuccess);
    } catch {
      notify(t.errorGeneric, 'error');
    }
  };

  return (
    <div>
      <PageHeader
        title={t.fiscalite.title}
        subtitle={t.fiscalite.subtitle}
        actions={
          <div className="flex items-center gap-2">
            <input type="month" className={`${inputCls} w-auto py-1.5 text-xs font-mono`} value={periode} onChange={(e) => setPeriode(e.target.value)} />
            <button type="button" onClick={handleGenFiscal} disabled={generating} className={btnPrimaryCls}>
              <RefreshCw className="w-4 h-4" />
              {t.fiscalite.genG50Btn}
            </button>
          </div>
        }
      />

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 mb-6">
        <StatTile label={t.regimeFiscal.reel} value={activeReel} />
        <StatTile label={t.regimeFiscal.ifu} value={activeIfu} />
        <StatTile label={t.fiscalite.validatedCount} value={validatedCount} tone="success" />
        <StatTile label={t.fiscalite.totalDeclared} value={formatDZD(totalDeclared, lang)} tone="accent" />
      </div>

      <div className="mb-4 flex items-center justify-between gap-3 flex-wrap">
        <select
          value={regimeFilter}
          onChange={(e) => setRegimeFilter(e.target.value as 'all' | RegimeFiscal)}
          className={`${inputCls} w-auto py-1.5 text-xs`}
        >
          <option value="all">{t.entreprises.regime}: {t.filterAll}</option>
          <option value="reel">{t.regimeFiscal.reel}</option>
          <option value="ifu">{t.regimeFiscal.ifu}</option>
          <option value="simplifie">{t.regimeFiscal.simplifie}</option>
        </select>
        <span className="text-xs text-slate-500">{t.fiscalite.disclaimer}</span>
      </div>

      <div className="bg-white border border-slate-200 rounded-lg overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="bg-slate-50 border-b border-slate-200 text-xs text-slate-600">
              <tr>
                <th className="px-4 py-3 text-start font-semibold whitespace-nowrap">{t.dossiers.entreprise}</th>
                <th className="px-4 py-3 text-start font-semibold whitespace-nowrap">{t.entreprises.regime}</th>
                <th className="px-4 py-3 text-start font-semibold whitespace-nowrap">{t.travaux.typeTravail}</th>
                <th className="px-4 py-3 text-start font-semibold whitespace-nowrap">{t.period}</th>
                <th className="px-4 py-3 text-start font-semibold whitespace-nowrap">{t.travaux.dateLimite}</th>
                <th className="px-4 py-3 text-end font-semibold whitespace-nowrap">{t.amount}</th>
                <th className="px-4 py-3 text-start font-semibold whitespace-nowrap">{t.status}</th>
                {isManager && <th className="px-4 py-3 text-end font-semibold whitespace-nowrap">{t.actions}</th>}
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {fiscalTasks.length === 0 ? (
                <tr>
                  <td colSpan={isManager ? 8 : 7} className="px-4 py-10 text-center text-xs text-slate-400">
                    {t.noData}
                  </td>
                </tr>
              ) : (
                fiscalTasks.map((tk) => {
                  const ent = entMap.get(tk.entrepriseId);
                  const overdue = tk.statut !== 'validee' && daysUntil(tk.dateLimite) < 0;
                  return (
                    <tr key={tk.id} className="hover:bg-slate-50/70">
                      <td className="px-4 py-3 font-semibold text-slate-900">
                        {ent ? (lang === 'ar' && ent.raisonSocialeAr ? ent.raisonSocialeAr : ent.raisonSociale) : '—'}
                      </td>
                      <td className="px-4 py-3 text-xs text-slate-600 whitespace-nowrap">
                        {ent ? t.regimeFiscal[ent.regimeFiscal] : '—'}
                      </td>
                      <td className="px-4 py-3 font-mono text-xs font-semibold text-slate-800 whitespace-nowrap">{tk.typeTravail}</td>
                      <td className="px-4 py-3 font-mono tabular-nums text-xs text-slate-600 whitespace-nowrap">{tk.periode}</td>
                      <td className={`px-4 py-3 font-mono tabular-nums text-xs whitespace-nowrap ${overdue ? 'text-red-700 font-semibold' : 'text-slate-600'}`}>
                        {formatDate(tk.dateLimite, lang)}
                      </td>
                      <td className="px-4 py-3 font-mono tabular-nums text-xs text-end text-slate-800 whitespace-nowrap">
                        {tk.montantDeclaration !== undefined ? formatDZD(tk.montantDeclaration, lang) : '—'}
                      </td>
                      <td className="px-4 py-3">
                        <StatusText
                          label={t.tacheStatut[tk.statut]}
                          tone={tk.statut === 'validee' ? 'success' : tk.statut === 'a_valider' ? 'warning' : overdue ? 'danger' : 'neutral'}
                        />
                      </td>
                      {isManager && (
                        <td className="px-4 py-3 text-end whitespace-nowrap">
                          {tk.statut !== 'validee' && (
                            <button
                              type="button"
                              onClick={() => quickValidate(tk.id)}
                              className="inline-flex items-center gap-1 text-xs font-semibold text-[#0e6b5e] hover:underline cursor-pointer"
                            >
                              <CheckCircle2 className="w-3.5 h-3.5" />
                              {t.travaux.validate}
                            </button>
                          )}
                        </td>
                      )}
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
