import { useApp } from '../context/AppContext';
import { PageHeader, StatusText, inputCls } from '../components/ui/Primitives';
import { updateCollaborator } from '../lib/dataService';
import type { UserRole } from '../types';

const ROLES: UserRole[] = ['admin', 'chef_bureau', 'comptable', 'secretariat'];

export function CollaborateursModule() {
  const { t, lang, actor, isAdmin, notify, users, taches } = useApp();

  const handleRoleChange = async (targetUid: string, role: UserRole) => {
    if (!actor || !isAdmin) return;
    try {
      await updateCollaborator(actor, targetUid, { role });
      notify(t.savedSuccess);
    } catch {
      notify(t.errorGeneric, 'error');
    }
  };

  const handleActiveToggle = async (targetUid: string, active: boolean) => {
    if (!actor || !isAdmin || targetUid === actor.uid) return;
    try {
      await updateCollaborator(actor, targetUid, { active });
      notify(t.savedSuccess);
    } catch {
      notify(t.errorGeneric, 'error');
    }
  };

  const matrix = [
    { mod: t.nav.dashboard, admin: '✓', chef_bureau: '✓', comptable: '✓', secretariat: '✓' },
    { mod: `${t.nav.clients} / ${t.nav.entreprises}`, admin: t.collaborateurs.permAdmin, chef_bureau: t.collaborateurs.permEdit, comptable: t.collaborateurs.permEdit, secretariat: t.collaborateurs.permEdit },
    { mod: t.nav.travaux, admin: t.collaborateurs.permValidate, chef_bureau: t.collaborateurs.permValidate, comptable: t.collaborateurs.permEdit, secretariat: t.collaborateurs.permView },
    { mod: t.nav.facturation, admin: t.collaborateurs.permValidate, chef_bureau: t.collaborateurs.permValidate, comptable: t.collaborateurs.permEdit, secretariat: t.collaborateurs.permView },
    { mod: t.nav.administration, admin: t.collaborateurs.permAdmin, chef_bureau: t.collaborateurs.permView, comptable: '—', secretariat: '—' },
  ];

  return (
    <div className="space-y-6">
      <PageHeader title={t.collaborateurs.title} subtitle={t.collaborateurs.subtitle} />

      <div className="bg-white border border-slate-200 rounded-lg overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="bg-slate-50 border-b border-slate-200 text-xs text-slate-600">
              <tr>
                <th className="px-4 py-3 text-start font-semibold">{t.nav.collaborateurs}</th>
                <th className="px-4 py-3 text-start font-semibold">{t.collaborateurs.jobTitle}</th>
                <th className="px-4 py-3 text-start font-semibold">{t.collaborateurs.roleLabel}</th>
                <th className="px-4 py-3 text-end font-semibold">{t.collaborateurs.tasksAssigned}</th>
                <th className="px-4 py-3 text-start font-semibold">{t.status}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {users.map((u) => {
                const assigned = taches.filter(
                  (tk) => tk.assigneeId === u.uid && tk.statut !== 'validee' && tk.statut !== 'annulee'
                ).length;
                return (
                  <tr key={u.uid}>
                    <td className="px-4 py-3">
                      <div className="flex items-center gap-2.5">
                        <div className="w-8 h-8 rounded-full bg-[#0f2330] text-white text-xs font-bold flex items-center justify-center shrink-0">
                          {u.initials || 'CP'}
                        </div>
                        <div className="font-semibold text-slate-900">
                          {lang === 'ar' && u.displayNameAr ? u.displayNameAr : u.displayName}
                        </div>
                      </div>
                    </td>
                    <td className="px-4 py-3 text-xs text-slate-600">{u.jobTitle || '—'}</td>
                    <td className="px-4 py-3">
                      {isAdmin && u.uid !== actor?.uid ? (
                        <select
                          className={`${inputCls} py-1 text-xs w-auto`}
                          value={u.role}
                          onChange={(e) => handleRoleChange(u.uid, e.target.value as UserRole)}
                        >
                          {ROLES.map((r) => (
                            <option key={r} value={r}>{t.roles[r]}</option>
                          ))}
                        </select>
                      ) : (
                        <span className="text-xs font-semibold text-slate-700">{t.roles[u.role]}</span>
                      )}
                    </td>
                    <td className="px-4 py-3 font-mono tabular-nums text-xs text-end text-slate-800">{assigned}</td>
                    <td className="px-4 py-3">
                      {isAdmin && u.uid !== actor?.uid ? (
                        <button
                          type="button"
                          onClick={() => handleActiveToggle(u.uid, !u.active)}
                          className="cursor-pointer"
                        >
                          <StatusText
                            label={u.active ? t.collaborateurs.activeLabel : t.collaborateurs.inactiveLabel}
                            tone={u.active ? 'success' : 'danger'}
                          />
                        </button>
                      ) : (
                        <StatusText
                          label={u.active ? t.collaborateurs.activeLabel : t.collaborateurs.inactiveLabel}
                          tone={u.active ? 'success' : 'danger'}
                        />
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>

      {/* RBAC Matrix */}
      <section className="bg-white border border-slate-200 rounded-lg overflow-hidden">
        <div className="px-4 py-3 border-b border-slate-200 text-sm font-bold text-slate-900">
          {t.collaborateurs.permMatrixTitle}
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-xs">
            <thead className="bg-slate-50 border-b border-slate-200 text-slate-600">
              <tr>
                <th className="px-4 py-2.5 text-start font-semibold">Module</th>
                {ROLES.map((r) => (
                  <th key={r} className="px-4 py-2.5 text-center font-semibold">{t.roles[r]}</th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {matrix.map((row) => (
                <tr key={row.mod}>
                  <td className="px-4 py-2.5 font-semibold text-slate-800">{row.mod}</td>
                  <td className="px-4 py-2.5 text-center text-emerald-700 font-semibold">{row.admin}</td>
                  <td className="px-4 py-2.5 text-center text-slate-700">{row.chef_bureau}</td>
                  <td className="px-4 py-2.5 text-center text-slate-600">{row.comptable}</td>
                  <td className="px-4 py-2.5 text-center text-slate-500">{row.secretariat}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
