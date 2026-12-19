import React, { createContext, useContext, useEffect, useState, useCallback, useMemo } from 'react';
import {
  onAuthStateChanged,
  signInWithPopup,
  signOut,
  type User,
} from 'firebase/auth';
import {
  doc,
  getDoc,
  setDoc,
  collection,
  query,
  where,
  limit,
  onSnapshot,
  serverTimestamp,
} from 'firebase/firestore';
import {
  auth,
  db,
  googleProvider,
  handleFirestoreError,
  OperationType,
  BOOTSTRAPPED_ADMIN_EMAIL,
  CABINET_ID,
} from '../lib/firebase';
import { getTranslations, type TranslationDict } from '../lib/i18n';
import { makeInitials, clip } from '../lib/formatters';
import {
  DEFAULT_SETTINGS,
  ensureDefaultSettings,
  updateUserLang,
  type Actor,
} from '../lib/dataService';
import type {
  Lang,
  ModuleKey,
  UserProfile,
  CabinetSettings,
  Client,
  ClientEvent,
  Entreprise,
  Dossier,
  Exercice,
  Contrat,
  ModeleTache,
  Tache,
  PieceAttendue,
  DocumentRecord,
  Facture,
  Reglement,
  AgendaEvent,
  AuditLog,
} from '../types';

export interface ToastItem {
  id: string;
  message: string;
  tone: 'success' | 'error' | 'info';
}

interface AppContextValue {
  authReady: boolean;
  firebaseUser: User | null;
  profile: UserProfile | null;
  actor: Actor | null;
  isAdmin: boolean;
  isManager: boolean;
  signInWithGoogle: () => Promise<void>;
  signOutUser: () => Promise<void>;
  lang: Lang;
  dir: 'ltr' | 'rtl';
  setLang: (l: Lang) => void;
  t: TranslationDict;
  activeModule: ModuleKey;
  setActiveModule: (m: ModuleKey) => void;
  globalSearch: string;
  setGlobalSearch: (s: string) => void;
  toasts: ToastItem[];
  notify: (message: string, tone?: ToastItem['tone']) => void;
  // Data collections
  dataLoading: boolean;
  settings: CabinetSettings;
  users: UserProfile[];
  clients: Client[];
  clientEvents: ClientEvent[];
  entreprises: Entreprise[];
  dossiers: Dossier[];
  exercices: Exercice[];
  contrats: Contrat[];
  modelesTaches: ModeleTache[];
  taches: Tache[];
  piecesAttendues: PieceAttendue[];
  documents: DocumentRecord[];
  factures: Facture[];
  reglements: Reglement[];
  agenda: AgendaEvent[];
  auditLogs: AuditLog[];
}

const AppContext = createContext<AppContextValue | null>(null);

const LANG_STORAGE_KEY = 'gcp_lang';

