import { useMemo, useState } from 'react';
import { Plus, Pencil, Trash2, RefreshCw } from 'lucide-react';
import { useApp } from '../context/AppContext';
import {
  PageHeader,
  StatusText,
  Modal,
  Field,
  EmptyState,
  ConfirmDialog,
  inputCls,
  btnPrimaryCls,
  btnSecondaryCls,
} from '../components/ui/Primitives';
import { saveContrat, removeContrat, createTache } from '../lib/dataService';
import { formatDZD, todayISO, currentMonthKey } from '../lib/formatters';
import type { Contrat, Periodicite } from '../types';

export function ContratsModule() {
  const {
    t,
    lang,
    actor,
    isManager,
    notify,
    globalSearch,
    contrats,
    clients,
    entreprises,
    settings,
  } = useApp();

  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<Contrat | null>(null);
  const [saving, setSaving] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<Contrat | null>(null);
  const [form, setForm] = useState({
    reference: '',
    clientId: '',
    entrepriseId: '',
    dateDebut: todayISO(),
    dateFin: '',
    periodicite: 'mensuelle' as Periodicite,
    honorairesHT: 45000,
    tvaTaux: settings.tvaDefaut || 19,
    modalitesPaiement: '',
    prestationsText: '',
    statut: 'actif' as Contrat['statut'],
    notes: '',
  });

  const entMap = useMemo(() => {
    const m = new Map<string, string>();
    entreprises.forEach((e) => m.set(e.id, lang === 'ar' && e.raisonSocialeAr ? e.raisonSocialeAr : e.raisonSociale));
    return m;
  }, [entreprises, lang]);

  const clientMap = useMemo(() => {
    const m = new Map<string, string>();
    clients.forEach((c) => m.set(c.id, lang === 'ar' && c.nomAr ? c.nomAr : c.nom));
    return m;
  }, [clients, lang]);

  const filtered = useMemo(() => {
    const q = globalSearch.trim().toLowerCase();
    return contrats.filter(
      (c) =>
        !q ||
        c.reference.toLowerCase().includes(q) ||
        (entMap.get(c.entrepriseId) || '').toLowerCase().includes(q) ||
        (clientMap.get(c.clientId) || '').toLowerCase().includes(q)
    );
  }, [contrats, globalSearch, entMap, clientMap]);

  const openCreate = () => {
    const firstEnt = entreprises[0];
    setEditing(null);
    setForm({
      reference: `CTR-${todayISO().slice(0, 4)}-${String(contrats.length + 1).padStart(3, '0')}`,
      clientId: firstEnt?.clientId || clients[0]?.id || '',
      entrepriseId: firstEnt?.id || '',
      dateDebut: todayISO(),
      dateFin: '',
      periodicite: 'mensuelle',
      honorairesHT: 40000,
      tvaTaux: settings.tvaDefaut || 19,
      modalitesPaiement: lang === 'ar' ? 'تحويل بنكي آخر الشهر' : 'Virement bancaire fin de mois',
      prestationsText: '',
      statut: 'actif',
      notes: '',
    });
    setModalOpen(true);
  };

  const openEdit = (c: Contrat) => {
    setEditing(c);
    setForm({
      reference: c.reference,
      clientId: c.clientId,
      entrepriseId: c.entrepriseId,
      dateDebut: c.dateDebut,
      dateFin: c.dateFin || '',
      periodicite: c.periodicite,
      honorairesHT: c.honorairesHT,
      tvaTaux: c.tvaTaux ?? 19,
      modalitesPaiement: c.modalitesPaiement || '',
      prestationsText: (c.prestations || []).join('\n'),
      statut: c.statut,
      notes: c.notes || '',
    });
    setModalOpen(true);
  };

  const handleSave = async () => {
    if (!actor || !form.entrepriseId || !form.clientId) return;
    setSaving(true);
    try {
      const prestations = form.prestationsText
        .split('\n')
        .map((s) => s.trim())
        .filter(Boolean);
      await saveContrat(
        actor,
        {
          reference: form.reference,
          clientId: form.clientId,
          entrepriseId: form.entrepriseId,
          dateDebut: form.dateDebut,
          dateFin: form.dateFin || undefined,
          periodicite: form.periodicite,
          honorairesHT: Number(form.honorairesHT) || 0,
          tvaTaux: Number(form.tvaTaux) || 0,
          modalitesPaiement: form.modalitesPaiement,
          prestations,
          statut: form.statut,
          notes: form.notes,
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

  const handleGenerateFromContract = async (c: Contrat) => {
    if (!actor || c.prestations.length === 0) return;
    const periode = currentMonthKey();
    let count = 0;
    try {
      for (const p of c.prestations.slice(0, 6)) {
        const up = p.toUpperCase();
        const type = up.includes('G50') ? 'G50' : up.includes('CNAS') ? 'CNAS' : up.includes('DAS') ? 'DAS' : up.includes('PAIE') ? 'PAIE' : up.includes('BILAN') ? 'BILAN' : up.includes('IFU') ? 'IFU' : 'COMPTA';
        const cat = type === 'G50' || type === 'IFU' ? 'fiscal' : type === 'CNAS' || type === 'DAS' || type === 'PAIE' ? 'social' : 'comptable';
        await createTache(actor, {
          reference: `CTR-${Date.now().toString().slice(-4)}-${count + 1}`,
          entrepriseId: c.entrepriseId,
          contratId: c.id,
          titre: `${p} — ${periode}`,
          typeTravail: type,
          categorie: cat,
          periode,
          dateLimite: `${periode}-25`,
          assigneeId: actor.uid,
          assigneeNom: actor.name,
          priorite: 'normale',
          statut: 'a_faire',
          origine: 'automatique',
        });
        count++;
      }
      notify(`${count} ${t.travaux.generatedMsg}`);
    } catch {
      notify(t.errorGeneric, 'error');
    }
  };

  const handleDelete = async () => {
    if (!actor || !deleteTarget) return;
    try {
      await removeContrat(actor, deleteTarget.id, deleteTarget.reference);
      notify(t.deletedSuccess);
    } catch {
      notify(t.errorGeneric, 'error');
    } finally {
      setDeleteTarget(null);
    }
  };

  return (
    <div>
      <PageHeader
        title={t.contrats.title}
        subtitle={t.contrats.subtitle}
        actions={
          <button type="button" onClick={openCreate} disabled={entreprises.length === 0} className={btnPrimaryCls}>
            <Plus className="w-4 h-4" />
            {t.contrats.newBtn}
          </button>
        }
      />

      {filtered.length === 0 ? (
        <EmptyState title={t.noData} description={t.contrats.emptyDesc} />
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          {filtered.map((c) => (
            <article key={c.id} className="bg-white border border-slate-200 rounded-lg p-5 flex flex-col justify-between gap-4">
              <div>
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <div className="text-xs font-mono text-slate-500">{c.reference} · {t.periodicite[c.periodicite]}</div>
                    <h3 className="text-base font-bold text-slate-900 mt-1 truncate">
                      {entMap.get(c.entrepriseId) || '—'}
                    </h3>
                    <div className="text-xs text-slate-500 mt-0.5">{clientMap.get(c.clientId) || '—'}</div>
                  </div>
                  <StatusText
                    label={t.contratStatut[c.statut]}
                    tone={c.statut === 'actif' ? 'success' : c.statut === 'suspendu' ? 'warning' : 'neutral'}
                  />
                </div>

                <div className="mt-4 pt-3 border-t border-slate-100 flex items-baseline justify-between gap-2">
                  <span className="text-xs text-slate-500">{t.contrats.honoraires}</span>
                  <span className="text-lg font-bold font-mono tabular-nums text-[#0e6b5e]">
                    {formatDZD(c.honorairesHT, lang)}
                  </span>
                </div>

                {c.prestations.length > 0 && (
                  <ul className="mt-3 space-y-1 text-xs text-slate-600">
                    {c.prestations.map((p, idx) => (
                      <li key={idx} className="truncate">· {p}</li>
                    ))}
                  </ul>
                )}
              </div>

              <div className="pt-3 border-t border-slate-100 flex items-center justify-between gap-2 flex-wrap">
                <button
                  type="button"
                  onClick={() => handleGenerateFromContract(c)}
                  disabled={c.statut !== 'actif' || c.prestations.length === 0}
                  className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#0e6b5e] hover:underline disabled:opacity-40 cursor-pointer"
                >
                  <RefreshCw className="w-3.5 h-3.5" />
                  {t.contrats.generateFromContract}
                </button>
                <div className="inline-flex items-center gap-1">
                  <button type="button" onClick={() => openEdit(c)} className="p-1.5 rounded-lg text-slate-500 hover:bg-slate-100 cursor-pointer" title={t.edit}>
                    <Pencil className="w-4 h-4" />
                  </button>
                  {isManager && (
                    <button type="button" onClick={() => setDeleteTarget(c)} className="p-1.5 rounded-lg text-slate-400 hover:bg-red-50 hover:text-red-700 cursor-pointer" title={t.delete}>
                      <Trash2 className="w-4 h-4" />
                    </button>
                  )}
                </div>
              </div>
            </article>
          ))}
        </div>
      )}

      <Modal
        open={modalOpen}
        title={editing ? `${t.edit} — ${editing.reference}` : t.contrats.newBtn}
        onClose={() => setModalOpen(false)}
        footer={
          <>
            <button type="button" onClick={() => setModalOpen(false)} className={btnSecondaryCls}>{t.cancel}</button>
            <button type="button" onClick={handleSave} disabled={saving || !form.entrepriseId} className={btnPrimaryCls}>
              {saving ? t.loading : t.save}
            </button>
          </>
        }
      >
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <Field label={t.reference} required>
            <input className={`${inputCls} font-mono`} value={form.reference} onChange={(e) => setForm({ ...form, reference: e.target.value })} />
          </Field>
          <Field label={t.status}>
            <select className={inputCls} value={form.statut} onChange={(e) => setForm({ ...form, statut: e.target.value as Contrat['statut'] })}>
              <option value="actif">{t.contratStatut.actif}</option>
              <option value="suspendu">{t.contratStatut.suspendu}</option>
              <option value="termine">{t.contratStatut.termine}</option>
              <option value="resilie">{t.contratStatut.resilie}</option>
            </select>
          </Field>
          <div className="sm:col-span-2">
            <Field label={t.dossiers.entreprise} required>
              <select
                className={inputCls}
                value={form.entrepriseId}
                onChange={(e) => {
                  const ent = entreprises.find((x) => x.id === e.target.value);
                  setForm({ ...form, entrepriseId: e.target.value, clientId: ent?.clientId || form.clientId });
                }}
              >
                {entreprises.map((e) => (
                  <option key={e.id} value={e.id}>{lang === 'ar' && e.raisonSocialeAr ? e.raisonSocialeAr : e.raisonSociale}</option>
                ))}
              </select>
            </Field>
          </div>
          <Field label={t.contrats.dateDebut} required>
            <input type="date" className={inputCls} value={form.dateDebut} onChange={(e) => setForm({ ...form, dateDebut: e.target.value })} />
          </Field>
          <Field label={t.contrats.dateFin}>
            <input type="date" className={inputCls} value={form.dateFin} onChange={(e) => setForm({ ...form, dateFin: e.target.value })} />
          </Field>
          <Field label={t.contrats.periodicite}>
            <select className={inputCls} value={form.periodicite} onChange={(e) => setForm({ ...form, periodicite: e.target.value as Periodicite })}>
              <option value="mensuelle">{t.periodicite.mensuelle}</option>
              <option value="trimestrielle">{t.periodicite.trimestrielle}</option>
              <option value="annuelle">{t.periodicite.annuelle}</option>
              <option value="prestation">{t.periodicite.prestation}</option>
              <option value="forfait">{t.periodicite.forfait}</option>
            </select>
          </Field>
          <Field label={t.contrats.honoraires} required>
            <input type="number" min={0} className={`${inputCls} font-mono`} value={form.honorairesHT} onChange={(e) => setForm({ ...form, honorairesHT: Number(e.target.value) || 0 })} />
          </Field>
          <Field label={t.contrats.tva}>
            <input type="number" min={0} max={100} className={`${inputCls} font-mono`} value={form.tvaTaux} onChange={(e) => setForm({ ...form, tvaTaux: Number(e.target.value) || 0 })} />
          </Field>
          <Field label={t.contrats.modalites}>
            <input className={inputCls} value={form.modalitesPaiement} onChange={(e) => setForm({ ...form, modalitesPaiement: e.target.value })} />
          </Field>
          <div className="sm:col-span-2">
            <Field label={t.contrats.prestations}>
              <textarea rows={4} className={inputCls} value={form.prestationsText} onChange={(e) => setForm({ ...form, prestationsText: e.target.value })} />
            </Field>
          </div>
        </div>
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
