import React, { useMemo, useState } from 'react';
import { Plus, Check, BellRing, Download, Trash2, Lock } from 'lucide-react';
import { useApp } from '../context/AppContext';
import {
  PageHeader,
  FilterTabs,
  StatusText,
  Modal,
  Field,
  EmptyState,
  inputCls,
  btnPrimaryCls,
  btnSecondaryCls,
} from '../components/ui/Primitives';
import {
  savePiece,
  removePiece,
  createDocument,
  removeDocument,
  addClientEvent,
} from '../lib/dataService';
import { currentMonthKey, formatDate, formatFileSize, todayISO } from '../lib/formatters';
import type { PieceCategorie, PieceStatut, DocCategorie } from '../types';

export function DocumentsModule() {
  const {
    t,
    lang,
    actor,
    isManager,
    notify,
    globalSearch,
    entreprises,
    dossiers,
    piecesAttendues,
    documents,
    settings,
  } = useApp();

  const [tab, setTab] = useState<'missing' | 'archive'>('missing');
  const [pieceModal, setPieceModal] = useState(false);
  const [docModal, setDocModal] = useState(false);
  const [saving, setSaving] = useState(false);

  const [pieceForm, setPieceForm] = useState({
    entrepriseId: '',
    periode: currentMonthKey(),
    categorie: 'factures_achat' as PieceCategorie,
    libelle: '',
    statut: 'manquant' as PieceStatut,
    notes: '',
  });

  const [docForm, setDocForm] = useState({
    entrepriseId: '',
    dossierId: '',
    exercice: settings.exerciceActif || String(new Date().getFullYear()),
    periode: currentMonthKey(),
    categorie: 'comptable' as DocCategorie,
    nom: '',
    nomFichier: '',
    mimeType: '',
    tailleOctets: 0,
    confidentiel: false,
    description: '',
    referenceArchive: '',
    dataUrl: '',
  });

  const entMap = useMemo(() => {
    const m = new Map<string, (typeof entreprises)[number]>();
    entreprises.forEach((e) => m.set(e.id, e));
    return m;
  }, [entreprises]);

  const filteredPieces = useMemo(() => {
    const q = globalSearch.trim().toLowerCase();
    return piecesAttendues
      .filter(
        (p) =>
          !q ||
          p.libelle.toLowerCase().includes(q) ||
          (entMap.get(p.entrepriseId)?.raisonSociale || '').toLowerCase().includes(q)
      )
      .sort((a, b) => (a.statut === 'recu' ? 1 : 0) - (b.statut === 'recu' ? 1 : 0));
  }, [piecesAttendues, globalSearch, entMap]);

  const filteredDocs = useMemo(() => {
    const q = globalSearch.trim().toLowerCase();
    return documents.filter(
      (d) =>
        !q ||
        d.nom.toLowerCase().includes(q) ||
        d.nomFichier.toLowerCase().includes(q) ||
        (entMap.get(d.entrepriseId)?.raisonSociale || '').toLowerCase().includes(q)
    );
  }, [documents, globalSearch, entMap]);

  const handleSavePiece = async () => {
    if (!actor || !pieceForm.entrepriseId || !pieceForm.libelle.trim()) return;
    setSaving(true);
    try {
      await savePiece(actor, {
        ...pieceForm,
        relancesCount: 0,
      });
      notify(t.savedSuccess);
      setPieceModal(false);
    } catch {
      notify(t.errorGeneric, 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleMarkReceived = async (p: (typeof piecesAttendues)[number]) => {
    if (!actor) return;
    try {
      await savePiece(
        actor,
        {
          entrepriseId: p.entrepriseId,
          dossierId: p.dossierId,
          periode: p.periode,
          categorie: p.categorie,
          libelle: p.libelle,
          statut: 'recu',
          dateReception: todayISO(),
          recuParNom: actor.name,
          relancesCount: p.relancesCount,
          derniereRelance: p.derniereRelance,
          notes: p.notes,
        },
        p.id
      );
      notify(t.savedSuccess);
    } catch {
      notify(t.errorGeneric, 'error');
    }
  };

  const handleRemindPiece = async (p: (typeof piecesAttendues)[number]) => {
    if (!actor) return;
    const ent = entMap.get(p.entrepriseId);
    try {
      await savePiece(
        actor,
        {
          entrepriseId: p.entrepriseId,
          dossierId: p.dossierId,
          periode: p.periode,
          categorie: p.categorie,
          libelle: p.libelle,
          statut: p.statut,
          dateReception: p.dateReception,
          recuParNom: p.recuParNom,
          relancesCount: (p.relancesCount || 0) + 1,
          derniereRelance: todayISO(),
          notes: p.notes,
        },
        p.id
      );
      if (ent?.clientId) {
        await addClientEvent(actor, {
          clientId: ent.clientId,
          type: 'demande_doc',
          titre: `Relance pièce : ${p.libelle}`,
          details: `Période ${p.periode}`,
          date: todayISO(),
        });
      }
      notify(t.tresorerie.reminderLogged);
    } catch {
      notify(t.errorGeneric, 'error');
    }
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setDocForm((prev) => ({
      ...prev,
      nom: prev.nom || file.name.replace(/\.[^/.]+$/, ''),
      nomFichier: file.name,
      mimeType: file.type || 'application/octet-stream',
      tailleOctets: file.size,
      dataUrl: '',
    }));
    if (file.size <= 180 * 1024) {
      const reader = new FileReader();
      reader.onload = () => {
        if (typeof reader.result === 'string' && reader.result.length <= 255000) {
          setDocForm((prev) => ({ ...prev, dataUrl: reader.result as string }));
        }
      };
      reader.readAsDataURL(file);
    }
  };

  const handleSaveDoc = async () => {
    if (!actor || !docForm.entrepriseId || !docForm.nom.trim()) return;
    setSaving(true);
    try {
      const ent = entMap.get(docForm.entrepriseId);
      await createDocument(actor, {
        clientId: ent?.clientId,
        entrepriseId: docForm.entrepriseId,
        dossierId: docForm.dossierId || undefined,
        exercice: docForm.exercice,
        periode: docForm.periode,
        categorie: docForm.categorie,
        nom: docForm.nom.trim(),
        nomFichier: docForm.nomFichier || `${docForm.nom.trim()}.pdf`,
        mimeType: docForm.mimeType || 'application/pdf',
        tailleOctets: docForm.tailleOctets || 0,
        version: 1,
        confidentiel: docForm.confidentiel,
        description: docForm.description,
        referenceArchive: docForm.referenceArchive,
        dataUrl: docForm.dataUrl || undefined,
      });
      notify(t.savedSuccess);
      setDocModal(false);
    } catch {
      notify(t.errorGeneric, 'error');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div>
      <PageHeader
        title={t.documents.title}
        subtitle={t.documents.subtitle}
        actions={
          tab === 'missing' ? (
            <button
              type="button"
              disabled={entreprises.length === 0}
              onClick={() => {
                setPieceForm({
                  entrepriseId: entreprises[0]?.id || '',
                  periode: currentMonthKey(),
                  categorie: 'factures_achat',
                  libelle: '',
                  statut: 'manquant',
                  notes: '',
                });
                setPieceModal(true);
              }}
              className={btnPrimaryCls}
            >
              <Plus className="w-4 h-4" />
              {t.documents.newPieceBtn}
            </button>
          ) : (
            <button
              type="button"
              disabled={entreprises.length === 0}
              onClick={() => {
                setDocForm({
                  entrepriseId: entreprises[0]?.id || '',
                  dossierId: '',
                  exercice: settings.exerciceActif || String(new Date().getFullYear()),
                  periode: currentMonthKey(),
                  categorie: 'comptable',
                  nom: '',
                  nomFichier: '',
                  mimeType: '',
                  tailleOctets: 0,
                  confidentiel: false,
                  description: '',
                  referenceArchive: '',
                  dataUrl: '',
                });
                setDocModal(true);
              }}
              className={btnPrimaryCls}
            >
              <Plus className="w-4 h-4" />
              {t.documents.newDocBtn}
            </button>
          )
        }
      />

      <div className="mb-4">
        <FilterTabs
          value={tab}
          onChange={setTab}
          options={[
            { value: 'missing', label: t.documents.tabMissing, count: piecesAttendues.filter((p) => p.statut !== 'recu').length },
            { value: 'archive', label: t.documents.tabArchive, count: documents.length },
          ]}
        />
      </div>

      {tab === 'missing' ? (
        filteredPieces.length === 0 ? (
          <EmptyState title={t.noData} />
        ) : (
          <div className="bg-white border border-slate-200 rounded-lg overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead className="bg-slate-50 border-b border-slate-200 text-xs text-slate-600">
                  <tr>
                    <th className="px-4 py-3 text-start font-semibold">{t.dossiers.entreprise}</th>
                    <th className="px-4 py-3 text-start font-semibold">{t.dossiers.libelle}</th>
                    <th className="px-4 py-3 text-start font-semibold">{t.period}</th>
                    <th className="px-4 py-3 text-end font-semibold">{t.documents.relances}</th>
                    <th className="px-4 py-3 text-start font-semibold">{t.status}</th>
                    <th className="px-4 py-3 text-end font-semibold">{t.actions}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {filteredPieces.map((p) => {
                    const ent = entMap.get(p.entrepriseId);
                    return (
                      <tr key={p.id} className="hover:bg-slate-50/70">
                        <td className="px-4 py-3 font-semibold text-slate-900 text-xs">
                          {ent ? (lang === 'ar' && ent.raisonSocialeAr ? ent.raisonSocialeAr : ent.raisonSociale) : '—'}
                        </td>
                        <td className="px-4 py-3">
                          <div className="text-xs font-semibold text-slate-900">{p.libelle}</div>
                          <div className="text-[11px] text-slate-500">{t.pieceCategorie[p.categorie]}</div>
                        </td>
                        <td className="px-4 py-3 font-mono tabular-nums text-xs text-slate-600">{p.periode}</td>
                        <td className="px-4 py-3 font-mono tabular-nums text-xs text-end text-slate-700">{p.relancesCount}</td>
                        <td className="px-4 py-3">
                          <StatusText
                            label={t.pieceStatut[p.statut]}
                            tone={p.statut === 'recu' ? 'success' : p.statut === 'manquant' ? 'danger' : 'warning'}
                          />
                          {p.dateReception && (
                            <div className="text-[11px] text-slate-400 font-mono">{formatDate(p.dateReception, lang)}</div>
                          )}
                        </td>
                        <td className="px-4 py-3 text-end whitespace-nowrap">
                          <div className="inline-flex items-center gap-1">
                            {p.statut !== 'recu' && (
                              <>
                                <button type="button" onClick={() => handleMarkReceived(p)} className="p-1.5 rounded-lg text-emerald-700 hover:bg-emerald-50 cursor-pointer" title={t.documents.markReceived}>
                                  <Check className="w-4 h-4" />
                                </button>
                                <button type="button" onClick={() => handleRemindPiece(p)} className="p-1.5 rounded-lg text-amber-700 hover:bg-amber-50 cursor-pointer" title={t.documents.sendReminder}>
                                  <BellRing className="w-4 h-4" />
                                </button>
                              </>
                            )}
                            {isManager && (
                              <button type="button" onClick={() => actor && removePiece(actor, p.id).then(() => notify(t.deletedSuccess))} className="p-1.5 rounded-lg text-slate-400 hover:text-red-700 cursor-pointer" title={t.delete}>
                                <Trash2 className="w-4 h-4" />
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
        )
      ) : filteredDocs.length === 0 ? (
        <EmptyState title={t.noData} />
      ) : (
        <div className="bg-white border border-slate-200 rounded-lg overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="bg-slate-50 border-b border-slate-200 text-xs text-slate-600">
                <tr>
                  <th className="px-4 py-3 text-start font-semibold">{t.dossiers.libelle}</th>
                  <th className="px-4 py-3 text-start font-semibold">{t.dossiers.entreprise}</th>
                  <th className="px-4 py-3 text-start font-semibold">{t.travaux.categorie}</th>
                  <th className="px-4 py-3 text-start font-semibold">{t.dossiers.exercice}</th>
                  <th className="px-4 py-3 text-end font-semibold">{t.amount}</th>
                  <th className="px-4 py-3 text-end font-semibold">{t.actions}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filteredDocs.map((d) => {
                  const ent = entMap.get(d.entrepriseId);
                  return (
                    <tr key={d.id} className="hover:bg-slate-50/70">
                      <td className="px-4 py-3">
                        <div className="text-xs font-semibold text-slate-900 flex items-center gap-1.5">
                          {d.confidentiel && <Lock className="w-3.5 h-3.5 text-amber-700 shrink-0" />}
                          {d.nom}
                        </div>
                        <div className="text-[11px] font-mono text-slate-500">{d.nomFichier} {d.referenceArchive ? `· ${d.referenceArchive}` : ''}</div>
                      </td>
                      <td className="px-4 py-3 text-xs text-slate-700">{ent?.raisonSociale || '—'}</td>
                      <td className="px-4 py-3 text-xs text-slate-600">{t.docCategorie[d.categorie]}</td>
                      <td className="px-4 py-3 font-mono text-xs text-slate-600">{d.exercice}</td>
                      <td className="px-4 py-3 font-mono text-xs text-end text-slate-500">{formatFileSize(d.tailleOctets)}</td>
                      <td className="px-4 py-3 text-end whitespace-nowrap">
                        <div className="inline-flex items-center gap-1">
                          {d.dataUrl && (
                            <a href={d.dataUrl} download={d.nomFichier} className="p-1.5 rounded-lg text-[#0e6b5e] hover:bg-slate-100" title={t.documents.download}>
                              <Download className="w-4 h-4" />
                            </a>
                          )}
                          {isManager && (
                            <button type="button" onClick={() => actor && removeDocument(actor, d.id, d.nom).then(() => notify(t.deletedSuccess))} className="p-1.5 rounded-lg text-slate-400 hover:text-red-700 cursor-pointer" title={t.delete}>
                              <Trash2 className="w-4 h-4" />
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

      {/* Piece Modal */}
      <Modal
        open={pieceModal}
        title={t.documents.newPieceBtn}
        onClose={() => setPieceModal(false)}
        footer={
          <>
            <button type="button" onClick={() => setPieceModal(false)} className={btnSecondaryCls}>{t.cancel}</button>
            <button type="button" disabled={saving || !pieceForm.libelle.trim()} onClick={handleSavePiece} className={btnPrimaryCls}>{t.save}</button>
          </>
        }
      >
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <Field label={t.dossiers.entreprise} required>
            <select className={inputCls} value={pieceForm.entrepriseId} onChange={(e) => setPieceForm({ ...pieceForm, entrepriseId: e.target.value })}>
              {entreprises.map((e) => <option key={e.id} value={e.id}>{e.raisonSociale}</option>)}
            </select>
          </Field>
          <Field label={t.period}>
            <input type="month" className={`${inputCls} font-mono`} value={pieceForm.periode} onChange={(e) => setPieceForm({ ...pieceForm, periode: e.target.value })} />
          </Field>
          <Field label={t.travaux.categorie}>
            <select className={inputCls} value={pieceForm.categorie} onChange={(e) => setPieceForm({ ...pieceForm, categorie: e.target.value as PieceCategorie })}>
              {(Object.keys(t.pieceCategorie) as PieceCategorie[]).map((k) => <option key={k} value={k}>{t.pieceCategorie[k]}</option>)}
            </select>
          </Field>
          <Field label={t.status}>
            <select className={inputCls} value={pieceForm.statut} onChange={(e) => setPieceForm({ ...pieceForm, statut: e.target.value as PieceStatut })}>
              {(Object.keys(t.pieceStatut) as PieceStatut[]).map((k) => <option key={k} value={k}>{t.pieceStatut[k]}</option>)}
            </select>
          </Field>
          <div className="sm:col-span-2">
            <Field label={t.dossiers.libelle} required>
              <input className={inputCls} value={pieceForm.libelle} onChange={(e) => setPieceForm({ ...pieceForm, libelle: e.target.value })} />
            </Field>
          </div>
        </div>
      </Modal>

      {/* Archive Document Modal */}
      <Modal
        open={docModal}
        title={t.documents.newDocBtn}
        onClose={() => setDocModal(false)}
        footer={
          <>
            <button type="button" onClick={() => setDocModal(false)} className={btnSecondaryCls}>{t.cancel}</button>
            <button type="button" disabled={saving || !docForm.nom.trim()} onClick={handleSaveDoc} className={btnPrimaryCls}>{t.save}</button>
          </>
        }
      >
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <Field label={t.dossiers.entreprise} required>
            <select className={inputCls} value={docForm.entrepriseId} onChange={(e) => setDocForm({ ...docForm, entrepriseId: e.target.value })}>
              {entreprises.map((e) => <option key={e.id} value={e.id}>{e.raisonSociale}</option>)}
            </select>
          </Field>
          <Field label={t.nav.dossiers}>
            <select className={inputCls} value={docForm.dossierId} onChange={(e) => setDocForm({ ...docForm, dossierId: e.target.value })}>
              <option value="">—</option>
              {dossiers.filter((d) => d.entrepriseId === docForm.entrepriseId).map((d) => <option key={d.id} value={d.id}>{d.reference}</option>)}
            </select>
          </Field>
          <Field label={t.dossiers.libelle} required>
            <input className={inputCls} value={docForm.nom} onChange={(e) => setDocForm({ ...docForm, nom: e.target.value })} />
          </Field>
          <Field label={t.travaux.categorie}>
            <select className={inputCls} value={docForm.categorie} onChange={(e) => setDocForm({ ...docForm, categorie: e.target.value as DocCategorie })}>
              {(Object.keys(t.docCategorie) as DocCategorie[]).map((k) => <option key={k} value={k}>{t.docCategorie[k]}</option>)}
            </select>
          </Field>
          <Field label={t.dossiers.exercice}>
            <input className={`${inputCls} font-mono`} value={docForm.exercice} onChange={(e) => setDocForm({ ...docForm, exercice: e.target.value })} />
          </Field>
          <Field label={t.documents.archiveRef}>
            <input className={`${inputCls} font-mono`} value={docForm.referenceArchive} onChange={(e) => setDocForm({ ...docForm, referenceArchive: e.target.value })} />
          </Field>
          <div className="sm:col-span-2">
            <Field label={t.documents.fileLabel}>
              <input type="file" onChange={handleFileChange} className="block w-full text-xs text-slate-600 file:me-3 file:py-1.5 file:px-3 file:rounded-md file:border file:border-slate-300 file:bg-white file:text-xs file:font-semibold file:text-slate-700 hover:file:bg-slate-50" />
            </Field>
          </div>
          <label className="inline-flex items-center gap-2 text-xs text-slate-700 cursor-pointer sm:col-span-2">
            <input type="checkbox" checked={docForm.confidentiel} onChange={(e) => setDocForm({ ...docForm, confidentiel: e.target.checked })} />
            <span>{t.documents.confidential}</span>
          </label>
        </div>
      </Modal>
    </div>
  );
}