export function AppProvider({ children }: { children: React.ReactNode }) {
  const [authReady, setAuthReady] = useState(false);
  const [firebaseUser, setFirebaseUser] = useState<User | null>(null);
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [lang, setLangState] = useState<Lang>(() => {
    try {
      const saved = localStorage.getItem(LANG_STORAGE_KEY);
      return saved === 'ar' ? 'ar' : 'fr';
    } catch {
      return 'fr';
    }
  });
  const [activeModule, setActiveModule] = useState<ModuleKey>('dashboard');
  const [globalSearch, setGlobalSearch] = useState('');
  const [toasts, setToasts] = useState<ToastItem[]>([]);

  // Live synced collections
  const [dataLoading, setDataLoading] = useState(true);
  const [settings, setSettings] = useState<CabinetSettings>({ ...DEFAULT_SETTINGS });
  const [users, setUsers] = useState<UserProfile[]>([]);
  const [clients, setClients] = useState<Client[]>([]);
  const [clientEvents, setClientEvents] = useState<ClientEvent[]>([]);
  const [entreprises, setEntreprises] = useState<Entreprise[]>([]);
  const [dossiers, setDossiers] = useState<Dossier[]>([]);
  const [exercices, setExercices] = useState<Exercice[]>([]);
  const [contrats, setContrats] = useState<Contrat[]>([]);
  const [modelesTaches, setModelesTaches] = useState<ModeleTache[]>([]);
  const [taches, setTaches] = useState<Tache[]>([]);
  const [piecesAttendues, setPiecesAttendues] = useState<PieceAttendue[]>([]);
  const [documents, setDocuments] = useState<DocumentRecord[]>([]);
  const [factures, setFactures] = useState<Facture[]>([]);
  const [reglements, setReglements] = useState<Reglement[]>([]);
  const [agenda, setAgenda] = useState<AgendaEvent[]>([]);
  const [auditLogs, setAuditLogs] = useState<AuditLog[]>([]);

  const dir: 'ltr' | 'rtl' = lang === 'ar' ? 'rtl' : 'ltr';
  const t = useMemo(() => getTranslations(lang), [lang]);

  // Apply lang & dir to documentElement
  useEffect(() => {
    document.documentElement.lang = lang;
    document.documentElement.dir = dir;
    try {
      localStorage.setItem(LANG_STORAGE_KEY, lang);
    } catch {
      // ignore storage quota errors
    }
  }, [lang, dir]);

  const notify = useCallback((message: string, tone: ToastItem['tone'] = 'success') => {
    const id = Math.random().toString(36).slice(2, 9);
    setToasts((prev) => [...prev.slice(-3), { id, message, tone }]);
    setTimeout(() => {
      setToasts((prev) => prev.filter((item) => item.id !== id));
    }, 3600);
  }, []);

  const setLang = useCallback(
    (next: Lang) => {
      setLangState(next);
      if (profile?.uid) {
        updateUserLang(profile.uid, next).catch(() => undefined);
      }
    },
    [profile?.uid]
  );

  // Auth listener & profile provisioning
  useEffect(() => {
    const unsub = onAuthStateChanged(auth, async (user) => {
      setFirebaseUser(user);
      if (!user) {
        setProfile(null);
        setAuthReady(true);
        setDataLoading(false);
        return;
      }

      try {
        const userRef = doc(db, 'users', user.uid);
        const snap = await getDoc(userRef);
        const isBootstrap =
          user.email?.toLowerCase() === BOOTSTRAPPED_ADMIN_EMAIL.toLowerCase() &&
          user.emailVerified;

        if (!snap.exists()) {
          const displayName = clip(user.displayName || user.email?.split('@')[0] || 'Utilisateur', 120);
          const newProfile: UserProfile = {
            uid: user.uid,
            cabinetId: CABINET_ID,
            displayName,
            role: isBootstrap ? 'admin' : 'comptable',
            jobTitle: isBootstrap ? 'Administrateur du cabinet' : 'Collaborateur comptable',
            initials: makeInitials(displayName),
            active: true,
            lang,
          };
          await setDoc(userRef, {
            ...newProfile,
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          });
          // Store PII separately
          await setDoc(doc(db, 'usersPrivate', user.uid), {
            uid: user.uid,
            email: clip(user.email || '', 200),
            updatedAt: serverTimestamp(),
          });
          if (isBootstrap) {
            await ensureDefaultSettings();
          }
          setProfile(newProfile);
        } else {
          const data = snap.data() as UserProfile;
          setProfile(data);
          if (data.lang === 'ar' || data.lang === 'fr') {
            setLangState(data.lang);
          }
          if (isBootstrap || data.role === 'admin') {
            await ensureDefaultSettings();
          }
        }
      } catch (err) {
        console.error('Auth profile error:', err);
        notify(t.errorGeneric, 'error');
      } finally {
        setAuthReady(true);
      }
    });
    return unsub;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const isAdmin = useMemo(() => {
    if (!firebaseUser || !profile) return false;
    return (
      profile.role === 'admin' ||
      (firebaseUser.email?.toLowerCase() === BOOTSTRAPPED_ADMIN_EMAIL.toLowerCase() &&
        firebaseUser.emailVerified)
    );
  }, [firebaseUser, profile]);

  const isManager = useMemo(() => {
    return isAdmin || profile?.role === 'chef_bureau';
  }, [isAdmin, profile?.role]);

  const actor: Actor | null = useMemo(() => {
    if (!profile) return null;
    return {
      uid: profile.uid,
      name: lang === 'ar' && profile.displayNameAr ? profile.displayNameAr : profile.displayName,
      role: isAdmin ? 'admin' : profile.role,
    };
  }, [profile, lang, isAdmin]);

  // Live Firestore subscriptions (gated on authReady + active profile)
  const uid = profile?.uid;
  const active = profile?.active;

  useEffect(() => {
    if (!authReady || !uid || !active) {
      setDataLoading(false);
      return;
    }

    setDataLoading(true);
    const unsubs: (() => void)[] = [];

    const subCol = <T,>(
      colName: string,
      setter: React.Dispatch<React.SetStateAction<T[]>>,
      maxDocs = 200
    ) => {
      const q = query(
        collection(db, colName),
        where('cabinetId', '==', CABINET_ID),
        limit(maxDocs)
      );
      const u = onSnapshot(
        q,
        (snap) => {
          const rows = snap.docs.map((d) => ({ ...(d.data() as Record<string, unknown>), id: d.id } as T));
          setter(rows);
        },
        (error) => {
          handleFirestoreError(error, OperationType.LIST, colName);
        }
      );
      unsubs.push(u);
    };

    // Settings doc
    unsubs.push(
      onSnapshot(
        doc(db, 'settings', CABINET_ID),
        (snap) => {
          if (snap.exists()) {
            setSettings({ ...DEFAULT_SETTINGS, ...(snap.data() as CabinetSettings) });
          }
          setDataLoading(false);
        },
        (err) => {
          console.warn('Settings read skipped:', err.message);
          setDataLoading(false);
        }
      )
    );

    subCol<UserProfile>('users', setUsers, 50);
    subCol<Client>('clients', setClients, 200);
    subCol<ClientEvent>('clientEvents', setClientEvents, 150);
    subCol<Entreprise>('entreprises', setEntreprises, 200);
    subCol<Dossier>('dossiers', setDossiers, 200);
    subCol<Exercice>('exercices', setExercices, 30);
    subCol<Contrat>('contrats', setContrats, 150);
    subCol<ModeleTache>('modelesTaches', setModelesTaches, 60);
    subCol<Tache>('taches', setTaches, 250);
    subCol<PieceAttendue>('piecesAttendues', setPiecesAttendues, 200);
    subCol<DocumentRecord>('documents', setDocuments, 150);
    subCol<Facture>('factures', setFactures, 200);
    subCol<Reglement>('reglements', setReglements, 200);
    subCol<AgendaEvent>('agenda', setAgenda, 150);

    if (isManager) {
      subCol<AuditLog>('journalAudit', setAuditLogs, 150);
    } else {
      setAuditLogs([]);
    }

    return () => {
      unsubs.forEach((fn) => fn());
    };
  }, [authReady, uid, active, isManager]);

  const signInWithGoogle = useCallback(async () => {
    try {
      await signInWithPopup(auth, googleProvider);
    } catch (err) {
      console.error('Google Sign-In failed:', err);
      notify(t.errorGeneric, 'error');
    }
  }, [notify, t.errorGeneric]);

  const signOutUser = useCallback(async () => {
    await signOut(auth);
    setActiveModule('dashboard');
  }, []);

  const value: AppContextValue = {
    authReady,
    firebaseUser,
    profile,
    actor,
    isAdmin,
    isManager,
    signInWithGoogle,
    signOutUser,
    lang,
    dir,
    setLang,
    t,
    activeModule,
    setActiveModule,
    globalSearch,
    setGlobalSearch,
    toasts,
    notify,
    dataLoading,
    settings,
    users,
    clients,
    clientEvents,
    entreprises,
    dossiers,
    exercices,
    contrats,
    modelesTaches,
    taches,
    piecesAttendues,
    documents,
    factures,
    reglements,
    agenda,
    auditLogs,
  };

  return <AppContext.Provider value={value}>{children}</AppContext.Provider>;
}

export function useApp(): AppContextValue {
  const ctx = useContext(AppContext);
  if (!ctx) throw new Error('useApp must be used inside AppProvider');
  return ctx;
}
