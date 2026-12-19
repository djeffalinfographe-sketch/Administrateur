import { useMemo } from 'react';
import {
  ResponsiveContainer,
  PieChart,
  Pie,
  Cell,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
} from 'recharts';
import { Download } from 'lucide-react';
import { useApp } from '../context/AppContext';
import { PageHeader, btnSecondaryCls } from '../components/ui/Primitives';
import { exportToCSV, formatDZD } from '../lib/formatters';
import type { TacheStatut, RegimeFiscal } from '../types';

const COLORS = ['#0e6b5e', '#0f2330', '#d97706', '#dc2626', '#64748b', '#0284c7', '#15803d'];

export function RapportsModule() {
  const { t, lang, clients, entreprises, taches, factures, reglements } = useApp();

  const taskStatusData = useMemo(() => {
    const counts = new Map<TacheStatut, number>();
    taches.forEach((tk) => counts.set(tk.statut, (counts.get(tk.statut) || 0) + 1));
    return Array.from(counts.entries()).map(([k, v]) => ({ name: t.tacheStatut[k], value: v }));
  }, [taches, t]);

  const regimeData = useMemo(() => {
    const counts = new Map<RegimeFiscal, number>();
    entreprises.forEach((e) => counts.set(e.regimeFiscal, (counts.get(e.regimeFiscal) || 0) + 1));
    return Array.from(counts.entries()).map(([k, v]) => ({ name: t.regimeFiscal[k], value: v }));
  }, [entreprises, t]);

  const receivablesByClient = useMemo(() => {
    const map = new Map<string, number>();
    factures
      .filter((f) => f.type === 'facture' && ['emise', 'partielle'].includes(f.statut))
      .forEach((f) => {
        const rest = Math.max(0, f.totalTTC - f.montantPaye);
        if (rest > 0) map.set(f.clientId, (map.get(f.clientId) || 0) + rest);
      });
    return Array.from(map.entries())
      .map(([cid, amount]) => {
        const c = clients.find((x) => x.id === cid);
        return { name: c ? (lang === 'ar' && c.nomAr ? c.nomAr : c.nom) : cid, amount };
      })
      .sort((a, b) => b.amount - a.amount);
  }, [factures, clients, lang]);

  return (
    <div className="space-y-6">
      <PageHeader title={t.rapports.title} subtitle={t.rapports.subtitle} />

      {/* Export Bar */}
      <div className="bg-white border border-slate-200 rounded-lg p-4 flex flex-wrap gap-2">
        <button
          type="button"
          className={btnSecondaryCls}
          onClick={() =>
            exportToCSV(
              'clients.csv',
              [t.clients.code, t.clients.nom, t.clients.wilaya, t.clients.telephone, t.status],
              clients.map((c) => [c.code, c.nom, c.wilaya, c.telephone, t.clientStatut[c.statut]])
            )
          }
        >
          <Download className="w-4 h-4" />
          {t.rapports.exportClients}
        </button>
        <button
          type="button"
          className={btnSecondaryCls}
          onClick={() =>
            exportToCSV(
              'entreprises.csv',
              [t.entreprises.raisonSociale, t.entreprises.forme, 'NIF', 'NIS', 'RC', t.entreprises.regime, t.clients.wilaya],
              entreprises.map((e) => [e.raisonSociale, e.formeJuridique, e.nif, e.nis, e.rc, t.regimeFiscal[e.regimeFiscal], e.wilaya])
            )
          }
        >
          <Download className="w-4 h-4" />
          {t.rapports.exportEntreprises}
        </button>
        <button
          type="button"
          className={btnSecondaryCls}
          onClick={() =>
            exportToCSV(
              'travaux.csv',
              [t.reference, t.travaux.titre, t.travaux.typeTravail, t.period, t.travaux.dateLimite, t.status],
              taches.map((tk) => [tk.reference, tk.titre, tk.typeTravail, tk.periode, tk.dateLimite, t.tacheStatut[tk.statut]])
            )
          }
        >
          <Download className="w-4 h-4" />
          {t.rapports.exportTravaux}
        </button>
        <button
          type="button"
          className={btnSecondaryCls}
          onClick={() =>
            exportToCSV(
              'factures.csv',
              [t.facturation.numero, t.facturation.dateEmission, t.facturation.totalHT, t.facturation.tva, t.facturation.totalTTC, t.facturation.paye, t.status],
              factures.map((f) => [f.numero, f.dateEmission, f.totalHT, f.totalTVA, f.totalTTC, f.montantPaye, t.factureStatut[f.statut]])
            )
          }
        >
          <Download className="w-4 h-4" />
          {t.rapports.exportFactures}
        </button>
        <button
          type="button"
          className={btnSecondaryCls}
          onClick={() =>
            exportToCSV(
              'reglements.csv',
              [t.reference, t.date, t.tresorerie.mode, t.amount],
              reglements.map((r) => [r.reference, r.date, t.modePaiement[r.mode], r.montant])
            )
          }
        >
          <Download className="w-4 h-4" />
          {t.rapports.exportReglements}
        </button>
      </div>

      {/* Charts */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <section className="bg-white border border-slate-200 rounded-lg p-5">
          <h2 className="text-sm font-bold text-slate-900 mb-4">{t.rapports.tasksByStatus}</h2>
          {taskStatusData.length === 0 ? (
            <div className="h-56 flex items-center justify-center text-xs text-slate-400">{t.noData}</div>
          ) : (
            <div className="h-56" dir="ltr">
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie data={taskStatusData} dataKey="value" nameKey="name" cx="50%" cy="50%" outerRadius={80} label>
                    {taskStatusData.map((_, i) => <Cell key={i} fill={COLORS[i % COLORS.length]} />)}
                  </Pie>
                  <Tooltip />
                </PieChart>
              </ResponsiveContainer>
            </div>
          )}
        </section>

        <section className="bg-white border border-slate-200 rounded-lg p-5">
          <h2 className="text-sm font-bold text-slate-900 mb-4">{t.rapports.companiesByRegime}</h2>
          {regimeData.length === 0 ? (
            <div className="h-56 flex items-center justify-center text-xs text-slate-400">{t.noData}</div>
          ) : (
            <div className="h-56" dir="ltr">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={regimeData}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" vertical={false} />
                  <XAxis dataKey="name" tick={{ fontSize: 11, fill: '#475569' }} axisLine={false} tickLine={false} />
                  <YAxis allowDecimals={false} tick={{ fontSize: 11, fill: '#64748b' }} axisLine={false} tickLine={false} />
                  <Tooltip />
                  <Bar dataKey="value" fill="#0f2330" radius={[4, 4, 0, 0]} barSize={38} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          )}
        </section>
      </div>

      {/* Receivables table */}
      <section className="bg-white border border-slate-200 rounded-lg overflow-hidden">
        <div className="px-4 py-3 border-b border-slate-200 text-sm font-bold text-slate-900">
          {t.rapports.receivablesByClient}
        </div>
        <div className="divide-y divide-slate-100">
          {receivablesByClient.length === 0 ? (
            <div className="px-4 py-8 text-center text-xs text-slate-400">{t.noData}</div>
          ) : (
            receivablesByClient.map((row) => (
              <div key={row.name} className="px-4 py-3 flex items-center justify-between text-xs">
                <span className="font-semibold text-slate-800">{row.name}</span>
                <span className="font-mono tabular-nums font-bold text-amber-700">{formatDZD(row.amount, lang)}</span>
              </div>
            ))
          )}
        </div>
      </section>
    </div>
  );
}
