import { useMemo, useState } from 'react';
import {
  Plus,
  Download,
  Printer,
  CheckCircle2,
  XCircle,
  Send,
  Trash2,
  FileMinus,
  Eye,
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
  saveFactureDraft,
  approveAndIssueFacture,
  rejectFacture,
  removeFactureDraft,
  cancelIssuedFacture,
} from '../lib/dataService';
import {
  formatDZD,
  formatDate,
  todayISO,
  currentMonthKey,
  calcTimbreFiscal,
  exportToCSV,
} from '../lib/formatters';
import type { Facture, FactureStatut, FactureType, LigneFacture } from '../types';

export function FacturationModule() {
  const {
    t,
    lang,
    actor,
    isAdmin,
    isManager,
    notify,
    globalSearch,
    factures,
    clients,
    entreprises,
    settings,
  } = useApp();

  const [typeFilter, setTypeFilter] = useState<'all' | FactureType>('all');
  const [statutFilter, setStatutFilter] = useState<'all' | FactureStatut>('all');
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<Facture | null>(null);
  const [preview, setPreview] = useState<Facture | null>(null);
  const [rejectTarget, setRejectTarget] = useState<Facture | null>(null);
  const [rejectMotif, setRejectMotif] = useState('');
  const [deleteTarget, setDeleteTarget] = useState<Facture | null>(null);
  const [saving, setSaving] = useState(false);

  const [formType, setFormType] = useState<FactureType>('facture');
  const [formClientId, setFormClientId] = useState('');
  const [formEntId, setFormEntId] = useState('');
  const [formDate, setFormDate] = useState(todayISO());
  const [formEcheance, setFormEcheance] = useState(todayISO());
  const [formPeriode, setFormPeriode] = useState(currentMonthKey());
  const [formMode, setFormMode] = useState<Facture['modeFacturation']>('mensuelle');
  const [formTva, setFormTva] = useState<number>(settings.tvaDefaut || 19);
  const [applyTimbre, setApplyTimbre] = useState(false);
  const [formNotes, setFormNotes] = useState('');
  const [lignes, setLignes] = useState<LigneFacture[]>([
    { designation: '', quantite: 1, prixUnitaire: 0, montantHT: 0 },
  ]);

  const entMap = useMemo(() => {
    const m = new Map<string, (typeof entreprises)[number]>();
    entreprises.forEach((e) => m.set(e.id, e));
    return m;
  }, [entreprises]);

  const clientMap = useMemo(() => {
    const m = new Map<string, (typeof clients)[number]>();
    clients.forEach((c) => m.set(c.id, c));
    return m;
  }, [clients]);

  const filtered = useMemo(() => {
    const q = globalSearch.trim().toLowerCase();
    return factures
      .filter((f) => typeFilter === 'all' || f.type === typeFilter)
      .filter((f) => statutFilter === 'all' || f.statut === statutFilter)
      .filter(
        (f) =>
          !q ||
          f.numero.toLowerCase().includes(q) ||
          (entMap.get(f.entrepriseId)?.raisonSociale || '').toLowerCase().includes(q) ||
          (clientMap.get(f.clientId)?.nom || '').toLowerCase().includes(q)
      )
      .sort((a, b) => b.dateEmission.localeCompare(a.dateEmission) || b.numero.localeCompare(a.numero));
  }, [factures, typeFilter, statutFilter, globalSearch, entMap, clientMap]);

  const totals = useMemo(() => {
    const totalHT = Math.round(lignes.reduce((s, l) => s + l.quantite * l.prixUnitaire, 0) * 100) / 100;
    const totalTVA = Math.round(((totalHT * formTva) / 100) * 100) / 100;
    const timbreFiscal = calcTimbreFiscal(totalHT + totalTVA, applyTimbre);
    const totalTTC = Math.round((totalHT + totalTVA + timbreFiscal) * 100) / 100;
    return { totalHT, totalTVA, timbreFiscal, totalTTC };
  }, [lignes, formTva, applyTimbre]);

  const openCreate = (presetType: FactureType = 'facture', refFacture?: Facture) => {
    const firstEnt = refFacture ? entMap.get(refFacture.entrepriseId) : entreprises[0];
    setEditing(null);
    setFormType(presetType);
    setFormClientId(refFacture?.clientId || firstEnt?.clientId || clients[0]?.id || '');
    setFormEntId(refFacture?.entrepriseId || firstEnt?.id || '');
    setFormDate(todayISO());
    setFormEcheance(todayISO());
    setFormPeriode(currentMonthKey());
    setFormMode(refFacture?.modeFacturation || 'mensuelle');
    setFormTva(refFacture?.tvaTaux ?? settings.tvaDefaut ?? 19);
    setApplyTimbre(false);
    setFormNotes(refFacture ? `Avoir relatif à la facture ${refFacture.numero}` : '');
    setLignes(
      refFacture
        ? refFacture.lignes.map((l) => ({ ...l }))
        : [{ designation: '', quantite: 1, prixUnitaire: 0, montantHT: 0 }]
    );
    setModalOpen(true);
  };

  const openEdit = (f: Facture) => {
    setEditing(f);
    setFormType(f.type);
    setFormClientId(f.clientId);
    setFormEntId(f.entrepriseId);
    setFormDate(f.dateEmission);
    setFormEcheance(f.dateEcheance);
    setFormPeriode(f.periode || currentMonthKey());
    setFormMode(f.modeFacturation);
    setFormTva(f.tvaTaux);
    setApplyTimbre(f.timbreFiscal > 0);
    setFormNotes(f.notes || '');
    setLignes(f.lignes.map((l) => ({ ...l })));
    setModalOpen(true);
  };

  const updateLine = (idx: number, patch: Partial<LigneFacture>) => {
    setLignes((prev) =>
      prev.map((l, i) => {
        if (i !== idx) return l;
        const next = { ...l, ...patch };
        next.montantHT = Math.round(next.quantite * next.prixUnitaire * 100) / 100;
        return next;
      })
    );
  };

  const handleSaveDraft = async (submitImmediately: boolean) => {
    if (!actor || !formClientId || !formEntId) return;
    const validLines = lignes.filter((l) => l.designation.trim() && l.prixUnitaire >= 0);
    if (validLines.length === 0) return;
    setSaving(true);
    try {
      const numero =
        editing?.numero ||
        `BR-${todayISO().slice(0, 4)}-${String(factures.length + 1).padStart(3, '0')}`;
      await saveFactureDraft(
        actor,
        {
          type: formType,
          numero,
          clientId: formClientId,
          entrepriseId: formEntId,
          dateEmission: formDate,
          dateEcheance: formEcheance,
          periode: formPeriode,
          lignes: validLines.map((l) => ({
            ...l,
            montantHT: Math.round(l.quantite * l.prixUnitaire * 100) / 100,
          })),
          totalHT: totals.totalHT,
          tvaTaux: formTva,
          totalTVA: totals.totalTVA,
          timbreFiscal: totals.timbreFiscal,
          totalTTC: totals.totalTTC,
          statut: submitImmediately ? 'soumise' : 'brouillon',
          modeFacturation: formMode,
          notes: formNotes,
        },
        editing?.id
      );
      notify(t.savedSuccess);
      setModalOpen(false);
    } catch {
      notify(t.errorGeneric, 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleApproveIssue = async (f: Facture) => {
    if (!actor || !isManager) return;
    try {
      const num = await approveAndIssueFacture(actor, f, settings);
      notify(`${t.factureStatut.emise}: ${num}`);
      setPreview(null);
    } catch {
      notify(t.errorGeneric, 'error');
    }
  };

  const handleReject = async () => {
    if (!actor || !rejectTarget || !isManager) return;
    try {
      await rejectFacture(actor, rejectTarget.id, rejectMotif.trim() || 'Correction requise');
      notify(t.savedSuccess);
      setRejectTarget(null);
      setRejectMotif('');
      setPreview(null);
    } catch {
      notify(t.errorGeneric, 'error');
    }
  };

  const handleDelete = async () => {
    if (!actor || !deleteTarget) return;
    try {
      if (['emise', 'partielle', 'payee'].includes(deleteTarget.statut)) {
        await cancelIssuedFacture(actor, deleteTarget.id, deleteTarget.numero, 'Annulation administrative');
      } else {
        await removeFactureDraft(actor, deleteTarget.id, deleteTarget.numero);
      }
      notify(t.deletedSuccess);
      setPreview(null);
    } catch {
      notify(t.errorGeneric, 'error');
    } finally {
      setDeleteTarget(null);
    }
  };

  const handleExport = () => {
    exportToCSV(
      'factures_cabinet.csv',
      [t.facturation.numero, t.facturation.type, t.facturation.entreprise, t.facturation.dateEmission, t.facturation.totalHT, t.facturation.tva, t.facturation.timbre, t.facturation.totalTTC, t.facturation.paye, t.status],
      filtered.map((f) => [f.numero, t.factureType[f.type], entMap.get(f.entrepriseId)?.raisonSociale || '', f.dateEmission, f.totalHT, f.totalTVA, f.timbreFiscal, f.totalTTC, f.montantPaye, t.factureStatut[f.statut]])
    );
  };

  const statusTone = (s: FactureStatut) =>
    s === 'payee' ? 'success' : s === 'emise' ? 'accent' : s === 'partielle' ? 'info' : s === 'soumise' ? 'warning' : s === 'rejetee' || s === 'annulee' ? 'danger' : 'neutral';

  return (
    <div>
      <PageHeader
        title={t.facturation.title}
        subtitle={t.facturation.subtitle}
        actions={
          <>
            <button type="button" onClick={handleExport} className={btnSecondaryCls}>
              <Download className="w-4 h-4" />
              {t.exportCsv}
            </button>
            <button type="button" onClick={() => openCreate('facture')} disabled={entreprises.length === 0} className={btnPrimaryCls}>
              <Plus className="w-4 h-4" />
              {t.facturation.newBtn}
            </button>
          </>
        }
      />

      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <FilterTabs
          value={typeFilter}
          onChange={setTypeFilter}
          options={[
            { value: 'all', label: t.filterAll, count: factures.length },
            { value: 'facture', label: t.factureType.facture, count: factures.filter((f) => f.type === 'facture').length },
            { value: 'devis', label: t.factureType.devis, count: factures.filter((f) => f.type === 'devis').length },
            { value: 'avoir', label: t.factureType.avoir, count: factures.filter((f) => f.type === 'avoir').length },
          ]}
        />
        <select
          value={statutFilter}
          onChange={(e) => setStatutFilter(e.target.value as 'all' | FactureStatut)}
          className={`${inputCls} w-auto py-1.5 text-xs`}
        >
          <option value="all">{t.status}: {t.filterAll}</option>
          {(Object.keys(t.factureStatut) as FactureStatut[]).map((k) => (
            <option key={k} value={k}>{t.factureStatut[k]}</option>
          ))}
        </select>
      </div>

      {filtered.length === 0 ? (
        <EmptyState title={t.noData} description={t.facturation.emptyDesc} />
      ) : (
        <div className="bg-white border border-slate-200 rounded-lg overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="bg-slate-50 border-b border-slate-200 text-xs text-slate-600">
                <tr>
                  <th className="px-4 py-3 text-start font-semibold whitespace-nowrap">{t.facturation.numero}</th>
                  <th className="px-4 py-3 text-start font-semibold whitespace-nowrap">{t.facturation.entreprise}</th>
                  <th className="px-4 py-3 text-start font-semibold whitespace-nowrap">{t.facturation.dateEmission}</th>
                  <th className="px-4 py-3 text-end font-semibold whitespace-nowrap">{t.facturation.totalHT}</th>
                  <th className="px-4 py-3 text-end font-semibold whitespace-nowrap">{t.facturation.totalTTC}</th>
                  <th className="px-4 py-3 text-end font-semibold whitespace-nowrap">{t.facturation.reste}</th>
                  <th className="px-4 py-3 text-start font-semibold whitespace-nowrap">{t.status}</th>
                  <th className="px-4 py-3 text-end font-semibold whitespace-nowrap">{t.actions}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filtered.map((f) => {
                  const ent = entMap.get(f.entrepriseId);
                  const reste = Math.max(0, f.totalTTC - f.montantPaye);
                  const locked = ['emise', 'partielle', 'payee', 'annulee'].includes(f.statut);
                  return (
                    <tr key={f.id} className="hover:bg-slate-50/70">
                      <td className="px-4 py-3 font-mono tabular-nums text-xs font-semibold text-slate-800 whitespace-nowrap">
                        <span className="inline-flex items-center gap-1.5">
                          {locked && <Lock className="w-3 h-3 text-slate-400" />}
                          {f.numero}
                        </span>
                        <div className="text-[11px] font-sans font-normal text-slate-400">{t.factureType[f.type]}</div>
                      </td>
                      <td className="px-4 py-3 font-semibold text-slate-900">
                        {ent ? (lang === 'ar' && ent.raisonSocialeAr ? ent.raisonSocialeAr : ent.raisonSociale) : '—'}
                      </td>
                      <td className="px-4 py-3 font-mono tabular-nums text-xs text-slate-600 whitespace-nowrap">
                        {formatDate(f.dateEmission, lang)}
                      </td>
                      <td className="px-4 py-3 font-mono tabular-nums text-xs text-end text-slate-700 whitespace-nowrap">
                        {formatDZD(f.totalHT, lang)}
                      </td>
                      <td className="px-4 py-3 font-mono tabular-nums text-xs text-end font-semibold text-slate-900 whitespace-nowrap">
                        {formatDZD(f.totalTTC, lang)}
                      </td>
                      <td className="px-4 py-3 font-mono tabular-nums text-xs text-end text-amber-700 whitespace-nowrap">
                        {f.statut === 'payee' || f.type === 'devis' ? '—' : formatDZD(reste, lang)}
                      </td>
                      <td className="px-4 py-3">
                        <StatusText label={t.factureStatut[f.statut]} tone={statusTone(f.statut)} />
                      </td>
                      <td className="px-4 py-3 text-end whitespace-nowrap">
                        <div className="inline-flex items-center gap-1">
                          <button type="button" onClick={() => setPreview(f)} className="p-1.5 rounded-lg text-slate-500 hover:bg-slate-100 cursor-pointer" title={t.view}>
                            <Eye className="w-4 h-4" />
                          </button>
                          {!locked && (
                            <button type="button" onClick={() => openEdit(f)} className="text-xs font-semibold text-[#0e6b5e] px-2 hover:underline cursor-pointer">
                              {t.edit}
                            </button>
                          )}
                          {isManager && ['brouillon', 'soumise'].includes(f.statut) && (
                            <button type="button" onClick={() => handleApproveIssue(f)} className="p-1.5 rounded-lg text-emerald-700 hover:bg-emerald-50 cursor-pointer" title={t.facturation.approveIssue}>
                              <CheckCircle2 className="w-4 h-4" />
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Draft Create / Edit Modal */}
      <Modal
        open={modalOpen}
        title={editing ? `${t.edit} — ${editing.numero}` : t.facturation.newBtn}
        onClose={() => setModalOpen(false)}
        size="xl"
        footer={
          <>
            <button type="button" onClick={() => setModalOpen(false)} className={btnSecondaryCls}>{t.cancel}</button>
            <button type="button" disabled={saving} onClick={() => handleSaveDraft(false)} className={btnSecondaryCls}>
              {t.save} ({t.factureStatut.brouillon})
            </button>
            <button type="button" disabled={saving} onClick={() => handleSaveDraft(true)} className={btnPrimaryCls}>
              <Send className="w-4 h-4" />
              {t.facturation.submit}
            </button>
          </>
        }
      >
        <div className="space-y-5">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <Field label={t.facturation.type}>
              <select className={inputCls} value={formType} onChange={(e) => setFormType(e.target.value as FactureType)} disabled={!!editing}>
                <option value="facture">{t.factureType.facture}</option>
                <option value="devis">{t.factureType.devis}</option>
                <option value="avoir">{t.factureType.avoir}</option>
              </select>
            </Field>
            <Field label={t.facturation.entreprise} required>
              <select
                className={inputCls}
                value={formEntId}
                onChange={(e) => {
                  const ent = entMap.get(e.target.value);
                  setFormEntId(e.target.value);
                  if (ent) setFormClientId(ent.clientId);
                }}
              >
                {entreprises.map((e) => (
                  <option key={e.id} value={e.id}>{lang === 'ar' && e.raisonSocialeAr ? e.raisonSocialeAr : e.raisonSociale}</option>
                ))}
              </select>
            </Field>
            <Field label={t.facturation.mode}>
              <select className={inputCls} value={formMode} onChange={(e) => setFormMode(e.target.value as Facture['modeFacturation'])}>
                <option value="mensuelle">{t.modeFacturation.mensuelle}</option>
                <option value="annuelle">{t.modeFacturation.annuelle}</option>
                <option value="prestation">{t.modeFacturation.prestation}</option>
                <option value="forfait">{t.modeFacturation.forfait}</option>
              </select>
            </Field>
            <Field label={t.facturation.dateEmission}>
              <input type="date" className={inputCls} value={formDate} onChange={(e) => setFormDate(e.target.value)} />
            </Field>
            <Field label={t.facturation.dateEcheance}>
              <input type="date" className={inputCls} value={formEcheance} onChange={(e) => setFormEcheance(e.target.value)} />
            </Field>
            <Field label={t.period}>
              <input className={`${inputCls} font-mono`} value={formPeriode} onChange={(e) => setFormPeriode(e.target.value)} />
            </Field>
          </div>

          {/* Lines */}
          <div>
            <div className="flex items-center justify-between mb-2">
              <span className="text-xs font-bold text-slate-700">{t.facturation.lignes}</span>
              <button
                type="button"
                onClick={() => setLignes([...lignes, { designation: '', quantite: 1, prixUnitaire: 0, montantHT: 0 }])}
                className="text-xs font-semibold text-[#0e6b5e] hover:underline cursor-pointer"
              >
                + {t.facturation.addLine}
              </button>
            </div>
            <div className="space-y-2">
              {lignes.map((l, idx) => (
                <div key={idx} className="grid grid-cols-12 gap-2 items-center">
                  <input
                    className={`${inputCls} col-span-6 text-xs`}
                    placeholder={t.facturation.designation}
                    value={l.designation}
                    onChange={(e) => updateLine(idx, { designation: e.target.value })}
                  />
                  <input
                    type="number"
                    min={0}
                    className={`${inputCls} col-span-2 text-xs font-mono`}
                    value={l.quantite}
                    onChange={(e) => updateLine(idx, { quantite: Number(e.target.value) || 0 })}
                  />
                  <input
                    type="number"
                    min={0}
                    className={`${inputCls} col-span-3 text-xs font-mono`}
                    placeholder={t.facturation.pu}
                    value={l.prixUnitaire}
                    onChange={(e) => updateLine(idx, { prixUnitaire: Number(e.target.value) || 0 })}
                  />
                  <button
                    type="button"
                    disabled={lignes.length <= 1}
                    onClick={() => setLignes(lignes.filter((_, i) => i !== idx))}
                    className="col-span-1 p-1.5 text-slate-400 hover:text-red-700 disabled:opacity-30 cursor-pointer"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-3 border-t border-slate-100">
            <div className="space-y-3">
              <Field label={`${t.facturation.tva} (%)`}>
                <select className={inputCls} value={formTva} onChange={(e) => setFormTva(Number(e.target.value))}>
                  <option value={19}>19%</option>
                  <option value={9}>9%</option>
                  <option value={0}>0% (Exonéré)</option>
                </select>
              </Field>
              <label className="inline-flex items-center gap-2 text-xs text-slate-700 cursor-pointer">
                <input type="checkbox" checked={applyTimbre} onChange={(e) => setApplyTimbre(e.target.checked)} />
                <span>{t.facturation.timbre}</span>
              </label>
              <Field label={t.notes}>
                <textarea rows={2} className={inputCls} value={formNotes} onChange={(e) => setFormNotes(e.target.value)} />
              </Field>
            </div>
            <div className="bg-slate-50 border border-slate-200 rounded-lg p-4 space-y-2 text-sm">
              <div className="flex justify-between">
                <span className="text-slate-600">{t.facturation.totalHT}</span>
                <span className="font-mono tabular-nums font-semibold">{formatDZD(totals.totalHT, lang)}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-600">{t.facturation.tva} ({formTva}%)</span>
                <span className="font-mono tabular-nums">{formatDZD(totals.totalTVA, lang)}</span>
              </div>
              {totals.timbreFiscal > 0 && (
                <div className="flex justify-between">
                  <span className="text-slate-600">{t.facturation.timbre}</span>
                  <span className="font-mono tabular-nums">{formatDZD(totals.timbreFiscal, lang)}</span>
                </div>
              )}
              <div className="flex justify-between pt-2 border-t border-slate-200 text-base font-bold text-[#0e6b5e]">
                <span>{t.facturation.totalTTC}</span>
                <span className="font-mono tabular-nums">{formatDZD(totals.totalTTC, lang)}</span>
              </div>
            </div>
          </div>
        </div>
      </Modal>

      {/* Printable Invoice Preview */}
      {preview && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 flex items-center justify-center p-4 overflow-y-auto print-invoice">
          <div className="bg-white rounded-xl border border-slate-200 max-w-3xl w-full p-8 space-y-6">
            <div className="flex items-start justify-between gap-4 border-b border-slate-200 pb-5">
              <div>
                <h2 className="text-xl font-bold text-slate-900">
                  {lang === 'ar' ? settings.nomAr : settings.nomFr}
                </h2>
                <p className="text-xs text-slate-500 mt-1">
                  {lang === 'ar' ? settings.adresseAr : settings.adresseFr}
                </p>
                <div className="text-[11px] font-mono text-slate-500 mt-1 space-x-3">
                  {settings.nif && <span>NIF: {settings.nif}</span>}
                  {settings.rc && <span>RC: {settings.rc}</span>}
                  {settings.ai && <span>AI: {settings.ai}</span>}
                </div>
              </div>
              <div className="text-end">
                <div className="text-xs font-semibold text-[#0e6b5e] uppercase">
                  {t.factureType[preview.type]}
                </div>
                <div className="text-lg font-bold font-mono tabular-nums text-slate-900 mt-0.5">
                  {preview.numero}
                </div>
                <div className="text-xs text-slate-500 mt-1 font-mono">
                  {formatDate(preview.dateEmission, lang)}
                </div>
              </div>
            </div>

            {(() => {
              const ent = entMap.get(preview.entrepriseId);
              return (
                <div className="grid grid-cols-2 gap-6 text-xs">
                  <div>
                    <div className="text-slate-400 font-semibold mb-1">{t.facturation.entreprise}</div>
                    <div className="font-bold text-slate-900 text-sm">
                      {ent ? (lang === 'ar' && ent.raisonSocialeAr ? ent.raisonSocialeAr : ent.raisonSociale) : '—'}
                    </div>
                    {ent?.adresseSiege && <div className="text-slate-600 mt-0.5">{ent.adresseSiege}</div>}
                    <div className="font-mono text-slate-500 mt-1">
                      {ent?.nif && <div>NIF: {ent.nif}</div>}
                      {ent?.rc && <div>RC: {ent.rc}</div>}
                      {ent?.ai && <div>AI: {ent.ai}</div>}
                    </div>
                  </div>
                  <div className="text-end space-y-1">
                    <div><span className="text-slate-400">{t.status}:</span> <StatusText label={t.factureStatut[preview.statut]} tone={statusTone(preview.statut)} /></div>
                    <div><span className="text-slate-400">{t.facturation.dateEcheance}:</span> <span className="font-mono">{formatDate(preview.dateEcheance, lang)}</span></div>
                    {preview.periode && <div><span className="text-slate-400">{t.period}:</span> <span className="font-mono">{preview.periode}</span></div>}
                    {preview.validatedByNom && <div><span className="text-slate-400">{t.travaux.validate}:</span> {preview.validatedByNom}</div>}
                  </div>
                </div>
              );
            })()}

            <table className="w-full text-xs border border-slate-200">
              <thead className="bg-slate-50 border-b border-slate-200">
                <tr>
                  <th className="px-3 py-2 text-start font-semibold">{t.facturation.designation}</th>
                  <th className="px-3 py-2 text-end font-semibold">{t.facturation.qty}</th>
                  <th className="px-3 py-2 text-end font-semibold">{t.facturation.pu}</th>
                  <th className="px-3 py-2 text-end font-semibold">{t.facturation.totalHT}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {preview.lignes.map((l, idx) => (
                  <tr key={idx}>
                    <td className="px-3 py-2 text-slate-800">{l.designation}</td>
                    <td className="px-3 py-2 text-end font-mono tabular-nums">{l.quantite}</td>
                    <td className="px-3 py-2 text-end font-mono tabular-nums">{formatDZD(l.prixUnitaire, lang)}</td>
                    <td className="px-3 py-2 text-end font-mono tabular-nums font-semibold">{formatDZD(l.montantHT, lang)}</td>
                  </tr>
                ))}
              </tbody>
            </table>

            <div className="flex justify-end">
              <div className="w-72 space-y-1.5 text-xs">
                <div className="flex justify-between"><span>{t.facturation.totalHT}</span><span className="font-mono tabular-nums">{formatDZD(preview.totalHT, lang)}</span></div>
                <div className="flex justify-between"><span>{t.facturation.tva} ({preview.tvaTaux}%)</span><span className="font-mono tabular-nums">{formatDZD(preview.totalTVA, lang)}</span></div>
                {preview.timbreFiscal > 0 && (
                  <div className="flex justify-between"><span>{t.facturation.timbre}</span><span className="font-mono tabular-nums">{formatDZD(preview.timbreFiscal, lang)}</span></div>
                )}
                <div className="flex justify-between pt-2 border-t border-slate-200 text-sm font-bold text-slate-900">
                  <span>{t.facturation.totalTTC}</span>
                  <span className="font-mono tabular-nums">{formatDZD(preview.totalTTC, lang)}</span>
                </div>
              </div>
            </div>

            {preview.notes && <p className="text-xs text-slate-600 border-t border-slate-100 pt-3">{preview.notes}</p>}
            {preview.motifRejet && (
              <div className="text-xs text-red-700 bg-red-50 border border-red-200 rounded-lg px-3 py-2">
                {t.facturation.rejectReason}: {preview.motifRejet}
              </div>
            )}

            <div className="pt-6 border-t border-slate-200 flex items-end justify-between text-xs text-slate-500">
              <div>{t.facturation.arrêterFacture} <strong className="font-mono text-slate-800">{formatDZD(preview.totalTTC, lang)}</strong></div>
              <div className="text-end font-semibold">{t.facturation.signatureCachet}</div>
            </div>

            {/* Action bar (hidden when printing) */}
            <div className="no-print pt-4 border-t border-slate-100 flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap items-center gap-2">
                {isManager && ['brouillon', 'soumise'].includes(preview.statut) && (
                  <>
                    <button type="button" onClick={() => handleApproveIssue(preview)} className={btnPrimaryCls}>
                      <CheckCircle2 className="w-4 h-4" />
                      {t.facturation.approveIssue}
                    </button>
                    <button type="button" onClick={() => setRejectTarget(preview)} className={btnDangerCls}>
                      <XCircle className="w-4 h-4" />
                      {t.facturation.reject}
                    </button>
                  </>
                )}
                {preview.type === 'facture' && ['emise', 'partielle', 'payee'].includes(preview.statut) && (
                  <button
                    type="button"
                    onClick={() => {
                      const ref = preview;
                      setPreview(null);
                      openCreate('avoir', ref);
                    }}
                    className={btnSecondaryCls}
                  >
                    <FileMinus className="w-4 h-4" />
                    {t.facturation.createAvoir}
                  </button>
                )}
                {((isManager && ['brouillon', 'rejetee'].includes(preview.statut)) || (isAdmin && ['emise'].includes(preview.statut))) && (
                  <button type="button" onClick={() => setDeleteTarget(preview)} className={btnDangerCls}>
                    <Trash2 className="w-4 h-4" />
                    {t.delete}
                  </button>
                )}
              </div>
              <div className="flex items-center gap-2">
                <button type="button" onClick={() => window.print()} className={btnSecondaryCls}>
                  <Printer className="w-4 h-4" />
                  {t.print}
                </button>
                <button type="button" onClick={() => setPreview(null)} className={btnSecondaryCls}>{t.close}</button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Reject Modal */}
      <Modal
        open={!!rejectTarget}
        title={t.facturation.reject}
        onClose={() => setRejectTarget(null)}
        size="md"
        footer={
          <>
            <button type="button" onClick={() => setRejectTarget(null)} className={btnSecondaryCls}>{t.cancel}</button>
            <button type="button" onClick={handleReject} className={btnDangerCls}>{t.confirm}</button>
          </>
        }
      >
        <Field label={t.facturation.rejectReason} required>
          <textarea rows={3} className={inputCls} value={rejectMotif} onChange={(e) => setRejectMotif(e.target.value)} />
        </Field>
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
