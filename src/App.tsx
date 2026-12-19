import { ErrorBoundary } from './components/ErrorBoundary';
import { AppProvider, useApp } from './context/AppContext';
import { LoginScreen } from './components/LoginScreen';
import { AppShell } from './components/AppShell';
import { DashboardModule } from './modules/DashboardModule';
import { ClientsModule } from './modules/ClientsModule';
import { EntreprisesModule } from './modules/EntreprisesModule';
import { DossiersModule } from './modules/DossiersModule';
import { TravauxModule } from './modules/TravauxModule';
import { FiscaliteModule } from './modules/FiscaliteModule';
import { SocialModule } from './modules/SocialModule';
import { ContratsModule } from './modules/ContratsModule';
import { FacturationModule } from './modules/FacturationModule';
import { TresorerieModule } from './modules/TresorerieModule';
import { DocumentsModule } from './modules/DocumentsModule';
import { AgendaModule } from './modules/AgendaModule';
import { CollaborateursModule } from './modules/CollaborateursModule';
import { RapportsModule } from './modules/RapportsModule';
import { AdministrationModule } from './modules/AdministrationModule';

function Workspace() {
  const { authReady, firebaseUser, profile, activeModule, t, lang, signOutUser } = useApp();

  if (!authReady) {
    return (
      <div className="min-h-screen bg-[#f6f7f8] flex items-center justify-center">
        <div className="text-sm font-semibold text-slate-600">{t.loading}</div>
      </div>
    );
  }

  if (!firebaseUser || !profile) {
    return <LoginScreen />;
  }

  if (!profile.active) {
    return (
      <div className="min-h-screen bg-[#f6f7f8] flex items-center justify-center p-6">
        <div className="bg-white border border-slate-200 rounded-xl p-8 max-w-md text-center space-y-4">
          <h1 className="text-lg font-bold text-slate-900">
            {lang === 'ar' ? 'الحساب معطل' : 'Compte désactivé'}
          </h1>
          <p className="text-sm text-slate-500">
            {lang === 'ar'
              ? 'يرجى التواصل مع مدير المكتب لإعادة تفعيل حسابك.'
              : 'Veuillez contacter l\'administrateur du cabinet pour réactiver votre accès.'}
          </p>
          <button
            type="button"
            onClick={signOutUser}
            className="px-4 py-2 text-sm font-semibold text-white bg-[#0e6b5e] rounded-lg hover:bg-[#0a544a] cursor-pointer"
          >
            {t.logout}
          </button>
        </div>
      </div>
    );
  }

  const renderModule = () => {
    switch (activeModule) {
      case 'dashboard':
        return <DashboardModule />;
      case 'clients':
        return <ClientsModule />;
      case 'entreprises':
        return <EntreprisesModule />;
      case 'dossiers':
        return <DossiersModule />;
      case 'travaux':
        return <TravauxModule />;
      case 'fiscalite':
        return <FiscaliteModule />;
      case 'social':
        return <SocialModule />;
      case 'contrats':
        return <ContratsModule />;
      case 'facturation':
        return <FacturationModule />;
      case 'tresorerie':
        return <TresorerieModule />;
      case 'documents':
        return <DocumentsModule />;
      case 'agenda':
        return <AgendaModule />;
      case 'collaborateurs':
        return <CollaborateursModule />;
      case 'rapports':
        return <RapportsModule />;
      case 'administration':
        return <AdministrationModule />;
      default:
        return <DashboardModule />;
    }
  };

  return <AppShell>{renderModule()}</AppShell>;
}

export default function App() {
  return (
    <ErrorBoundary>
      <AppProvider>
        <Workspace />
      </AppProvider>
    </ErrorBoundary>
  );
}
