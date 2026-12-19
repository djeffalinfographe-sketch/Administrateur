import { useState, useEffect } from 'react';
import { Download, Database, Plus } from 'lucide-react';
import { useApp } from '../context/AppContext';
import {
  PageHeader,
  FilterTabs,
  Field,
  StatusText,
  Modal,
  inputCls,
  btnPrimaryCls,
  btnSecondaryCls,
} from '../components/ui/Primitives';
import {
  saveSettings,
  saveExercice,
  saveModeleTache,
  seedDemoData,
} from '../lib/dataService';
import { exportToJSON, formatTimestamp } from '../lib/formatters';
import type { ModeleTache, CategorieTravail } from '../types';

export function AdministrationModule() {
  const {
    t,
    lang,
    actor,
    isAdmin,
    isManager,
    notify,
    settings,
    exercices,
    modelesTaches,
    auditLogs,
    clients,
    entreprises,
    dossiers,
    contrats,
    taches,
    piecesAttendues,
    factures,
    reglements,
    agenda,
  } = useApp();

  const [tab, setTab] = useState<'settings' | 'exercices' | 'templates' | 'audit' | 'backup'>('settings');
  const [form, setForm] = useState(settings);
  const [saving, setSaving] = useState(false);
  const [seeding, setSeeding] = useState(false);
  const [exoYear, setExoYear] = useState(String(new Date().getFullYear() + 1));
  const [tplModal, setTplModal] = useState(false);
  const [tplForm, setTplForm] = useState({
    code: '',
    titreFr: '',
    titreAr: '',
    typeTravail: 'G50' as ModeleTache['typeTravail'],
    categorie: 'fiscal' as CategorieTravail,
    periodicite: 'mensuelle' as ModeleTache['periodicite'],
    jourEcheance: 20,
    regimeApplicable: 'tous' as NonNullable<ModeleTache['regimeApplicable']>,
    actif: true,
  });

  useEffect(() => {
    setForm(settings);
  }, [settings]);

  const handleSaveSettings = async () => {
    if (!actor || !isAdmin) return;
    setSaving(true);
    try {
      await saveSettings(actor, form);
      notify(t.savedSuccess);
    } catch {
      notify(t.errorGeneric, 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleAddExercice = async () => {
    if (!actor || !isManager || !/^\d{4}$/.test(exoYear)) return;
    try {
      await saveExercice(actor, {
        annee: exoYear,
        dateDebut: `${exoYear}-01-01`,
        dateFin: `${exoYear}-12-31`,
        statut: 'ouvert',
      });
      notify(t.savedSuccess);
    } catch {
      notify(t.errorGeneric, 'error');
    }
  };

  const handleSaveTemplate = async () => {
    if (!actor || !isManager || !tplForm.code.trim() || !tplForm.titreFr.trim()) return;
    try {
      await saveModeleTache(actor, {
        ...tplForm,
        titreAr: tplForm.titreAr.trim() || tplForm.titreFr.trim(),
      });
      notify(t.savedSuccess);
      setTplModal(false);
    } catch {
      notify(t.errorGeneric, 'error');
    }
  };

  const handleBackup = () => {
    exportToJSON(`backup_cabinet_${new Date().toISOString().slice(0, 10)}.json`, {
      exportedAt: new Date().toISOString(),
      settings,
      exercices,
      modelesTaches,
      clients,
      entreprises,
      dossiers,
      contrats,
      taches,
      piecesAttendues,
      factures,
      reglements,
      agenda,
    });
  };

  const handleSeed = async () => {
    if (!actor || !isAdmin) return;
    setSeeding(true);
    try {
      await seedDemoData(actor);
      notify(t.savedSuccess);
    } catch {
      notify(t.errorGeneric, 'error');
    } finally {
      setSeeding(false);
    }
  };

  return (
    <div className="space-y-6">
      <PageHeader title={t.admin.title} subtitle={t.admin.subtitle} />

      <FilterTabs
        value={tab}
        onChange={setTab}
        options={[
          { value: 'settings', label: t.admin.tabSettings },
          { value: 'exercices', label: t.admin.tabExercices, count: exercices.length },
          { value: 'templates', label: t.admin.tabTemplates, count: modelesTaches.length },
          { value: 'audit', label: t.admin.tabAudit, count: auditLogs.length },
          { value: 'backup', label: t.admin.tabBackup },
        ]}
      />

      {tab === 'settings' && (
        <div className="bg-white border border-slate-200 rounded-lg p-6 max-w-3xl space-y-5">
          {!isAdmin && <div className="text-xs text-amber-700">{t.adminOnly}</div>}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <Field label={t.admin.nomFr}><input disabled={!isAdmin} className={inputCls} value={form.nomFr} onChange={(e) => setForm({ ...form, nomFr: e.target.value })} /></Field>
            <Field label={t.admin.nomAr}><input disabled={!isAdmin} dir="rtl" className={inputCls} value={form.nomAr} onChange={(e) => setForm({ ...form, nomAr: e.target.value })} /></Field>
            <Field label={t.admin.adresseFr}><input disabled={!isAdmin} className={inputCls} value={form.adresseFr || ''} onChange={(e) => setForm({ ...form, adresseFr: e.target.value })} /></Field>
            <Field label={t.admin.adresseAr}><input disabled={!isAdmin} dir="rtl" className={inputCls} value={form.adresseAr || ''} onChange={(e) => setForm({ ...form, adresseAr: e.target.value })} /></Field>
            <Field label={t.clients.telephone}><input disabled={!isAdmin} className={`${inputCls} font-mono`} value={form.telephone || ''} onChange={(e) => setForm({ ...form, telephone: e.target.value })} /></Field>
            <Field label={t.clients.email}><input disabled={!isAdmin} className={inputCls} value={form.email || ''} onChange={(e) => setForm({ ...form, email: e.target.value })} /></Field>
            <Field label="NIF"><input disabled={!isAdmin} className={`${inputCls} font-mono`} value={form.nif || ''} onChange={(e) => setForm({ ...form, nif: e.target.value })} /></Field>
            <Field label="NIS"><input disabled={!isAdmin} className={`${inputCls} font-mono`} value={form.nis || ''} onChange={(e) => setForm({ ...form, nis: e.target.value })} /></Field>
            <Field label="RC"><input disabled={!isAdmin} className={`${inputCls} font-mono`} value={form.rc || ''} onChange={(e) => setForm({ ...form, rc: e.target.value })} /></Field>
            <Field label="AI"><input disabled={!isAdmin} className={`${inputCls} font-mono`} value={form.ai || ''} onChange={(e) => setForm({ ...form, ai: e.target.value })} /></Field>
            <Field label={t.admin.tvaDefaut}><input disabled={!isAdmin} type="number" className={`${inputCls} font-mono`} value={form.tvaDefaut} onChange={(e) => setForm({ ...form, tvaDefaut: Number(e.target.value) || 0 })} /></Field>
            <Field label={t.admin.exerciceActif}><input disabled={!isAdmin} className={`${inputCls} font-mono`} value={form.exerciceActif} onChange={(e) => setForm({ ...form, exerciceActif: e.target.value })} /></Field>
            <Field label={t.admin.prefixeFacture}><input disabled={!isAdmin} className={`${inputCls} font-mono`} value={form.prefixeFacture} onChange={(e) => setForm({ ...form, prefixeFacture: e.target.value })} /></Field>
            <Field label={t.admin.prochainNum}><input disabled={!isAdmin} type="number" min={1} className={`${inputCls} font-mono`} value={form.prochainNumFacture} onChange={(e) => setForm({ ...form, prochainNumFacture: Number(e.target.value) || 1 })} /></Field>
            <div className="sm:col-span-2">
              <Field label={t.admin.rib}><input disabled={!isAdmin} className={`${inputCls} font-mono`} value={form.rib || ''} onChange={(e) => setForm({ ...form, rib: e.target.value })} /></Field>
            </div>
          </div>
          {isAdmin && (
            <div className="flex justify-end pt-3 border-t border-slate-100">
              <button type="button" onClick={handleSaveSettings} disabled={saving} className={btnPrimaryCls}>
                {saving ? t.loading : t.save}
              </button>
            </div>
          )}
        </div>
      )}

      {tab === 'exercices' && (
        <div className="bg-white border border-slate-200 rounded-lg p-5 max-w-2xl space-y-4">
          {isManager && (
            <div className="flex items-center gap-2 pb-4 border-b border-slate-100">
              <input className={`${inputCls} font-mono w-32`} value={exoYear} onChange={(e) => setExoYear(e.target.value)} maxLength={4} />
              <button type="button" onClick={handleAddExercice} className={btnPrimaryCls}>
                <Plus className="w-4 h-4" />
                {t.admin.newExercice}
              </button>
            </div>
          )}
          <div className="divide-y divide-slate-100">
            {exercices.length === 0 ? (
              <p className="text-xs text-slate-400 py-4">{t.noData}</p>
            ) : (
              exercices
                .slice()
                .sort((a, b) => b.annee.localeCompare(a.annee))
                .map((x) => (
                  <div key={x.id} className="py-3 flex items-center justify-between gap-3">
                    <div>
                      <div className="text-sm font-bold font-mono text-slate-900">{x.annee}</div>
                      <div className="text-xs font-mono text-slate-500">{x.dateDebut} → {x.dateFin}</div>
                    </div>
                    <div className="flex items-center gap-3">
                      <StatusText label={x.statut === 'ouvert' ? t.dossierStatut.ouvert : t.dossierStatut.cloture} tone={x.statut === 'ouvert' ? 'success' : 'neutral'} />
                      {isManager && (
                        <button
                          type="button"
                          onClick={() => actor && saveExercice(actor, { ...x, statut: x.statut === 'ouvert' ? 'cloture' : 'ouvert' }, x.id).then(() => notify(t.savedSuccess))}
                          className="text-xs font-semibold text-[#0e6b5e] hover:underline cursor-pointer"
                        >
                          {x.statut === 'ouvert' ? t.admin.closeExercice : t.admin.reopenExercice}
                        </button>
                      )}
                    </div>
                  </div>
                ))
            )}
          </div>
        </div>
      )}

      {tab === 'templates' && (
        <div className="bg-white border border-slate-200 rounded-lg overflow-hidden">
          <div className="px-4 py-3 border-b border-slate-200 flex items-center justify-between">
            <span className="text-sm font-bold text-slate-900">{t.admin.tabTemplates}</span>
            {isManager && (
              <button type="button" onClick={() => setTplModal(true)} className={`${btnPrimaryCls} py-1.5 px-3 text-xs`}>
                <Plus className="w-3.5 h-3.5" />
                {t.admin.newTemplate}
              </button>
            )}
          </div>
          <div className="divide-y divide-slate-100">
            {modelesTaches.length === 0 ? (
              <p className="text-xs text-slate-400 p-6 text-center">{t.noData}</p>
            ) : (
              modelesTaches.map((m) => (
                <div key={m.id} className="px-4 py-3 flex items-center justify-between gap-3 text-xs">
                  <div>
                    <div className="font-semibold text-slate-900">
                      <span className="font-mono text-[#0e6b5e] me-2">{m.code}</span>
                      {lang === 'ar' ? m.titreAr : m.titreFr}
                    </div>
                    <div className="text-slate-500 mt-0.5">
                      {t.categorieTravail[m.categorie]} · {t.periodicite[m.periodicite]} · J{m.jourEcheance} · {m.regimeApplicable || 'tous'}
                    </div>
                  </div>
                  <StatusText label={m.actif ? t.collaborateurs.activeLabel : t.collaborateurs.inactiveLabel} tone={m.actif ? 'success' : 'neutral'} />
                </div>
              ))
            )}
          </div>
        </div>
      )}

      {tab === 'audit' && (
        <div className="bg-white border border-slate-200 rounded-lg overflow-hidden">
          <div className="px-4 py-3 border-b border-slate-200 text-xs text-slate-500">
            {t.admin.auditReadOnly}
          </div>
          {!isManager ? (
            <div className="p-6 text-xs text-amber-700">{t.managerOnly}</div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-xs">
                <thead className="bg-slate-50 border-b border-slate-200 text-slate-600">
                  <tr>
                    <th className="px-4 py-2.5 text-start font-semibold">{t.date}</th>
                    <th className="px-4 py-2.5 text-start font-semibold">Auteur</th>
                    <th className="px-4 py-2.5 text-start font-semibold">Module</th>
                    <th className="px-4 py-2.5 text-start font-semibold">Action</th>
                    <th className="px-4 py-2.5 text-start font-semibold">Détails</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {auditLogs.length === 0 ? (
                    <tr><td colSpan={5} className="px-4 py-8 text-center text-slate-400">{t.noData}</td></tr>
                  ) : (
                    auditLogs.map((l) => (
                      <tr key={l.id}>
                        <td className="px-4 py-2.5 font-mono tabular-nums text-slate-500 whitespace-nowrap">{formatTimestamp(l.createdAt, lang)}</td>
                        <td className="px-4 py-2.5 font-semibold text-slate-800 whitespace-nowrap">{l.actorNom}</td>
                        <td className="px-4 py-2.5 text-slate-600 whitespace-nowrap">{l.module}</td>
                        <td className="px-4 py-2.5 font-mono text-slate-700 whitespace-nowrap">{l.action}</td>
                        <td className="px-4 py-2.5 text-slate-600">{l.details}</td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {tab === 'backup' && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div className="bg-white border border-slate-200 rounded-lg p-6 space-y-3">
            <h3 className="text-sm font-bold text-slate-900">{t.admin.exportBackupBtn}</h3>
            <p className="text-xs text-slate-500 leading-relaxed">{t.admin.backupDesc}</p>
            <button type="button" onClick={handleBackup} className={btnPrimaryCls}>
              <Download className="w-4 h-4" />
              {t.admin.exportBackupBtn}
            </button>
          </div>
          {isAdmin && (
            <div className="bg-white border border-slate-200 rounded-lg p-6 space-y-3">
              <h3 className="text-sm font-bold text-slate-900">{t.dash.seedPromptTitle}</h3>
              <p className="text-xs text-slate-500 leading-relaxed">{t.dash.seedPromptDesc}</p>
              <button
                type="button"
                disabled={seeding || Boolean(settings.demoSeeded)}
                onClick={handleSeed}
                className={btnSecondaryCls}
              >
                <Database className="w-4 h-4" />
                {settings.demoSeeded ? t.admin.seedDemoDone : seeding ? t.loading : t.admin.seedDemoBtn}
              </button>
            </div>
          )}
        </div>
      )}

      <Modal
        open={tplModal}
        title={t.admin.newTemplate}
        onClose={() => setTplModal(false)}
        footer={
          <>
            <button type="button" onClick={() => setTplModal(false)} className={btnSecondaryCls}>{t.cancel}</button>
            <button type="button" onClick={handleSaveTemplate} className={btnPrimaryCls}>{t.save}</button>
          </>
        }
      >
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <Field label="Code" required><input className={`${inputCls} font-mono`} value={tplForm.code} onChange={(e) => setTplForm({ ...tplForm, code: e.target.value })} /></Field>
          <Field label={t.travaux.dateLimite + ' (Jour 1-31)'}><input type="number" min={1} max={31} className={`${inputCls} font-mono`} value={tplForm.jourEcheance} onChange={(e) => setTplForm({ ...tplForm, jourEcheance: Number(e.target.value) || 20 })} /></Field>
          <Field label="Titre (FR)" required><input className={inputCls} value={tplForm.titreFr} onChange={(e) => setTplForm({ ...tplForm, titreFr: e.target.value })} /></Field>
          <Field label="Titre (AR)"><input className={inputCls} dir="rtl" value={tplForm.titreAr} onChange={(e) => setTplForm({ ...tplForm, titreAr: e.target.value })} /></Field>
          <Field label={t.travaux.categorie}>
            <select className={inputCls} value={tplForm.categorie} onChange={(e) => setTplForm({ ...tplForm, categorie: e.target.value as CategorieTravail })}>
              {(Object.keys(t.categorieTravail) as CategorieTravail[]).map((k) => <option key={k} value={k}>{t.categorieTravail[k]}</option>)}
            </select>
          </Field>
          <Field label={t.contrats.periodicite}>
            <select className={inputCls} value={tplForm.periodicite} onChange={(e) => setTplForm({ ...tplForm, periodicite: e.target.value as ModeleTache['periodicite'] })}>
              <option value="mensuelle">{t.periodicite.mensuelle}</option>
              <option value="trimestrielle">{t.periodicite.trimestrielle}</option>
              <option value="annuelle">{t.periodicite.annuelle}</option>
              <option value="ponctuelle">{t.periodicite.ponctuelle}</option>
            </select>
          </Field>
        </div>
      </Modal>
    </div>
  );
}
