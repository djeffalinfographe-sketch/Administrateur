import { useMemo, useState } from 'react';
import { Plus, Download, BellRing } from 'lucide-react';
import { useApp } from '../context/AppContext';
import {
  PageHeader,
  StatTile,
  StatusText,
  Modal,
  Field,
  inputCls,
  btnPrimaryCls,
  btnSecondaryCls,
} from '../components/ui/Primitives';
import { recordReglement, addClientEvent } from '../lib/dataService';
import { formatDZD, formatDate, todayISO, daysUntil, exportToCSV } from '../lib/formatters';
import type { ModePaiement, AffectationReglement } from '../types';

export function TresorerieModule() {
  const {
    t,
    lang,
    actor,
    notify,
    clients,
    entreprises,
    factures,
    reglements,
  } = useApp();

  const [modalOpen, setModalOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const [clientId, setClientId] = useState('');
  const [date, setDate] = useState(todayISO());
  const [montant, setMontant] = useState(0);
  const [mode, setMode] = useState<ModePaiement>('virement');
  const [refPay, setRefPay] = useState('');
  const [estAvance, setEstAvance] = useState(false);
  const [notes, setNotes] = useState('');
  const [allocMap, setAllocMap] = useState<Record<string, number>>({});

  const clientMap = useMemo(() => {
    const m = new Map<string, string>();
    clients.forEach((c) => m.set(c.id, lang === 'ar' && c.nomAr ? c.nomAr : c.nom));
    return m;
  }, [clients, lang]);

  const entMap = useMemo(() => {
    const m = new Map<string, string>();
    entreprises.forEach((e) => m.set(e.id, lang === 'ar' && e.raisonSocialeAr ? e.raisonSocialeAr : e.raisonSociale));
    return m;
  }, [entreprises, lang]);

  const unpaidInvoices = useMemo(
    () =>
      factures
        .filter((f) => f.type === 'facture' && ['emise', 'partielle'].includes(f.statut))
        .sort((a, b) => a.dateEcheance.localeCompare(b.dateEcheance)),
    [factures]
  );

  const stats = useMemo(() => {
    const collected = reglements.reduce((s, r) => s + r.montant, 0);
    const receivables = unpaidInvoices.reduce((s, f) => s + Math.max(0, f.totalTTC - f.montantPaye), 0);
    const overdue = unpaidInvoices
      .filter((f) => daysUntil(f.dateEcheance) < 0)
      .reduce((s, f) => s + Math.max(0, f.totalTTC - f.montantPaye), 0);
    const advances = reglements.filter((r) => r.estAvance).reduce((s, r) => s + r.montant, 0);
    return { collected, receivables, overdue, advances };
  }, [reglements, unpaidInvoices]);

  const clientUnpaid = unpaidInvoices.filter((f) => f.clientId === clientId);

  const openModal = (presetClient?: string, presetInvoiceId?: string, presetRest?: number) => {
    const cid = presetClient || unpaidInvoices[0]?.clientId || clients[0]?.id || '';
    setClientId(cid);
    setDate(todayISO());
    setMontant(presetRest || 0);
    setMode('virement');
    setRefPay('');
    setEstAvance(false);
    setNotes('');
    setAllocMap(presetInvoiceId && presetRest ? { [presetInvoiceId]: presetRest } : {});
    setModalOpen(true);
  };

  const handleSave = async () => {
    if (!actor || !clientId || montant <= 0) return;
    const affectations: AffectationReglement[] = estAvance
      ? []
      : clientUnpaid
          .filter((f) => (allocMap[f.id] || 0) > 0)
          .map((f) => ({
            factureId: f.id,
            numero: f.numero,
            montant: Math.min(allocMap[f.id] || 0, Math.max(0, f.totalTTC - f.montantPaye)),
          }));
    const firstEnt = affectations.length > 0
      ? factures.find((f) => f.id === affectations[0].factureId)?.entrepriseId
      : entreprises.find((e) => e.clientId === clientId)?.id;

    setSaving(true);
    try {
      await recordReglement(
        actor,
        {
          reference: `REG-${todayISO().slice(0, 4)}-${String(reglements.length + 1).padStart(3, '0')}`,
          clientId,
          entrepriseId: firstEnt,
          date,
          montant,
          mode,
          referencePaiement: refPay,
          estAvance,
          affectations,
          notes,
        },
        factures
      );
      notify(t.savedSuccess);
      setModalOpen(false);
    } catch {
      notify(t.errorGeneric, 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleRemind = async (cid: string, numero: string, reste: number) => {
    if (!actor) return;
    try {
      await addClientEvent(actor, {
        clientId: cid,
        type: 'relance',
        titre: `Relance impayé — ${numero}`,
        details: `Reste à payer : ${formatDZD(reste, lang)}`,
        date: todayISO(),
      });
      notify(t.tresorerie.reminderLogged);
    } catch {
      notify(t.errorGeneric, 'error');
    }
  };

  const handleExport = () => {
    exportToCSV(
      'reglements_cabinet.csv',
      [t.reference, t.date, t.facturation.client, t.tresorerie.mode, t.tresorerie.refPaiement, t.amount, t.notes],
      reglements.map((r) => [r.reference, r.date, clientMap.get(r.clientId) || '', t.modePaiement[r.mode], r.referencePaiement, r.montant, r.notes])
    );
  };

  return (
    <div>
      <PageHeader
        title={t.tresorerie.title}
        subtitle={t.tresorerie.subtitle}
        actions={
          <>
            <button type="button" onClick={handleExport} className={btnSecondaryCls}>
              <Download className="w-4 h-4" />
              {t.exportCsv}
            </button>
            <button type="button" onClick={() => openModal()} disabled={clients.length === 0} className={btnPrimaryCls}>
              <Plus className="w-4 h-4" />
              {t.tresorerie.newBtn}
            </button>
          </>
        }
      />

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 mb-6">
        <StatTile label={t.tresorerie.totalCollected} value={formatDZD(stats.collected, lang)} tone="accent" />
        <StatTile label={t.tresorerie.totalReceivables} value={formatDZD(stats.receivables, lang)} tone="warning" />
        <StatTile label={t.tresorerie.overdueReceivables} value={formatDZD(stats.overdue, lang)} tone={stats.overdue > 0 ? 'danger' : 'neutral'} />
        <StatTile label={t.tresorerie.advancesTotal} value={formatDZD(stats.advances, lang)} />
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        {/* Unpaid invoices */}
        <section className="bg-white border border-slate-200 rounded-lg overflow-hidden">
          <div className="px-4 py-3 border-b border-slate-200 text-sm font-bold text-slate-900">
            {t.tresorerie.unpaidInvoices} ({unpaidInvoices.length})
          </div>
          <div className="divide-y divide-slate-100">
            {unpaidInvoices.length === 0 ? (
              <div className="px-4 py-10 text-center text-xs text-slate-400">{t.noData}</div>
            ) : (
              unpaidInvoices.map((f) => {
                const reste = Math.max(0, f.totalTTC - f.montantPaye);
                const overdue = daysUntil(f.dateEcheance) < 0;
                return (
                  <div key={f.id} className="px-4 py-3 flex items-center justify-between gap-3">
                    <div className="min-w-0">
                      <div className="text-xs font-bold text-slate-900 truncate">
                        <span className="font-mono me-2">{f.numero}</span>
                        {entMap.get(f.entrepriseId) || '—'}
                      </div>
                      <div className="text-[11px] text-slate-500 mt-0.5">
                        {t.facturation.dateEcheance}: <span className={`font-mono ${overdue ? 'text-red-700 font-semibold' : ''}`}>{formatDate(f.dateEcheance, lang)}</span>
                      </div>
                    </div>
                    <div className="text-end shrink-0 flex items-center gap-2">
                      <div>
                        <div className="text-xs font-mono tabular-nums font-bold text-amber-700">{formatDZD(reste, lang)}</div>
                        <StatusText label={t.factureStatut[f.statut]} tone={overdue ? 'danger' : 'warning'} />
                      </div>
                      <button
                        type="button"
                        onClick={() => openModal(f.clientId, f.id, reste)}
                        className="text-xs font-semibold text-[#0e6b5e] hover:underline cursor-pointer"
                      >
                        +
                      </button>
                      <button
                        type="button"
                        onClick={() => handleRemind(f.clientId, f.numero, reste)}
                        title={t.tresorerie.remindBtn}
                        className="p-1.5 rounded-lg text-slate-400 hover:bg-slate-100 hover:text-slate-700 cursor-pointer"
                      >
                        <BellRing className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </section>

        {/* Payment history */}
        <section className="bg-white border border-slate-200 rounded-lg overflow-hidden">
          <div className="px-4 py-3 border-b border-slate-200 text-sm font-bold text-slate-900">
            {t.tresorerie.paymentHistory} ({reglements.length})
          </div>
          <div className="divide-y divide-slate-100">
            {reglements.length === 0 ? (
              <div className="px-4 py-10 text-center text-xs text-slate-400">{t.noData}</div>
            ) : (
              reglements
                .slice()
                .sort((a, b) => b.date.localeCompare(a.date))
                .map((r) => (
                  <div key={r.id} className="px-4 py-3 flex items-center justify-between gap-3">
                    <div className="min-w-0">
                      <div className="text-xs font-bold text-slate-900 truncate">
                        <span className="font-mono me-2">{r.reference}</span>
                        {clientMap.get(r.clientId) || '—'}
                      </div>
                      <div className="text-[11px] text-slate-500 mt-0.5">
                        {formatDate(r.date, lang)} · {t.modePaiement[r.mode]}
                        {r.referencePaiement ? ` · ${r.referencePaiement}` : ''}
                      </div>
                    </div>
                    <div className="text-end shrink-0">
                      <div className="text-xs font-mono tabular-nums font-bold text-emerald-700">
                        {formatDZD(r.montant, lang)}
                      </div>
                      {r.estAvance && <div className="text-[11px] text-sky-700 font-semibold">{lang === 'ar' ? 'تسبيق' : 'Avance'}</div>}
                    </div>
                  </div>
                ))
            )}
          </div>
        </section>
      </div>

      {/* Record Payment Modal */}
      <Modal
        open={modalOpen}
        title={t.tresorerie.newBtn}
        onClose={() => setModalOpen(false)}
        footer={
          <>
            <button type="button" onClick={() => setModalOpen(false)} className={btnSecondaryCls}>{t.cancel}</button>
            <button type="button" onClick={handleSave} disabled={saving || montant <= 0 || !clientId} className={btnPrimaryCls}>
              {saving ? t.loading : t.save}
            </button>
          </>
        }
      >
        <div className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <Field label={t.facturation.client} required>
              <select className={inputCls} value={clientId} onChange={(e) => { setClientId(e.target.value); setAllocMap({}); }}>
                {clients.map((c) => <option key={c.id} value={c.id}>{lang === 'ar' && c.nomAr ? c.nomAr : c.nom}</option>)}
              </select>
            </Field>
            <Field label={t.date} required>
              <input type="date" className={inputCls} value={date} onChange={(e) => setDate(e.target.value)} />
            </Field>
            <Field label={`${t.amount} (DA)`} required>
              <input type="number" min={0} className={`${inputCls} font-mono`} value={montant} onChange={(e) => setMontant(Number(e.target.value) || 0)} />
            </Field>
            <Field label={t.tresorerie.mode}>
              <select className={inputCls} value={mode} onChange={(e) => setMode(e.target.value as ModePaiement)}>
                {(Object.keys(t.modePaiement) as ModePaiement[]).map((k) => <option key={k} value={k}>{t.modePaiement[k]}</option>)}
              </select>
            </Field>
            <Field label={t.tresorerie.refPaiement}>
              <input className={`${inputCls} font-mono`} value={refPay} onChange={(e) => setRefPay(e.target.value)} />
            </Field>
            <label className="inline-flex items-center gap-2 text-xs text-slate-700 pt-6 cursor-pointer">
              <input type="checkbox" checked={estAvance} onChange={(e) => setEstAvance(e.target.checked)} />
              <span>{t.tresorerie.estAvance}</span>
            </label>
          </div>

          {!estAvance && clientUnpaid.length > 0 && (
            <div className="border-t border-slate-100 pt-4">
              <div className="text-xs font-bold text-slate-700 mb-2">{t.tresorerie.allocateInvoices}</div>
              <div className="space-y-2">
                {clientUnpaid.map((f) => {
                  const reste = Math.max(0, f.totalTTC - f.montantPaye);
                  return (
                    <div key={f.id} className="flex items-center justify-between gap-3 text-xs">
                      <div>
                        <span className="font-mono font-semibold text-slate-800">{f.numero}</span>
                        <span className="text-slate-500 ms-2">({t.facturation.reste}: {formatDZD(reste, lang)})</span>
                      </div>
                      <input
                        type="number"
                        min={0}
                        max={reste}
                        className={`${inputCls} w-36 py-1 font-mono text-xs`}
                        value={allocMap[f.id] || ''}
                        onChange={(e) => {
                          const v = Number(e.target.value) || 0;
                          setAllocMap((prev) => ({ ...prev, [f.id]: v }));
                        }}
                      />
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          <Field label={t.notes}>
            <textarea rows={2} className={inputCls} value={notes} onChange={(e) => setNotes(e.target.value)} />
          </Field>
        </div>
      </Modal>
    </div>
  );
}
