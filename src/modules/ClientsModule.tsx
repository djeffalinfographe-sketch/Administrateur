import { useMemo, useState } from 'react';
import { Plus, Download, Eye, Pencil, Trash2, MessageSquarePlus } from 'lucide-react';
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
import { saveClient, removeClient, addClientEvent } from '../lib/dataService';
import { exportToCSV, formatDate, todayISO } from '../lib/formatters';
import {
  WILAYAS_DZ,
  type Client,
  type ClientStatut,
  type ClientType,
  type ClientEventType,
} from '../types';

const EMPTY_FORM = {
  code: '',
  type: 'morale' as ClientType,
  nom: '',
  nomAr: '',
  nomCommercial: '',
  wilaya: '16 - Alger',
  adresse: '',
  telephone: '',
  email: '',
  representant: '',
  statut: 'actif' as ClientStatut,
  observations: '',
};

export function ClientsModule() {
  const {
    t,
    lang,
    actor,
    isManager,
    notify,
    globalSearch,
    clients,
    entreprises,
    clientEvents,
  } = useApp();

  const [statutFilter, setStatutFilter] = useState<'all' | ClientStatut>('all');
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<Client | null>(null);
  const [form, setForm] = useState(EMPTY_FORM);
  const [saving, setSaving] = useState(false);
  const [selected, setSelected] = useState<Client | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<Client | null>(null);

  // New timeline event state
  const [eventType, setEventType] = useState<ClientEventType>('appel');
  const [eventTitle, setEventTitle] = useState('');
  const [eventDetails, setEventDetails] = useState('');

  const filtered = useMemo(() => {
    const q = globalSearch.trim().toLowerCase();
    return clients
      .filter((c) => statutFilter === 'all' || c.statut === statutFilter)
      .filter(
        (c) =>
          !q ||
          c.nom.toLowerCase().includes(q) ||
          (c.nomAr || '').toLowerCase().includes(q) ||
          c.code.toLowerCase().includes(q) ||
          (c.telephone || '').toLowerCase().includes(q) ||
          (c.wilaya || '').toLowerCase().includes(q)
      )
      .sort((a, b) => a.code.localeCompare(b.code));
  }, [clients, statutFilter, globalSearch]);

  const openCreate = () => {
    setEditing(null);
    setForm({
      ...EMPTY_FORM,
      code: `CL-${String(clients.length + 1).padStart(3, '0')}`,
    });
    setModalOpen(true);
  };

  const openEdit = (c: Client) => {
    setEditing(c);
    setForm({
      code: c.code,
      type: c.type,
      nom: c.nom,
      nomAr: c.nomAr || '',
      nomCommercial: c.nomCommercial || '',
      wilaya: c.wilaya || '16 - Alger',
      adresse: c.adresse || '',
      telephone: c.telephone || '',
      email: c.email || '',
      representant: c.representant || '',
      statut: c.statut,
      observations: c.observations || '',
    });
    setModalOpen(true);
  };

  const handleSave = async () => {
    if (!actor || !form.nom.trim() || !form.code.trim()) return;
    setSaving(true);
    try {
      await saveClient(actor, form, editing?.id);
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
      await removeClient(actor, deleteTarget.id, deleteTarget.nom);
      notify(t.deletedSuccess);
      if (selected?.id === deleteTarget.id) setSelected(null);
    } catch {
      notify(t.errorGeneric, 'error');
    } finally {
      setDeleteTarget(null);
    }
  };

  const handleAddEvent = async () => {
    if (!actor || !selected || !eventTitle.trim()) return;
    try {
      await addClientEvent(actor, {
        clientId: selected.id,
        type: eventType,
        titre: eventTitle.trim(),
        details: eventDetails.trim(),
        date: todayISO(),
      });
      setEventTitle('');
      setEventDetails('');
      notify(t.savedSuccess);
    } catch {
      notify(t.errorGeneric, 'error');
    }
  };

  const handleExport = () => {
    exportToCSV(
      'clients_cabinet.csv',
      [t.clients.code, t.clients.nom, t.clients.nomAr, t.clients.type, t.clients.wilaya, t.clients.telephone, t.clients.email, t.status],
      filtered.map((c) => [c.code, c.nom, c.nomAr, t.clientType[c.type], c.wilaya, c.telephone, c.email, t.clientStatut[c.statut]])
    );
  };

  const statusTone = (s: ClientStatut) =>
    s === 'actif' ? 'success' : s === 'prospect' ? 'info' : s === 'suspendu' ? 'warning' : 'neutral';

  const selectedEnts = selected ? entreprises.filter((e) => e.clientId === selected.id) : [];
  const selectedEvents = selected
    ? clientEvents.filter((ev) => ev.clientId === selected.id).sort((a, b) => b.date.localeCompare(a.date))
    : [];

  return (
    <div>
      <PageHeader
        title={t.clients.title}
        subtitle={t.clients.subtitle}
        actions={
          <>
            <button type="button" onClick={handleExport} className={btnSecondaryCls}>
              <Download className="w-4 h-4" />
              {t.exportCsv}
            </button>
            <button type="button" onClick={openCreate} className={btnPrimaryCls}>
              <Plus className="w-4 h-4" />
              {t.clients.newBtn}
            </button>
          </>
        }
      />

      <div className="mb-4 flex items-center justify-between gap-3 flex-wrap">
        <FilterTabs
          value={statutFilter}
          onChange={setStatutFilter}
          options={[
            { value: 'all', label: t.filterAll, count: clients.length },
            { value: 'actif', label: t.clientStatut.actif, count: clients.filter((c) => c.statut === 'actif').length },
            { value: 'prospect', label: t.clientStatut.prospect, count: clients.filter((c) => c.statut === 'prospect').length },
            { value: 'suspendu', label: t.clientStatut.suspendu, count: clients.filter((c) => c.statut === 'suspendu').length },
            { value: 'archive', label: t.clientStatut.archive, count: clients.filter((c) => c.statut === 'archive').length },
          ]}
        />
      </div>

      {filtered.length === 0 ? (
        <EmptyState
          title={t.noData}
          description={t.clients.emptyDesc}
          action={
            <button type="button" onClick={openCreate} className={btnPrimaryCls}>
              <Plus className="w-4 h-4" />
              {t.clients.newBtn}
            </button>
          }
        />
      ) : (
        <div className="bg-white border border-slate-200 rounded-lg overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="bg-slate-50 border-b border-slate-200 text-xs text-slate-600">
                <tr>
                  <th className="px-4 py-3 text-start font-semibold whitespace-nowrap">{t.clients.code}</th>
                  <th className="px-4 py-3 text-start font-semibold whitespace-nowrap">{t.clients.nom}</th>
                  <th className="px-4 py-3 text-start font-semibold whitespace-nowrap">{t.clients.type}</th>
                  <th className="px-4 py-3 text-start font-semibold whitespace-nowrap">{t.clients.wilaya}</th>
                  <th className="px-4 py-3 text-start font-semibold whitespace-nowrap">{t.clients.telephone}</th>
                  <th className="px-4 py-3 text-end font-semibold whitespace-nowrap">{t.nav.entreprises}</th>
                  <th className="px-4 py-3 text-start font-semibold whitespace-nowrap">{t.status}</th>
                  <th className="px-4 py-3 text-end font-semibold whitespace-nowrap">{t.actions}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filtered.map((c) => {
                  const entCount = entreprises.filter((e) => e.clientId === c.id).length;
                  return (
                    <tr key={c.id} className="hover:bg-slate-50/70 transition-colors">
                      <td className="px-4 py-3 font-mono tabular-nums text-xs text-slate-600 whitespace-nowrap">{c.code}</td>
                      <td className="px-4 py-3">
                        <div className="font-semibold text-slate-900">
                          {lang === 'ar' && c.nomAr ? c.nomAr : c.nom}
                        </div>
                        {c.representant && (
                          <div className="text-xs text-slate-500 mt-0.5">{c.representant}</div>
                        )}
                      </td>
                      <td className="px-4 py-3 text-xs text-slate-600 whitespace-nowrap">{t.clientType[c.type]}</td>
                      <td className="px-4 py-3 text-xs text-slate-600 whitespace-nowrap">{c.wilaya || '—'}</td>
                      <td className="px-4 py-3 font-mono tabular-nums text-xs text-slate-600 whitespace-nowrap" dir="ltr">{c.telephone || '—'}</td>
                      <td className="px-4 py-3 font-mono tabular-nums text-xs text-end text-slate-800">{entCount}</td>
                      <td className="px-4 py-3">
                        <StatusText label={t.clientStatut[c.statut]} tone={statusTone(c.statut)} />
                      </td>
                      <td className="px-4 py-3 text-end whitespace-nowrap">
                        <div className="inline-flex items-center gap-1">
                          <button type="button" onClick={() => setSelected(c)} className="p-1.5 rounded-lg text-slate-500 hover:bg-slate-100 hover:text-slate-900 cursor-pointer" title={t.view}>
                            <Eye className="w-4 h-4" />
                          </button>
                          <button type="button" onClick={() => openEdit(c)} className="p-1.5 rounded-lg text-slate-500 hover:bg-slate-100 hover:text-slate-900 cursor-pointer" title={t.edit}>
                            <Pencil className="w-4 h-4" />
                          </button>
                          {isManager && (
                            <button type="button" onClick={() => setDeleteTarget(c)} className="p-1.5 rounded-lg text-slate-400 hover:bg-red-50 hover:text-red-700 cursor-pointer" title={t.delete}>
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

      {/* Create / Edit Modal */}
      <Modal
        open={modalOpen}
        title={editing ? `${t.edit} — ${editing.nom}` : t.clients.newBtn}
        onClose={() => setModalOpen(false)}
        footer={
          <>
            <button type="button" onClick={() => setModalOpen(false)} className={btnSecondaryCls}>{t.cancel}</button>
            <button type="button" onClick={handleSave} disabled={saving || !form.nom.trim()} className={btnPrimaryCls}>
              {saving ? t.loading : t.save}
            </button>
          </>
        }
      >
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <Field label={t.clients.code} required>
            <input className={inputCls} value={form.code} onChange={(e) => setForm({ ...form, code: e.target.value })} />
          </Field>
          <Field label={t.clients.type} required>
            <select className={inputCls} value={form.type} onChange={(e) => setForm({ ...form, type: e.target.value as ClientType })}>
              <option value="morale">{t.clientType.morale}</option>
              <option value="physique">{t.clientType.physique}</option>
            </select>
          </Field>
          <Field label={t.clients.nom} required>
            <input className={inputCls} value={form.nom} onChange={(e) => setForm({ ...form, nom: e.target.value })} />
          </Field>
          <Field label={t.clients.nomAr}>
            <input className={inputCls} dir="rtl" value={form.nomAr} onChange={(e) => setForm({ ...form, nomAr: e.target.value })} />
          </Field>
          <Field label={t.clients.nomCommercial}>
            <input className={inputCls} value={form.nomCommercial} onChange={(e) => setForm({ ...form, nomCommercial: e.target.value })} />
          </Field>
          <Field label={t.clients.representant}>
            <input className={inputCls} value={form.representant} onChange={(e) => setForm({ ...form, representant: e.target.value })} />
          </Field>
          <Field label={t.clients.telephone}>
            <input className={inputCls} dir="ltr" value={form.telephone} onChange={(e) => setForm({ ...form, telephone: e.target.value })} />
          </Field>
          <Field label={t.clients.email}>
            <input type="email" dir="ltr" className={inputCls} value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} />
          </Field>
          <Field label={t.clients.wilaya}>
            <select className={inputCls} value={form.wilaya} onChange={(e) => setForm({ ...form, wilaya: e.target.value })}>
              {WILAYAS_DZ.map((w) => (
                <option key={w.code} value={w.fr}>{lang === 'ar' ? w.ar : w.fr}</option>
              ))}
            </select>
          </Field>
          <Field label={t.status}>
            <select className={inputCls} value={form.statut} onChange={(e) => setForm({ ...form, statut: e.target.value as ClientStatut })}>
              <option value="prospect">{t.clientStatut.prospect}</option>
              <option value="actif">{t.clientStatut.actif}</option>
              <option value="suspendu">{t.clientStatut.suspendu}</option>
              <option value="archive">{t.clientStatut.archive}</option>
            </select>
          </Field>
          <div className="sm:col-span-2">
            <Field label={t.clients.adresse}>
              <input className={inputCls} value={form.adresse} onChange={(e) => setForm({ ...form, adresse: e.target.value })} />
            </Field>
          </div>
          <div className="sm:col-span-2">
            <Field label={t.notes}>
              <textarea rows={2} className={inputCls} value={form.observations} onChange={(e) => setForm({ ...form, observations: e.target.value })} />
            </Field>
          </div>
        </div>
      </Modal>

      {/* Client Detail & Relationship Timeline Modal */}
      <Modal
        open={!!selected}
        title={selected ? `${selected.code} — ${lang === 'ar' && selected.nomAr ? selected.nomAr : selected.nom}` : ''}
        onClose={() => setSelected(null)}
        size="xl"
        footer={
          <button type="button" onClick={() => setSelected(null)} className={btnSecondaryCls}>{t.close}</button>
        }
      >
        {selected && (
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <div className="space-y-4">
              <div className="text-xs text-slate-500 space-y-1.5 border-b border-slate-100 pb-4">
                <div><span className="font-semibold text-slate-700">{t.clients.type}:</span> {t.clientType[selected.type]}</div>
                <div><span className="font-semibold text-slate-700">{t.clients.representant}:</span> {selected.representant || '—'}</div>
                <div><span className="font-semibold text-slate-700">{t.clients.telephone}:</span> <span className="font-mono" dir="ltr">{selected.telephone || '—'}</span></div>
                <div><span className="font-semibold text-slate-700">{t.clients.email}:</span> <span dir="ltr">{selected.email || '—'}</span></div>
                <div><span className="font-semibold text-slate-700">{t.clients.adresse}:</span> {selected.adresse || '—'} ({selected.wilaya || '—'})</div>
              </div>

              <div>
                <h3 className="text-xs font-bold text-slate-900 mb-2">{t.clients.linkedCompanies} ({selectedEnts.length})</h3>
                {selectedEnts.length === 0 ? (
                  <p className="text-xs text-slate-400">{t.noData}</p>
                ) : (
                  <div className="divide-y divide-slate-100 border border-slate-200 rounded-lg">
                    {selectedEnts.map((e) => (
                      <div key={e.id} className="px-3 py-2 flex items-center justify-between gap-2 text-xs">
                        <div>
                          <div className="font-semibold text-slate-900">
                            {lang === 'ar' && e.raisonSocialeAr ? e.raisonSocialeAr : e.raisonSociale}
                          </div>
                          <div className="text-slate-500 font-mono">{e.formeJuridique} · NIF: {e.nif || '—'}</div>
                        </div>
                        <StatusText label={t.regimeFiscal[e.regimeFiscal]} tone="accent" />
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>

            {/* Client relationship timeline */}
            <div className="space-y-4">
              <h3 className="text-xs font-bold text-slate-900">{t.clients.timeline}</h3>
              <div className="bg-slate-50 border border-slate-200 rounded-lg p-3 space-y-2">
                <div className="grid grid-cols-3 gap-2">
                  <select className={`${inputCls} py-1.5 text-xs`} value={eventType} onChange={(e) => setEventType(e.target.value as ClientEventType)}>
                    {(Object.keys(t.clientEventType) as ClientEventType[]).map((k) => (
                      <option key={k} value={k}>{t.clientEventType[k]}</option>
                    ))}
                  </select>
                  <input
                    className={`${inputCls} py-1.5 text-xs col-span-2`}
                    placeholder={t.clients.eventTitle}
                    value={eventTitle}
                    onChange={(e) => setEventTitle(e.target.value)}
                  />
                </div>
                <textarea
                  rows={2}
                  className={`${inputCls} py-1.5 text-xs`}
                  placeholder={t.clients.eventDetails}
                  value={eventDetails}
                  onChange={(e) => setEventDetails(e.target.value)}
                />
                <div className="flex justify-end">
                  <button
                    type="button"
                    onClick={handleAddEvent}
                    disabled={!eventTitle.trim()}
                    className={`${btnPrimaryCls} py-1.5 px-3 text-xs`}
                  >
                    <MessageSquarePlus className="w-3.5 h-3.5" />
                    {t.clients.addEvent}
                  </button>
                </div>
              </div>

              <div className="space-y-2 max-h-64 overflow-y-auto">
                {selectedEvents.length === 0 ? (
                  <p className="text-xs text-slate-400 text-center py-4">{t.clients.noEvents}</p>
                ) : (
                  selectedEvents.map((ev) => (
                    <div key={ev.id} className="border-b border-slate-100 pb-2.5">
                      <div className="flex items-center justify-between gap-2 text-xs">
                        <span className="font-semibold text-slate-900">{ev.titre}</span>
                        <span className="font-mono text-[11px] text-slate-400 whitespace-nowrap">{formatDate(ev.date, lang)}</span>
                      </div>
                      <div className="text-[11px] text-[#0e6b5e] mt-0.5">
                        {t.clientEventType[ev.type]} · {ev.auteurNom || '—'}
                      </div>
                      {ev.details && <p className="text-xs text-slate-600 mt-1">{ev.details}</p>}
                    </div>
                  ))
                )}
              </div>
            </div>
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
