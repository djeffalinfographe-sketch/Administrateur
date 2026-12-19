import { useMemo, useState } from 'react';
import { Plus, Download, Pencil, Trash2 } from 'lucide-react';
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
import { saveEntreprise, removeEntreprise } from '../lib/dataService';
import { exportToCSV } from '../lib/formatters';
import {
  WILAYAS_DZ,
  type Entreprise,
  type EntrepriseStatut,
  type FormeJuridique,
  type RegimeFiscal,
} from '../types';

const FORMES: FormeJuridique[] = ['EURL', 'SARL', 'SPA', 'SNC', 'PP', 'AE', 'AUTRE'];

const EMPTY_FORM = {
  clientId: '',
  raisonSociale: '',
  raisonSocialeAr: '',
  formeJuridique: 'SARL' as FormeJuridique,
  nomCommercial: '',
  nif: '',
  nis: '',
  rc: '',
  ai: '',
  adresseSiege: '',
  wilaya: '16 - Alger',
  activite: '',
  codeActivite: '',
  regimeFiscal: 'reel' as RegimeFiscal,
  numCnas: '',
  numCasnos: '',
  effectif: 0,
  dateDebutActivite: '',
  dateCloture: '31/12',
  representant: '',
  telephone: '',
  statut: 'active' as EntrepriseStatut,
  responsableId: '',
};

