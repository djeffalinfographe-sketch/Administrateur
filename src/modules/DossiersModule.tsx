import { useMemo, useState } from 'react';
import { Plus, Pencil, Trash2 } from 'lucide-react';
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
} from '../components/ui/Primitives';
import { saveDossier, removeDossier } from '../lib/dataService';
import type { Dossier, DossierStatut, DossierType } from '../types';

export function DossiersModule() {
  const {
    t,
    lang,
    actor,
    isManager,
    notify,
    globalSearch,
    dossiers,
    entreprises,
    exercices,
    users,
    settings,
  } = useApp();

  const [typeFilter, setTypeFilter] = useState<'all' | DossierType>('all');
  const [exoFilter, setExoFilter] = useState('all');
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<Dossier | null>(null);
  const [saving, setSaving] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<Dossier | null>(null);
  const [form, setForm] = useState({
    reference: '',
    entrepriseId: '',
    type: 'comptable' as DossierType,
    exercice: settings.exerciceActif || String(new Date().getFullYear()),
    libelle: '',
    responsableId: '',
    statut: 'ouvert' as DossierStatut,
    notes: '',
  });

  const entMap = useMemo(() => {
    const m = new Map<string, string>();
    entreprises.forEach((e) => m.set(e.id, lang === 'ar' && e.raisonSocialeAr ? e.raisonSocialeAr : e.raisonSociale));
    return m;
  }, [entreprises, lang]);

  const distinctExos = useMemo(() => {
    const set = new Set<string>(exercices.map((x) => x.annee));
    dossiers.forEach((d) => set.add(d.exercice));
    set.add(settings.exerciceActif);
    return Array.from(set).sort((a, b) => b.localeCompare(a));
  }, [exercices, dossiers, settings.exerciceActif]);

  const filtered = useMemo(() => {
    const q = globalSearch.trim().toLowerCase();
    return dossiers
      .filter((d) => typeFilter === 'all' || d.type === typeFilter)
      .filter((d) => exoFilter === 'all' || d.exercice === exoFilter)
      .filter(
        (d) =>
          !q ||
          d.reference.toLowerCase().includes(q) ||
          (d.libelle || '').toLowerCase().includes(q) ||
          (entMap.get(d.entrepriseId) || '').toLowerCase().includes(q)
      )
      .sort((a, b) => b.exercice.localeCompare(a.exercice) || a.reference.localeCompare(b.reference));
  }, [dossiers, typeFilter, exoFilter, globalSearch, entMap]);

  const openCreate = () => {
    const yr = settings.exerciceActif || String(new Date().getFullYear());
    setEditing(null);
    setForm({
      reference: `DOS-${yr}-${String(dossiers.length + 1).padStart(3, '0')}`,
      entrepriseId: entreprises[0]?.id || '',
      type: 'comptable',
      exercice: yr,
      libelle: '',
      responsableId: actor?.uid || '',
      statut: 'ouvert',
      notes: '',
    });
    setModalOpen(true);
  };

  const openEdit = (d: Dossier) => {
    setEditing(d);
    setForm({
      reference: d.reference,
      entrepriseId: d.entrepriseId,
      type: d.type,
      exercice: d.exercice,
      libelle: d.libelle || '',
      responsableId: d.responsableId || '',
      statut: d.statut,
      notes: d.notes || '',
    });
    setModalOpen(true);
  };

  const handleSave = async () => {
    if (!actor || !form.entrepriseId || !form.reference.trim()) return;
    setSaving(true);
    try {
      const ent = entreprises.find((e) => e.id === form.entrepriseId);
      const usr = users.find((u) => u.uid === form.responsableId);
      await saveDossier(
        actor,
        {
          ...form,
          clientId: ent?.clientId || '',
          responsableNom: usr?.displayName || actor.name,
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

  const handleDelete = async () => {
    if (!actor || !deleteTarget) return;
    try {
      await removeDossier(actor, deleteTarget.id, deleteTarget.reference);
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
        title={t.dossiers.title}
        subtitle={t.dossiers.subtitle}
        actions={
          <button type="button" onClick={openCreate} disabled={entreprises.length === 0} className={btnPrimaryCls}>
            <Plus className="w-4 h-4" />
            {t.dossiers.newBtn}
          </button>
        }
      />

      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <FilterTabs
          value={typeFilter}
          onChange={setTypeFilter}
          options={[
            { value: 'all', label: t.filterAll, count: dossiers.length },
            { value: 'comptable', label: t.dossierType.comptable },
            { value: 'fiscal', label: t.dossierType.fiscal },
            { value: 'social', label: t.dossierType.social },
            { value: 'juridique', label: t.dossierType.juridique },
            { value: 'specifique', label: t.dossierType.specifique },
          ]}
        />
        <select
          value={exoFilter}
          onChange={(e) => setExoFilter(e.target.value)}
          className={`${inputCls} w-auto py-1.5 text-xs`}
        >
          <option value="all">{t.allExercises}</option>
          {distinctExos.map((y) => (
            <option key={y} value={y}>{y}</option>
          ))}
        </select>
      </div>

      {filtered.length === 0 ? (
        <EmptyState title={t.noData} description={t.dossiers.emptyDesc} />
      ) : (
        <div className="bg-white border border-slate-200 rounded-lg overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="bg-slate-50 border-b border-slate-200 text-xs text-slate-600">
                <tr>
                  <th className="px-4 py-3 text-start font-semibold whitespace-nowrap">{t.reference}</th>
                  <th className="px-4 py-3 text-start font-semibold whitespace-nowrap">{t.dossiers.entreprise}</th>
                  <th className="px-4 py-3 text-start font-semibold whitespace-nowrap">{t.dossiers.type}</th>
                  <th className="px-4 py-3 text-start font-semibold whitespace-nowrap">{t.dossiers.exercice}</th>
                  <th className="px-4 py-3 text-start font-semibold whitespace-nowrap">{t.dossiers.responsable}</th>
                  <th className="px-4 py-3 text-start font-semibold whitespace-nowrap">{t.status}</th>
                  <th className="px-4 py-3 text-end font-semibold whitespace-nowrap">{t.actions}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filtered.map((d) => (
                  <tr key={d.id} className="hover:bg-slate-50/70 transition-colors">
                    <td className="px-4 py-3 font-mono tabular-nums text-xs text-slate-700 whitespace-nowrap">{d.reference}</td>
                    <td className="px-4 py-3">
                      <div className="font-semibold text-slate-900">{entMap.get(d.entrepriseId) || '—'}</div>
                      {d.libelle && <div className="text-xs text-slate-500 mt-0.5">{d.libelle}</div>}
                    </td>
                    <td className="px-4 py-3 text-xs text-slate-700 whitespace-nowrap">{t.dossierType[d.type]}</td>
                    <td className="px-4 py-3 font-mono tabular-nums text-xs text-slate-700 whitespace-nowrap">{d.exercice}</td>
                    <td className="px-4 py-3 text-xs text-slate-600 whitespace-nowrap">{d.responsableNom || '—'}</td>
                    <td className="px-4 py-3">
                      <StatusText
                        label={t.dossierStatut[d.statut]}
                        tone={d.statut === 'en_cours' ? 'accent' : d.statut === 'ouvert' ? 'info' : 'neutral'}
                      />
                    </td>
                    <td className="px-4 py-3 text-end whitespace-nowrap">
                      <div className="inline-flex items-center gap-1">
                        <button type="button" onClick={() => openEdit(d)} className="p-1.5 rounded-lg text-slate-500 hover:bg-slate-100 cursor-pointer" title={t.edit}>
                          <Pencil className="w-4 h-4" />
                        </button>
                        {isManager && (
                          <button type="button" onClick={() => setDeleteTarget(d)} className="p-1.5 rounded-lg text-slate-400 hover:bg-red-50 hover:text-red-700 cursor-pointer" title={t.delete}>
                            <Trash2 className="w-4 h-4" />
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      <Modal
        open={modalOpen}
        title={editing ? `${t.edit} — ${editing.reference}` : t.dossiers.newBtn}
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
          <Field label={t.dossiers.exercice} required>
            <input className={`${inputCls} font-mono`} value={form.exercice} onChange={(e) => setForm({ ...form, exercice: e.target.value })} />
          </Field>
          <div className="sm:col-span-2">
            <Field label={t.dossiers.entreprise} required>
              <select className={inputCls} value={form.entrepriseId} onChange={(e) => setForm({ ...form, entrepriseId: e.target.value })}>
                {entreprises.map((e) => (
                  <option key={e.id} value={e.id}>{lang === 'ar' && e.raisonSocialeAr ? e.raisonSocialeAr : e.raisonSociale}</option>
                ))}
              </select>
            </Field>
          </div>
          <Field label={t.dossiers.type}>
            <select className={inputCls} value={form.type} onChange={(e) => setForm({ ...form, type: e.target.value as DossierType })}>
              {(Object.keys(t.dossierType) as DossierType[]).map((k) => (
                <option key={k} value={k}>{t.dossierType[k]}</option>
              ))}
            </select>
          </Field>
          <Field label={t.status}>
            <select className={inputCls} value={form.statut} onChange={(e) => setForm({ ...form, statut: e.target.value as DossierStatut })}>
              {(Object.keys(t.dossierStatut) as DossierStatut[]).map((k) => (
                <option key={k} value={k}>{t.dossierStatut[k]}</option>
              ))}
            </select>
          </Field>
          <Field label={t.dossiers.libelle}>
            <input className={inputCls} value={form.libelle} onChange={(e) => setForm({ ...form, libelle: e.target.value })} />
          </Field>
          <Field label={t.dossiers.responsable}>
            <select className={inputCls} value={form.responsableId} onChange={(e) => setForm({ ...form, responsableId: e.target.value })}>
              {users.map((u) => <option key={u.uid} value={u.uid}>{u.displayName}</option>)}
            </select>
          </Field>
          <div className="sm:col-span-2">
            <Field label={t.notes}>
              <textarea rows={2} className={inputCls} value={form.notes} onChange={(e) => setForm({ ...form, notes: e.target.value })} />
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
