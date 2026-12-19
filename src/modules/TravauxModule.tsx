import { useMemo, useState } from 'react';
import {
  Plus,
  RefreshCw,
  Download,
  CheckCircle2,
  Send,
  RotateCcw,
  Trash2,
  Lock,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import {
  PageHeader,
  FilterTabs,
  StatusText,
  Modal,
  Field,
  EmptyState,
  ConfirmDialog,
  inputCls,
  btnPrimaryCls,
  btnSecondaryCls,
  btnDangerCls,
} from '../components/ui/Primitives';
import {
  createTache,
  updateTacheManager,
  updateTacheProgress,
  removeTache,
  generateRecurringTasks,
} from '../lib/dataService';
import {
  exportToCSV,
  formatDate,
  formatDZD,
  daysUntil,
  currentMonthKey,
  todayISO,
} from '../lib/formatters';
import type {
  Tache,
  TacheStatut,
  CategorieTravail,
  TypeTravail,
  Priorite,
} from '../types';

const TYPES_TRAVAIL: TypeTravail[] = [
  'G50', 'TVA', 'IBS', 'IRG', 'IFU', 'CNAS', 'CASNOS', 'DAS', 'BILAN', 'PAIE', 'COMPTA', 'JURIDIQUE', 'RELANCE', 'DOCUMENTS', 'AUTRE',
];

export function TravauxModule() {
  const {
    t,
    lang,
    actor,
    isManager,
    notify,
    globalSearch,
    taches,
    entreprises,
    dossiers,
    users,
    modelesTaches,
  } = useApp();

  const [statutFilter, setStatutFilter] = useState<'all' | 'active' | TacheStatut>('all');
  const [catFilter, setCatFilter] = useState<'all' | CategorieTravail>('all');
  const [createOpen, setCreateOpen] = useState(false);
  const [genOpen, setGenOpen] = useState(false);
  const [genPeriode, setGenPeriode] = useState(currentMonthKey());
  const [generating, setGenerating] = useState(false);
  const [detailTask, setDetailTask] = useState<Tache | null>(null);
  const [valComment, setValComment] = useState('');
  const [declAmount, setDeclAmount] = useState('');
  const [obsDraft, setObsDraft] = useState('');
  const [deleteTarget, setDeleteTarget] = useState<Tache | null>(null);
  const [saving, setSaving] = useState(false);

  const [form, setForm] = useState({
    reference: '',
    entrepriseId: '',
    dossierId: '',
    titre: '',
    typeTravail: 'COMPTA' as TypeTravail,
    categorie: 'comptable' as CategorieTravail,
    periode: currentMonthKey(),
    dateLimite: todayISO(),
    assigneeId: '',
    priorite: 'normale' as Priorite,
    observations: '',
    montantDeclaration: '',
  });

  const entMap = useMemo(() => {
    const m = new Map<string, string>();
    entreprises.forEach((e) => m.set(e.id, lang === 'ar' && e.raisonSocialeAr ? e.raisonSocialeAr : e.raisonSociale));
    return m;
  }, [entreprises, lang]);

  const filtered = useMemo(() => {
    const q = globalSearch.trim().toLowerCase();
    return taches
      .filter((tk) => {
        if (statutFilter === 'all') return true;
        if (statutFilter === 'active') return tk.statut !== 'validee' && tk.statut !== 'annulee';
        return tk.statut === statutFilter;
      })
      .filter((tk) => catFilter === 'all' || tk.categorie === catFilter)
      .filter(
        (tk) =>
          !q ||
          tk.titre.toLowerCase().includes(q) ||
          tk.reference.toLowerCase().includes(q) ||
          (entMap.get(tk.entrepriseId) || '').toLowerCase().includes(q) ||
          (tk.assigneeNom || '').toLowerCase().includes(q)
      )
      .sort((a, b) => a.dateLimite.localeCompare(b.dateLimite));
  }, [taches, statutFilter, catFilter, globalSearch, entMap]);

  const openCreate = () => {
    setForm({
      reference: `TCH-${String(taches.length + 1).padStart(3, '0')}`,
      entrepriseId: entreprises[0]?.id || '',
      dossierId: '',
      titre: '',
      typeTravail: 'G50',
      categorie: 'fiscal',
      periode: currentMonthKey(),
      dateLimite: `${currentMonthKey()}-20`,
      assigneeId: actor?.uid || '',
      priorite: 'normale',
      observations: '',
      montantDeclaration: '',
    });
    setCreateOpen(true);
  };

  const handleCreate = async () => {
    if (!actor || !form.entrepriseId || !form.titre.trim()) return;
    setSaving(true);
    try {
      const usr = users.find((u) => u.uid === form.assigneeId);
      await createTache(actor, {
        reference: form.reference || `TCH-${Date.now().toString().slice(-4)}`,
        entrepriseId: form.entrepriseId,
        dossierId: form.dossierId || undefined,
        titre: form.titre.trim(),
        typeTravail: form.typeTravail,
        categorie: form.categorie,
        periode: form.periode,
        dateLimite: form.dateLimite,
        assigneeId: form.assigneeId || actor.uid,
        assigneeNom: usr?.displayName || actor.name,
        priorite: form.priorite,
        statut: 'a_faire',
        origine: 'manuelle',
        observations: form.observations.trim() || undefined,
        montantDeclaration: form.montantDeclaration ? Number(form.montantDeclaration) : undefined,
      });
      notify(t.savedSuccess);
      setCreateOpen(false);
    } catch {
      notify(t.errorGeneric, 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleGenerate = async () => {
    if (!actor) return;
    setGenerating(true);
    try {
      const count = await generateRecurringTasks(actor, genPeriode, lang, modelesTaches, entreprises, taches);
      notify(`${count} ${t.travaux.generatedMsg}`);
      setGenOpen(false);
    } catch {
      notify(t.errorGeneric, 'error');
    } finally {
      setGenerating(false);
    }
  };

  const openDetail = (tk: Tache) => {
    setDetailTask(tk);
    setObsDraft(tk.observations || '');
    setValComment(tk.commentaireValidation || '');
    setDeclAmount(tk.montantDeclaration !== undefined ? String(tk.montantDeclaration) : '');
  };

  const handleTransition = async (tk: Tache, nextStatut: TacheStatut, auditAction?: string) => {
    if (!actor) return;
    setSaving(true);
    try {
      const amt = declAmount !== '' ? Number(declAmount) : undefined;
      if (isManager && (nextStatut === 'validee' || nextStatut === 'a_corriger' || tk.statut === 'validee' || nextStatut === 'annulee')) {
        await updateTacheManager(
          actor,
          tk.id,
          {
            statut: nextStatut,
            observations: obsDraft,
            commentaireValidation: valComment,
            montantDeclaration: amt,
            ...(nextStatut === 'validee'
              ? {
                  validatedBy: actor.uid,
                  validatedByNom: actor.name,
                  validatedAt: new Date().toISOString(),
                }
              : {}),
          },
          auditAction || `transition_${nextStatut}`
        );
      } else {
        await updateTacheProgress(tk.id, {
          statut: nextStatut,
          observations: obsDraft,
          montantDeclaration: amt,
          ...(nextStatut === 'a_valider' ? { submittedAt: new Date().toISOString() } : {}),
        });
      }
      notify(t.savedSuccess);
      setDetailTask(null);
    } catch {
      notify(t.errorGeneric, 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async () => {
    if (!actor || !deleteTarget) return;
    try {
      await removeTache(actor, deleteTarget.id, deleteTarget.reference);
      notify(t.deletedSuccess);
      setDetailTask(null);
    } catch {
      notify(t.errorGeneric, 'error');
    } finally {
      setDeleteTarget(null);
    }
  };

  const handleExport = () => {
    exportToCSV(
      'travaux_cabinet.csv',
      [t.reference, t.travaux.titre, t.dossiers.entreprise, t.travaux.typeTravail, t.period, t.travaux.dateLimite, t.travaux.assignee, t.travaux.priorite, t.status, t.travaux.montantDecl],
      filtered.map((tk) => [tk.reference, tk.titre, entMap.get(tk.entrepriseId) || '', tk.typeTravail, tk.periode, tk.dateLimite, tk.assigneeNom || '', t.priorite[tk.priorite], t.tacheStatut[tk.statut], tk.montantDeclaration ?? ''])
    );
  };

  const statusTone = (s: TacheStatut) =>
    s === 'validee'
      ? 'success'
      : s === 'a_valider'
        ? 'warning'
        : s === 'a_corriger'
          ? 'danger'
          : s === 'en_cours'
            ? 'info'
            : 'neutral';

  return (
    <div>
      <PageHeader
        title={t.travaux.title}
        subtitle={t.travaux.subtitle}
        actions={
          <>
            <button type="button" onClick={handleExport} className={btnSecondaryCls}>
              <Download className="w-4 h-4" />
              {t.exportCsv}
            </button>
            <button type="button" onClick={() => setGenOpen(true)} disabled={entreprises.length === 0} className={btnSecondaryCls}>
              <RefreshCw className="w-4 h-4" />
              {t.travaux.generateBtn}
            </button>
            <button type="button" onClick={openCreate} disabled={entreprises.length === 0} className={btnPrimaryCls}>
              <Plus className="w-4 h-4" />
              {t.travaux.newBtn}
            </button>
          </>
        }
      />

      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <FilterTabs
          value={statutFilter}
          onChange={setStatutFilter}
          options={[
            { value: 'all', label: t.filterAll, count: taches.length },
            { value: 'active', label: t.tacheStatut.en_cours, count: taches.filter((tk) => tk.statut !== 'validee' && tk.statut !== 'annulee').length },
            { value: 'a_valider', label: t.tacheStatut.a_valider, count: taches.filter((tk) => tk.statut === 'a_valider').length },
            { value: 'a_corriger', label: t.tacheStatut.a_corriger, count: taches.filter((tk) => tk.statut === 'a_corriger').length },
            { value: 'validee', label: t.tacheStatut.validee, count: taches.filter((tk) => tk.statut === 'validee').length },
          ]}
        />
        <select
          value={catFilter}
          onChange={(e) => setCatFilter(e.target.value as 'all' | CategorieTravail)}
          className={`${inputCls} w-auto py-1.5 text-xs`}
        >
          <option value="all">{t.travaux.categorie}: {t.filterAll}</option>
          {(Object.keys(t.categorieTravail) as CategorieTravail[]).map((k) => (
            <option key={k} value={k}>{t.categorieTravail[k]}</option>
          ))}
        </select>
      </div>

      {filtered.length === 0 ? (
        <EmptyState title={t.noData} description={t.travaux.emptyDesc} />
      ) : (
        <div className="bg-white border border-slate-200 rounded-lg overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="bg-slate-50 border-b border-slate-200 text-xs text-slate-600">
                <tr>
                  <th className="px-4 py-3 text-start font-semibold whitespace-nowrap">{t.reference}</th>
                  <th className="px-4 py-3 text-start font-semibold whitespace-nowrap">{t.travaux.titre}</th>
                  <th className="px-4 py-3 text-start font-semibold whitespace-nowrap">{t.travaux.typeTravail}</th>
                  <th className="px-4 py-3 text-start font-semibold whitespace-nowrap">{t.period}</th>
                  <th className="px-4 py-3 text-start font-semibold whitespace-nowrap">{t.travaux.dateLimite}</th>
                  <th className="px-4 py-3 text-start font-semibold whitespace-nowrap">{t.travaux.assignee}</th>
                  <th className="px-4 py-3 text-start font-semibold whitespace-nowrap">{t.status}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filtered.map((tk) => {
                  const overdue = tk.statut !== 'validee' && tk.statut !== 'annulee' && daysUntil(tk.dateLimite) < 0;
                  return (
                    <tr
                      key={tk.id}
                      onClick={() => openDetail(tk)}
                      className="hover:bg-slate-50 cursor-pointer transition-colors"
                    >
                      <td className="px-4 py-3 font-mono tabular-nums text-xs text-slate-500 whitespace-nowrap">
                        {tk.reference}
                      </td>
                      <td className="px-4 py-3">
                        <div className="font-semibold text-slate-900 flex items-center gap-1.5">
                          {tk.statut === 'validee' && <Lock className="w-3.5 h-3.5 text-emerald-700 shrink-0" />}
                          <span>{tk.titre}</span>
                        </div>
                        <div className="text-xs text-slate-500 mt-0.5">
                          {entMap.get(tk.entrepriseId) || '—'} · {t.origine[tk.origine]}
                        </div>
                      </td>
                      <td className="px-4 py-3 text-xs font-mono text-slate-700 whitespace-nowrap">
                        {tk.typeTravail}
                      </td>
                      <td className="px-4 py-3 font-mono tabular-nums text-xs text-slate-600 whitespace-nowrap">{tk.periode}</td>
                      <td className={`px-4 py-3 font-mono tabular-nums text-xs whitespace-nowrap ${overdue ? 'text-red-700 font-semibold' : 'text-slate-600'}`}>
                        {formatDate(tk.dateLimite, lang)}
                      </td>
                      <td className="px-4 py-3 text-xs text-slate-600 whitespace-nowrap">{tk.assigneeNom || '—'}</td>
                      <td className="px-4 py-3">
                        <StatusText label={t.tacheStatut[tk.statut]} tone={statusTone(tk.statut)} />
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Create Manual Task */}
      <Modal
        open={createOpen}
        title={t.travaux.newBtn}
        onClose={() => setCreateOpen(false)}
        footer={
          <>
            <button type="button" onClick={() => setCreateOpen(false)} className={btnSecondaryCls}>{t.cancel}</button>
            <button type="button" onClick={handleCreate} disabled={saving || !form.titre.trim()} className={btnPrimaryCls}>
              {saving ? t.loading : t.create}
            </button>
          </>
        }
      >
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <Field label={t.reference} required>
            <input className={`${inputCls} font-mono`} value={form.reference} onChange={(e) => setForm({ ...form, reference: e.target.value })} />
          </Field>
          <Field label={t.dossiers.entreprise} required>
            <select className={inputCls} value={form.entrepriseId} onChange={(e) => setForm({ ...form, entrepriseId: e.target.value })}>
              {entreprises.map((e) => (
                <option key={e.id} value={e.id}>{lang === 'ar' && e.raisonSocialeAr ? e.raisonSocialeAr : e.raisonSociale}</option>
              ))}
            </select>
          </Field>
          <div className="sm:col-span-2">
            <Field label={t.travaux.titre} required>
              <input className={inputCls} value={form.titre} onChange={(e) => setForm({ ...form, titre: e.target.value })} />
            </Field>
          </div>
          <Field label={t.travaux.typeTravail}>
            <select className={inputCls} value={form.typeTravail} onChange={(e) => setForm({ ...form, typeTravail: e.target.value as TypeTravail })}>
              {TYPES_TRAVAIL.map((tp) => <option key={tp} value={tp}>{tp}</option>)}
            </select>
          </Field>
          <Field label={t.travaux.categorie}>
            <select className={inputCls} value={form.categorie} onChange={(e) => setForm({ ...form, categorie: e.target.value as CategorieTravail })}>
              {(Object.keys(t.categorieTravail) as CategorieTravail[]).map((k) => <option key={k} value={k}>{t.categorieTravail[k]}</option>)}
            </select>
          </Field>
          <Field label={t.period}>
            <input className={`${inputCls} font-mono`} placeholder="2026-12" value={form.periode} onChange={(e) => setForm({ ...form, periode: e.target.value })} />
          </Field>
          <Field label={t.travaux.dateLimite} required>
            <input type="date" className={inputCls} value={form.dateLimite} onChange={(e) => setForm({ ...form, dateLimite: e.target.value })} />
          </Field>
          <Field label={t.travaux.assignee}>
            <select className={inputCls} value={form.assigneeId} onChange={(e) => setForm({ ...form, assigneeId: e.target.value })}>
              {users.map((u) => <option key={u.uid} value={u.uid}>{u.displayName}</option>)}
            </select>
          </Field>
          <Field label={t.travaux.priorite}>
            <select className={inputCls} value={form.priorite} onChange={(e) => setForm({ ...form, priorite: e.target.value as Priorite })}>
              {(Object.keys(t.priorite) as Priorite[]).map((k) => <option key={k} value={k}>{t.priorite[k]}</option>)}
            </select>
          </Field>
          <Field label={t.nav.dossiers}>
            <select className={inputCls} value={form.dossierId} onChange={(e) => setForm({ ...form, dossierId: e.target.value })}>
              <option value="">—</option>
              {dossiers.filter((d) => d.entrepriseId === form.entrepriseId).map((d) => (
                <option key={d.id} value={d.id}>{d.reference} ({d.exercice})</option>
              ))}
            </select>
          </Field>
          <Field label={t.travaux.montantDecl}>
            <input type="number" className={`${inputCls} font-mono`} value={form.montantDeclaration} onChange={(e) => setForm({ ...form, montantDeclaration: e.target.value })} />
          </Field>
          <div className="sm:col-span-2">
            <Field label={t.notes}>
              <textarea rows={2} className={inputCls} value={form.observations} onChange={(e) => setForm({ ...form, observations: e.target.value })} />
            </Field>
          </div>
        </div>
      </Modal>

      {/* Auto-Generate Modal */}
      <Modal
        open={genOpen}
        title={t.travaux.generateTitle}
        onClose={() => setGenOpen(false)}
        size="md"
        footer={
          <>
            <button type="button" onClick={() => setGenOpen(false)} className={btnSecondaryCls}>{t.cancel}</button>
            <button type="button" onClick={handleGenerate} disabled={generating} className={btnPrimaryCls}>
              <RefreshCw className="w-4 h-4" />
              {generating ? t.loading : t.travaux.generateConfirm}
            </button>
          </>
        }
      >
        <p className="text-xs text-slate-600 leading-relaxed mb-4">{t.travaux.generateDesc}</p>
        <Field label={t.period} required>
          <input type="month" className={`${inputCls} font-mono`} value={genPeriode} onChange={(e) => setGenPeriode(e.target.value)} />
        </Field>
        <div className="mt-3 text-xs text-slate-500">
          {modelesTaches.filter((m) => m.actif).length} {lang === 'ar' ? 'نماذج نشطة' : 'modèles actifs'} · {entreprises.filter((e) => e.statut === 'active').length} {lang === 'ar' ? 'مؤسسات نشطة' : 'entreprises actives'}
        </div>
      </Modal>

      {/* Task Workflow Detail Modal */}
      <Modal
        open={!!detailTask}
        title={detailTask ? `${detailTask.reference} — ${detailTask.titre}` : ''}
        onClose={() => setDetailTask(null)}
        size="lg"
        footer={
          detailTask && (
            <div className="flex flex-wrap items-center justify-between gap-2 w-full">
              <div>
                {isManager && detailTask.statut !== 'validee' && (
                  <button type="button" onClick={() => setDeleteTarget(detailTask)} className={btnDangerCls}>
                    <Trash2 className="w-4 h-4" />
                    {t.delete}
                  </button>
                )}
              </div>
              <div className="flex flex-wrap items-center gap-2">
                {detailTask.statut !== 'validee' && detailTask.statut !== 'annulee' && (
                  <>
                    {detailTask.statut === 'a_faire' && (
                      <button type="button" disabled={saving} onClick={() => handleTransition(detailTask, 'en_cours')} className={btnSecondaryCls}>
                        {t.travaux.start}
                      </button>
                    )}
                    {detailTask.statut !== 'a_valider' && (
                      <button type="button" disabled={saving} onClick={() => handleTransition(detailTask, 'a_valider')} className={btnPrimaryCls}>
                        <Send className="w-4 h-4" />
                        {t.travaux.submitVal}
                      </button>
                    )}
                    {isManager && (
                      <>
                        <button type="button" disabled={saving} onClick={() => handleTransition(detailTask, 'a_corriger', 'return_for_fix')} className={btnSecondaryCls}>
                          {t.travaux.returnFix}
                        </button>
                        <button type="button" disabled={saving} onClick={() => handleTransition(detailTask, 'validee', 'validate_task')} className={btnPrimaryCls}>
                          <CheckCircle2 className="w-4 h-4" />
                          {t.travaux.validate}
                        </button>
                      </>
                    )}
                  </>
                )}
                {detailTask.statut === 'validee' && isManager && (
                  <button type="button" disabled={saving} onClick={() => handleTransition(detailTask, 'en_cours', 'reopen_validated_task')} className={btnSecondaryCls}>
                    <RotateCcw className="w-4 h-4" />
                    {t.travaux.reopen}
                  </button>
                )}
                <button type="button" onClick={() => setDetailTask(null)} className={btnSecondaryCls}>{t.close}</button>
              </div>
            </div>
          )
        }
      >
        {detailTask && (
          <div className="space-y-4">
            {detailTask.statut === 'validee' && (
              <div className="bg-emerald-50 border border-emerald-200 rounded-lg px-3.5 py-2.5 text-xs text-emerald-800 flex items-center gap-2">
                <Lock className="w-4 h-4 shrink-0" />
                <span>{t.travaux.lockedHint}</span>
              </div>
            )}

            <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 text-xs border-b border-slate-100 pb-4">
              <div><div className="text-slate-400">{t.dossiers.entreprise}</div><div className="font-semibold text-slate-900 mt-0.5">{entMap.get(detailTask.entrepriseId) || '—'}</div></div>
              <div><div className="text-slate-400">{t.period}</div><div className="font-mono font-semibold text-slate-900 mt-0.5">{detailTask.periode}</div></div>
              <div><div className="text-slate-400">{t.travaux.dateLimite}</div><div className="font-mono font-semibold text-slate-900 mt-0.5">{formatDate(detailTask.dateLimite, lang)}</div></div>
              <div><div className="text-slate-400">{t.status}</div><div className="mt-0.5"><StatusText label={t.tacheStatut[detailTask.statut]} tone={statusTone(detailTask.statut)} /></div></div>
              <div><div className="text-slate-400">{t.travaux.assignee}</div><div className="font-semibold text-slate-900 mt-0.5">{detailTask.assigneeNom || '—'}</div></div>
              <div><div className="text-slate-400">{t.travaux.montantDecl}</div><div className="font-mono font-semibold text-slate-900 mt-0.5">{detailTask.montantDeclaration !== undefined ? formatDZD(detailTask.montantDeclaration, lang) : '—'}</div></div>
            </div>

            {detailTask.validatedByNom && (
              <div className="text-xs text-slate-500">
                {t.travaux.validate}: <span className="font-semibold text-slate-700">{detailTask.validatedByNom}</span> ({detailTask.validatedAt?.slice(0, 10)})
              </div>
            )}

            <Field label={t.travaux.montantDecl}>
              <input
                type="number"
                className={`${inputCls} font-mono`}
                disabled={detailTask.statut === 'validee' && !isManager}
                value={declAmount}
                onChange={(e) => setDeclAmount(e.target.value)}
              />
            </Field>
            <Field label={t.notes}>
              <textarea
                rows={3}
                className={inputCls}
                disabled={detailTask.statut === 'validee' && !isManager}
                value={obsDraft}
                onChange={(e) => setObsDraft(e.target.value)}
              />
            </Field>
            {isManager && (
              <Field label={t.travaux.validationComment}>
                <textarea
                  rows={2}
                  className={inputCls}
                  value={valComment}
                  onChange={(e) => setValComment(e.target.value)}
                />
              </Field>
            )}
          </div>
        )}
      </Modal>

      <ConfirmDialog
        open={!!deleteTarget}
        title={t.confirmDelete}
        description={t.confirmDeleteDesc}
        confirmLabel={t.delete}
        cancelLabel={t.cancel}
        onConfirm={handleDelete}
        onCancel={() => setDeleteTarget(null)}
      />
    </div>
  );
}