export function EntreprisesModule() {
  const {
    t,
    lang,
    actor,
    isManager,
    notify,
    globalSearch,
    clients,
    entreprises,
    users,
  } = useApp();

  const [regimeFilter, setRegimeFilter] = useState<'all' | RegimeFiscal>('all');
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<Entreprise | null>(null);
  const [form, setForm] = useState(EMPTY_FORM);
  const [saving, setSaving] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<Entreprise | null>(null);

  const clientMap = useMemo(() => {
    const m = new Map<string, string>();
    clients.forEach((c) => m.set(c.id, lang === 'ar' && c.nomAr ? c.nomAr : c.nom));
    return m;
  }, [clients, lang]);

  const filtered = useMemo(() => {
    const q = globalSearch.trim().toLowerCase();
    return entreprises
      .filter((e) => regimeFilter === 'all' || e.regimeFiscal === regimeFilter)
      .filter(
        (e) =>
          !q ||
          e.raisonSociale.toLowerCase().includes(q) ||
          (e.raisonSocialeAr || '').toLowerCase().includes(q) ||
          (e.nif || '').toLowerCase().includes(q) ||
          (e.rc || '').toLowerCase().includes(q) ||
          (e.nis || '').toLowerCase().includes(q) ||
          (e.wilaya || '').toLowerCase().includes(q)
      )
      .sort((a, b) => a.raisonSociale.localeCompare(b.raisonSociale));
  }, [entreprises, regimeFilter, globalSearch]);

  const openCreate = () => {
    setEditing(null);
    setForm({ ...EMPTY_FORM, clientId: clients[0]?.id || '', responsableId: actor?.uid || '' });
    setModalOpen(true);
  };

  const openEdit = (e: Entreprise) => {
    setEditing(e);
    setForm({
      clientId: e.clientId,
      raisonSociale: e.raisonSociale,
      raisonSocialeAr: e.raisonSocialeAr || '',
      formeJuridique: e.formeJuridique,
      nomCommercial: e.nomCommercial || '',
      nif: e.nif || '',
      nis: e.nis || '',
      rc: e.rc || '',
      ai: e.ai || '',
      adresseSiege: e.adresseSiege || '',
      wilaya: e.wilaya || '16 - Alger',
      activite: e.activite || '',
      codeActivite: e.codeActivite || '',
      regimeFiscal: e.regimeFiscal,
      numCnas: e.numCnas || '',
      numCasnos: e.numCasnos || '',
      effectif: e.effectif || 0,
      dateDebutActivite: e.dateDebutActivite || '',
      dateCloture: e.dateCloture || '31/12',
      representant: e.representant || '',
      telephone: e.telephone || '',
      statut: e.statut,
      responsableId: e.responsableId || '',
    });
    setModalOpen(true);
  };

  const handleSave = async () => {
    if (!actor || !form.clientId || !form.raisonSociale.trim()) return;
    setSaving(true);
    try {
      await saveEntreprise(actor, form, editing?.id);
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
      await removeEntreprise(actor, deleteTarget.id, deleteTarget.raisonSociale);
      notify(t.deletedSuccess);
    } catch {
      notify(t.errorGeneric, 'error');
    } finally {
      setDeleteTarget(null);
    }
  };

  const handleExport = () => {
    exportToCSV(
      'entreprises_cabinet.csv',
      [t.entreprises.raisonSociale, t.entreprises.forme, 'NIF', 'NIS', 'RC', 'AI', t.entreprises.regime, t.clients.wilaya, t.entreprises.cnas, t.entreprises.effectif, t.status],
      filtered.map((e) => [e.raisonSociale, e.formeJuridique, e.nif, e.nis, e.rc, e.ai, t.regimeFiscal[e.regimeFiscal], e.wilaya, e.numCnas, e.effectif || 0, t.entrepriseStatut[e.statut]])
    );
  };

  return (
    <div>
      <PageHeader
        title={t.entreprises.title}
        subtitle={t.entreprises.subtitle}
        actions={
          <>
            <button type="button" onClick={handleExport} className={btnSecondaryCls}>
              <Download className="w-4 h-4" />
              {t.exportCsv}
            </button>
            <button type="button" onClick={openCreate} disabled={clients.length === 0} className={btnPrimaryCls}>
              <Plus className="w-4 h-4" />
              {t.entreprises.newBtn}
            </button>
          </>
        }
      />

      <div className="mb-4">
        <FilterTabs
          value={regimeFilter}
          onChange={setRegimeFilter}
          options={[
            { value: 'all', label: t.filterAll, count: entreprises.length },
            { value: 'reel', label: t.regimeFiscal.reel, count: entreprises.filter((e) => e.regimeFiscal === 'reel').length },
            { value: 'ifu', label: t.regimeFiscal.ifu, count: entreprises.filter((e) => e.regimeFiscal === 'ifu').length },
            { value: 'simplifie', label: t.regimeFiscal.simplifie, count: entreprises.filter((e) => e.regimeFiscal === 'simplifie').length },
          ]}
        />
      </div>

      {filtered.length === 0 ? (
        <EmptyState title={t.noData} description={t.entreprises.emptyDesc} />
      ) : (
        <div className="bg-white border border-slate-200 rounded-lg overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="bg-slate-50 border-b border-slate-200 text-xs text-slate-600">
                <tr>
                  <th className="px-4 py-3 text-start font-semibold whitespace-nowrap">{t.entreprises.raisonSociale}</th>
                  <th className="px-4 py-3 text-start font-semibold whitespace-nowrap">{t.entreprises.forme}</th>
                  <th className="px-4 py-3 text-start font-semibold whitespace-nowrap">NIF / RC</th>
                  <th className="px-4 py-3 text-start font-semibold whitespace-nowrap">{t.entreprises.regime}</th>
                  <th className="px-4 py-3 text-start font-semibold whitespace-nowrap">{t.clients.wilaya}</th>
                  <th className="px-4 py-3 text-end font-semibold whitespace-nowrap">{t.entreprises.effectif}</th>
                  <th className="px-4 py-3 text-start font-semibold whitespace-nowrap">{t.status}</th>
                  <th className="px-4 py-3 text-end font-semibold whitespace-nowrap">{t.actions}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filtered.map((e) => (
                  <tr key={e.id} className="hover:bg-slate-50/70 transition-colors">
                    <td className="px-4 py-3">
                      <div className="font-semibold text-slate-900">
                        {lang === 'ar' && e.raisonSocialeAr ? e.raisonSocialeAr : e.raisonSociale}
                      </div>
                      <div className="text-xs text-slate-500 mt-0.5">{clientMap.get(e.clientId) || '—'}</div>
                    </td>
                    <td className="px-4 py-3 text-xs font-semibold text-slate-700 whitespace-nowrap">{e.formeJuridique}</td>
                    <td className="px-4 py-3 font-mono tabular-nums text-xs text-slate-600 whitespace-nowrap">
                      <div>{e.nif || '—'}</div>
                      <div className="text-[11px] text-slate-400">{e.rc || e.ai || '—'}</div>
                    </td>
                    <td className="px-4 py-3 text-xs text-slate-700 whitespace-nowrap">{t.regimeFiscal[e.regimeFiscal]}</td>
                    <td className="px-4 py-3 text-xs text-slate-600 whitespace-nowrap">{e.wilaya || '—'}</td>
                    <td className="px-4 py-3 font-mono tabular-nums text-xs text-end text-slate-800">{e.effectif || 0}</td>
                    <td className="px-4 py-3">
                      <StatusText
                        label={t.entrepriseStatut[e.statut]}
                        tone={e.statut === 'active' ? 'success' : e.statut === 'en_creation' ? 'info' : 'neutral'}
                      />
                    </td>
                    <td className="px-4 py-3 text-end whitespace-nowrap">
                      <div className="inline-flex items-center gap-1">
                        <button type="button" onClick={() => openEdit(e)} className="p-1.5 rounded-lg text-slate-500 hover:bg-slate-100 hover:text-slate-900 cursor-pointer" title={t.edit}>
                          <Pencil className="w-4 h-4" />
                        </button>
                        {isManager && (
                          <button type="button" onClick={() => setDeleteTarget(e)} className="p-1.5 rounded-lg text-slate-400 hover:bg-red-50 hover:text-red-700 cursor-pointer" title={t.delete}>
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

      {/* Modal */}
      <Modal
        open={modalOpen}
        title={editing ? `${t.edit} — ${editing.raisonSociale}` : t.entreprises.newBtn}
        onClose={() => setModalOpen(false)}
        size="xl"
        footer={
          <>
            <button type="button" onClick={() => setModalOpen(false)} className={btnSecondaryCls}>{t.cancel}</button>
            <button type="button" onClick={handleSave} disabled={saving || !form.raisonSociale.trim() || !form.clientId} className={btnPrimaryCls}>
              {saving ? t.loading : t.save}
            </button>
          </>
        }
      >
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <Field label={t.entreprises.client} required>
            <select className={inputCls} value={form.clientId} onChange={(e) => setForm({ ...form, clientId: e.target.value })}>
              {clients.map((c) => (
                <option key={c.id} value={c.id}>{lang === 'ar' && c.nomAr ? c.nomAr : c.nom}</option>
              ))}
            </select>
          </Field>
          <Field label={t.entreprises.forme} required>
            <select className={inputCls} value={form.formeJuridique} onChange={(e) => setForm({ ...form, formeJuridique: e.target.value as FormeJuridique })}>
              {FORMES.map((f) => <option key={f} value={f}>{f}</option>)}
            </select>
          </Field>
          <Field label={t.entreprises.regime} required>
            <select className={inputCls} value={form.regimeFiscal} onChange={(e) => setForm({ ...form, regimeFiscal: e.target.value as RegimeFiscal })}>
              <option value="reel">{t.regimeFiscal.reel}</option>
              <option value="ifu">{t.regimeFiscal.ifu}</option>
              <option value="simplifie">{t.regimeFiscal.simplifie}</option>
              <option value="non_soumis">{t.regimeFiscal.non_soumis}</option>
            </select>
          </Field>

          <div className="sm:col-span-2">
            <Field label={t.entreprises.raisonSociale} required>
              <input className={inputCls} value={form.raisonSociale} onChange={(e) => setForm({ ...form, raisonSociale: e.target.value })} />
            </Field>
          </div>
          <Field label={t.status}>
            <select className={inputCls} value={form.statut} onChange={(e) => setForm({ ...form, statut: e.target.value as EntrepriseStatut })}>
              <option value="active">{t.entrepriseStatut.active}</option>
              <option value="en_creation">{t.entrepriseStatut.en_creation}</option>
              <option value="en_sommeil">{t.entrepriseStatut.en_sommeil}</option>
              <option value="radiee">{t.entrepriseStatut.radiee}</option>
            </select>
          </Field>

          <div className="sm:col-span-2">
            <Field label={t.entreprises.raisonSocialeAr}>
              <input className={inputCls} dir="rtl" value={form.raisonSocialeAr} onChange={(e) => setForm({ ...form, raisonSocialeAr: e.target.value })} />
            </Field>
          </div>
          <Field label={t.clients.wilaya}>
            <select className={inputCls} value={form.wilaya} onChange={(e) => setForm({ ...form, wilaya: e.target.value })}>
              {WILAYAS_DZ.map((w) => <option key={w.code} value={w.fr}>{lang === 'ar' ? w.ar : w.fr}</option>)}
            </select>
          </Field>

          <Field label="NIF (Identifiant Fiscal)">
            <input className={`${inputCls} font-mono`} dir="ltr" value={form.nif} onChange={(e) => setForm({ ...form, nif: e.target.value })} />
          </Field>
          <Field label="NIS (Identifiant Statistique)">
            <input className={`${inputCls} font-mono`} dir="ltr" value={form.nis} onChange={(e) => setForm({ ...form, nis: e.target.value })} />
          </Field>
          <Field label="Registre de commerce (RC)">
            <input className={`${inputCls} font-mono`} dir="ltr" value={form.rc} onChange={(e) => setForm({ ...form, rc: e.target.value })} />
          </Field>
          <Field label="Article d'imposition (AI)">
            <input className={`${inputCls} font-mono`} dir="ltr" value={form.ai} onChange={(e) => setForm({ ...form, ai: e.target.value })} />
          </Field>
          <Field label={t.entreprises.cnas}>
            <input className={`${inputCls} font-mono`} dir="ltr" value={form.numCnas} onChange={(e) => setForm({ ...form, numCnas: e.target.value })} />
          </Field>
          <Field label={t.entreprises.casnos}>
            <input className={`${inputCls} font-mono`} dir="ltr" value={form.numCasnos} onChange={(e) => setForm({ ...form, numCasnos: e.target.value })} />
          </Field>

          <Field label={t.entreprises.effectif}>
            <input type="number" min={0} className={`${inputCls} font-mono`} value={form.effectif} onChange={(e) => setForm({ ...form, effectif: Number(e.target.value) || 0 })} />
          </Field>
          <Field label={t.entreprises.debutActivite}>
            <input type="date" className={inputCls} value={form.dateDebutActivite} onChange={(e) => setForm({ ...form, dateDebutActivite: e.target.value })} />
          </Field>
          <Field label={t.entreprises.cloture}>
            <input className={inputCls} placeholder="31/12" value={form.dateCloture} onChange={(e) => setForm({ ...form, dateCloture: e.target.value })} />
          </Field>

          <div className="sm:col-span-2">
            <Field label={t.entreprises.activite}>
              <input className={inputCls} value={form.activite} onChange={(e) => setForm({ ...form, activite: e.target.value })} />
            </Field>
          </div>
          <Field label={t.entreprises.codeActivite}>
            <input className={`${inputCls} font-mono`} dir="ltr" value={form.codeActivite} onChange={(e) => setForm({ ...form, codeActivite: e.target.value })} />
          </Field>

          <div className="sm:col-span-2">
            <Field label={t.clients.adresse}>
              <input className={inputCls} value={form.adresseSiege} onChange={(e) => setForm({ ...form, adresseSiege: e.target.value })} />
            </Field>
          </div>
          <Field label={t.dossiers.responsable}>
            <select className={inputCls} value={form.responsableId} onChange={(e) => setForm({ ...form, responsableId: e.target.value })}>
              <option value="">—</option>
              {users.map((u) => <option key={u.uid} value={u.uid}>{u.displayName}</option>)}
            </select>
          </Field>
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
