import { useMemo, useState } from 'react';
import { ChevronLeft, ChevronRight, Plus, Check, Trash2 } from 'lucide-react';
import { useApp } from '../context/AppContext';
import { PageHeader, Modal, Field, StatusText, inputCls, btnPrimaryCls, btnSecondaryCls } from '../components/ui/Primitives';
import { saveAgendaEvent, removeAgendaEvent } from '../lib/dataService';
import { todayISO, formatDate } from '../lib/formatters';
import type { AgendaEvent } from '../types';

export function AgendaModule() {
  const { t, lang, actor, notify, agenda, taches, clients, entreprises } = useApp();
  const now = new Date();
  const [viewYear, setViewYear] = useState(now.getFullYear());
  const [viewMonth, setViewMonth] = useState(now.getMonth()); // 0..11
  const [selectedDay, setSelectedDay] = useState(todayISO());
  const [modalOpen, setModalOpen] = useState(false);
  const [form, setForm] = useState({
    titre: '',
    type: 'rdv' as AgendaEvent['type'],
    date: todayISO(),
    heure: '10:00',
    clientId: '',
    entrepriseId: '',
    description: '',
  });

  const calendarCells = useMemo(() => {
    const firstDay = new Date(viewYear, viewMonth, 1);
    const startDow = firstDay.getDay(); // 0=Sun
    const daysInMonth = new Date(viewYear, viewMonth + 1, 0).getDate();
    const cells: { dateStr: string; day: number; inMonth: boolean }[] = [];
    for (let i = 0; i < startDow; i++) {
      cells.push({ dateStr: '', day: 0, inMonth: false });
    }
    for (let d = 1; d <= daysInMonth; d++) {
      const dateStr = `${viewYear}-${String(viewMonth + 1).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
      cells.push({ dateStr, day: d, inMonth: true });
    }
    return cells;
  }, [viewYear, viewMonth]);

  const monthLabel = useMemo(
    () =>
      new Intl.DateTimeFormat(lang === 'ar' ? 'ar-DZ' : 'fr-FR', {
        month: 'long',
        year: 'numeric',
      }).format(new Date(viewYear, viewMonth, 1)),
    [viewYear, viewMonth, lang]
  );

  const dayNames =
    lang === 'ar'
      ? ['أحد', 'إثنين', 'ثلاثاء', 'أربعاء', 'خميس', 'جمعة', 'سبت']
      : ['Dim', 'Lun', 'Mar', 'Mer', 'Jeu', 'Ven', 'Sam'];

  const itemsByDate = useMemo(() => {
    const m = new Map<string, { kind: 'event' | 'task'; title: string; raw?: AgendaEvent }[]>();
    agenda.forEach((ev) => {
      const list = m.get(ev.date) || [];
      list.push({ kind: 'event', title: ev.titre, raw: ev });
      m.set(ev.date, list);
    });
    taches
      .filter((tk) => tk.statut !== 'validee' && tk.statut !== 'annulee')
      .forEach((tk) => {
        const list = m.get(tk.dateLimite) || [];
        list.push({ kind: 'task', title: `${tk.typeTravail} · ${tk.titre}` });
        m.set(tk.dateLimite, list);
      });
    return m;
  }, [agenda, taches]);

  const prevMonth = () => {
    if (viewMonth === 0) {
      setViewYear((y) => y - 1);
      setViewMonth(11);
    } else setViewMonth((m) => m - 1);
  };
  const nextMonth = () => {
    if (viewMonth === 11) {
      setViewYear((y) => y + 1);
      setViewMonth(0);
    } else setViewMonth((m) => m + 1);
  };

  const handleSave = async () => {
    if (!actor || !form.titre.trim()) return;
    try {
      await saveAgendaEvent(actor, {
        ...form,
        collaborateurId: actor.uid,
        collaborateurNom: actor.name,
        statut: 'planifie',
      });
      notify(t.savedSuccess);
      setModalOpen(false);
    } catch {
      notify(t.errorGeneric, 'error');
    }
  };

  const selectedItems = itemsByDate.get(selectedDay) || [];

  return (
    <div>
      <PageHeader
        title={t.agenda.title}
        subtitle={t.agenda.subtitle}
        actions={
          <button
            type="button"
            onClick={() => {
              setForm({ titre: '', type: 'rdv', date: selectedDay, heure: '10:00', clientId: '', entrepriseId: '', description: '' });
              setModalOpen(true);
            }}
            className={btnPrimaryCls}
          >
            <Plus className="w-4 h-4" />
            {t.agenda.newBtn}
          </button>
        }
      />

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        <div className="lg:col-span-2 bg-white border border-slate-200 rounded-lg p-4">
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-sm font-bold text-slate-900 capitalize">{monthLabel}</h2>
            <div className="flex items-center gap-1">
              <button type="button" onClick={() => { setViewYear(now.getFullYear()); setViewMonth(now.getMonth()); setSelectedDay(todayISO()); }} className="text-xs font-semibold text-[#0e6b5e] px-2.5 py-1 hover:bg-slate-100 rounded-md cursor-pointer">
                {t.agenda.today}
              </button>
              <button type="button" onClick={prevMonth} className="p-1.5 rounded-md hover:bg-slate-100 text-slate-600 cursor-pointer" aria-label="Previous">
                <ChevronLeft className="w-4 h-4" />
              </button>
              <button type="button" onClick={nextMonth} className="p-1.5 rounded-md hover:bg-slate-100 text-slate-600 cursor-pointer" aria-label="Next">
                <ChevronRight className="w-4 h-4" />
              </button>
            </div>
          </div>

          <div className="grid grid-cols-7 gap-1 mb-1">
            {dayNames.map((dn) => (
              <div key={dn} className="text-center text-[11px] font-semibold text-slate-400 py-1">
                {dn}
              </div>
            ))}
          </div>
          <div className="grid grid-cols-7 gap-1">
            {calendarCells.map((cell, idx) => {
              if (!cell.inMonth) return <div key={idx} className="h-16" />;
              const count = (itemsByDate.get(cell.dateStr) || []).length;
              const isToday = cell.dateStr === todayISO();
              const isSel = cell.dateStr === selectedDay;
              return (
                <button
                  key={cell.dateStr}
                  type="button"
                  onClick={() => setSelectedDay(cell.dateStr)}
                  className={`h-16 rounded-lg border p-1.5 flex flex-col justify-between text-start transition-colors cursor-pointer ${
                    isSel
                      ? 'border-[#0e6b5e] bg-[#0e6b5e]/5'
                      : 'border-slate-100 hover:border-slate-300 bg-white'
                  }`}
                >
                  <span className={`text-xs font-mono tabular-nums ${isToday ? 'font-bold text-[#0e6b5e]' : 'text-slate-700'}`}>
                    {cell.day}
                  </span>
                  {count > 0 && (
                    <span className="text-[10px] font-mono font-semibold text-slate-600">
                      {count}
                    </span>
                  )}
                </button>
              );
            })}
          </div>
        </div>

        <aside className="bg-white border border-slate-200 rounded-lg p-4">
          <div className="text-xs font-bold text-slate-900 mb-3 pb-2 border-b border-slate-100">
            {t.agenda.selectedDay} — <span className="font-mono text-[#0e6b5e]">{formatDate(selectedDay, lang)}</span>
          </div>
          {selectedItems.length === 0 ? (
            <p className="text-xs text-slate-400 py-6 text-center">{t.agenda.noEventsDay}</p>
          ) : (
            <div className="space-y-3">
              {selectedItems.map((it, idx) => (
                <div key={idx} className="border-b border-slate-100 pb-2.5 flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <div className="text-xs font-semibold text-slate-900">{it.title}</div>
                    <div className="text-[11px] text-slate-500 mt-0.5">
                      {it.kind === 'task' ? t.nav.travaux : it.raw ? `${t.agendaType[it.raw.type]}${it.raw.heure ? ` · ${it.raw.heure}` : ''}` : ''}
                    </div>
                    {it.raw?.description && <p className="text-[11px] text-slate-500 mt-1">{it.raw.description}</p>}
                  </div>
                  {it.raw && (
                    <div className="flex items-center gap-1 shrink-0">
                      {it.raw.statut === 'planifie' ? (
                        <button
                          type="button"
                          onClick={() => actor && saveAgendaEvent(actor, { ...it.raw!, statut: 'termine' }, it.raw!.id).then(() => notify(t.savedSuccess))}
                          className="p-1 text-emerald-700 hover:bg-emerald-50 rounded cursor-pointer"
                          title={t.agenda.markDone}
                        >
                          <Check className="w-3.5 h-3.5" />
                        </button>
                      ) : (
                        <StatusText label={it.raw.statut} tone="success" />
                      )}
                      <button
                        type="button"
                        onClick={() => removeAgendaEvent(it.raw!.id).then(() => notify(t.deletedSuccess))}
                        className="p-1 text-slate-400 hover:text-red-700 rounded cursor-pointer"
                        title={t.delete}
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  )}
                </div>
              ))}
            </div>
          )}
        </aside>
      </div>

      <Modal
        open={modalOpen}
        title={t.agenda.newBtn}
        onClose={() => setModalOpen(false)}
        footer={
          <>
            <button type="button" onClick={() => setModalOpen(false)} className={btnSecondaryCls}>{t.cancel}</button>
            <button type="button" onClick={handleSave} disabled={!form.titre.trim()} className={btnPrimaryCls}>{t.save}</button>
          </>
        }
      >
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div className="sm:col-span-2">
            <Field label={t.clients.eventTitle} required>
              <input className={inputCls} value={form.titre} onChange={(e) => setForm({ ...form, titre: e.target.value })} />
            </Field>
          </div>
          <Field label={t.travaux.typeTravail}>
            <select className={inputCls} value={form.type} onChange={(e) => setForm({ ...form, type: e.target.value as AgendaEvent['type'] })}>
              {(Object.keys(t.agendaType) as AgendaEvent['type'][]).map((k) => <option key={k} value={k}>{t.agendaType[k]}</option>)}
            </select>
          </Field>
          <Field label={t.agenda.heure}>
            <input type="time" className={`${inputCls} font-mono`} value={form.heure} onChange={(e) => setForm({ ...form, heure: e.target.value })} />
          </Field>
          <Field label={t.date}>
            <input type="date" className={inputCls} value={form.date} onChange={(e) => setForm({ ...form, date: e.target.value })} />
          </Field>
          <Field label={t.facturation.client}>
            <select className={inputCls} value={form.clientId} onChange={(e) => setForm({ ...form, clientId: e.target.value })}>
              <option value="">—</option>
              {clients.map((c) => <option key={c.id} value={c.id}>{c.nom}</option>)}
            </select>
          </Field>
          <div className="sm:col-span-2">
            <Field label={t.dossiers.entreprise}>
              <select className={inputCls} value={form.entrepriseId} onChange={(e) => setForm({ ...form, entrepriseId: e.target.value })}>
                <option value="">—</option>
                {entreprises.map((e) => <option key={e.id} value={e.id}>{e.raisonSociale}</option>)}
              </select>
            </Field>
          </div>
          <div className="sm:col-span-2">
            <Field label={t.notes}>
              <textarea rows={2} className={inputCls} value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} />
            </Field>
          </div>
        </div>
      </Modal>
    </div>
  );
}
