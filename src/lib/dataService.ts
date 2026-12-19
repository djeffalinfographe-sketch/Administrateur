import {
  doc,
  setDoc,
  updateDoc,
  deleteDoc,
  getDoc,
  serverTimestamp,
  writeBatch,
  runTransaction,
} from 'firebase/firestore';
import { db, handleFirestoreError, OperationType, CABINET_ID } from './firebase';
import { genId, clip, todayISO, currentMonthKey } from './formatters';
import type {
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
  UserProfile,
  UserRole,
  Lang,
} from '../types';

export interface Actor {
  uid: string;
  name: string;
  role: UserRole;
}

function stripUndefined<T extends Record<string, unknown>>(obj: T): Record<string, unknown> {
  const out: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(obj)) {
    if (v !== undefined) {
      out[k] = v;
    }
  }
  return out;
}

export async function logAudit(
  actor: Actor,
  module: string,
  action: string,
  entityId: string,
  details: string
): Promise<void> {
  const id = genId('aud');
  try {
    await setDoc(doc(db, 'journalAudit', id), {
      cabinetId: CABINET_ID,
      actorId: actor.uid,
      actorNom: clip(actor.name, 120) || 'Utilisateur',
      action: clip(action, 80),
      module: clip(module, 40),
      entityId: clip(entityId, 128),
      details: clip(details, 1000),
      createdAt: serverTimestamp(),
    });
  } catch (err) {
    // Do not swallow silently during debugging, surface structured error
    handleFirestoreError(err, OperationType.CREATE, `journalAudit/${id}`);
  }
}

// =========================================================
// Settings
// =========================================================
export const DEFAULT_SETTINGS: Omit<CabinetSettings, 'updatedAt'> = {
  cabinetId: CABINET_ID,
  nomFr: 'Cabinet Comptable & Fiscal Algérie',
  nomAr: 'مكتب المحاسبة والجبائية الجزائر',
  adresseFr: 'Rue Didouche Mourad, Alger Centre',
  adresseAr: 'شارع ديدوش مراد، الجزائر الوسطى',
  telephone: '021 00 00 00',
  email: 'contact@cabinet-dz.example',
  nif: '002016000000000',
  nis: '002016000000000',
  rc: '16/00-0000000B20',
  ai: '16000000000',
  tvaDefaut: 19,
  prefixeFacture: 'FAC',
  prefixeDevis: 'DEV',
  prefixeAvoir: 'AVO',
  prochainNumFacture: 1,
  exerciceActif: String(new Date().getFullYear()),
  rib: '',
  demoSeeded: false,
};

export async function ensureDefaultSettings(): Promise<void> {
  const ref = doc(db, 'settings', CABINET_ID);
  try {
    const snap = await getDoc(ref);
    if (!snap.exists()) {
      await setDoc(ref, {
        ...DEFAULT_SETTINGS,
        updatedAt: serverTimestamp(),
      });
    }
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, `settings/${CABINET_ID}`);
  }
}

export async function saveSettings(
  actor: Actor,
  data: Partial<Omit<CabinetSettings, 'cabinetId' | 'updatedAt'>>
): Promise<void> {
  const ref = doc(db, 'settings', CABINET_ID);
  try {
    const payload = stripUndefined({
      cabinetId: CABINET_ID,
      nomFr: data.nomFr !== undefined ? clip(data.nomFr, 160) : undefined,
      nomAr: data.nomAr !== undefined ? clip(data.nomAr, 160) : undefined,
      adresseFr: data.adresseFr !== undefined ? clip(data.adresseFr, 300) : undefined,
      adresseAr: data.adresseAr !== undefined ? clip(data.adresseAr, 300) : undefined,
      telephone: data.telephone !== undefined ? clip(data.telephone, 40) : undefined,
      email: data.email !== undefined ? clip(data.email, 160) : undefined,
      nif: data.nif !== undefined ? clip(data.nif, 30) : undefined,
      nis: data.nis !== undefined ? clip(data.nis, 30) : undefined,
      rc: data.rc !== undefined ? clip(data.rc, 40) : undefined,
      ai: data.ai !== undefined ? clip(data.ai, 30) : undefined,
      tvaDefaut: data.tvaDefaut,
      prefixeFacture: data.prefixeFacture !== undefined ? clip(data.prefixeFacture, 20) : undefined,
      prefixeDevis: data.prefixeDevis !== undefined ? clip(data.prefixeDevis, 20) : undefined,
      prefixeAvoir: data.prefixeAvoir !== undefined ? clip(data.prefixeAvoir, 20) : undefined,
      prochainNumFacture: data.prochainNumFacture,
      exerciceActif: data.exerciceActif !== undefined ? clip(data.exerciceActif, 4) : undefined,
      rib: data.rib !== undefined ? clip(data.rib, 60) : undefined,
      demoSeeded: data.demoSeeded,
      updatedAt: serverTimestamp(),
    });
    await updateDoc(ref, payload);
    await logAudit(actor, 'administration', 'update_settings', CABINET_ID, 'Mise à jour des paramètres du cabinet');
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `settings/${CABINET_ID}`);
  }
}

// =========================================================
// Users
// =========================================================
export async function updateUserLang(uid: string, lang: Lang): Promise<void> {
  try {
    await updateDoc(doc(db, 'users', uid), { lang, updatedAt: serverTimestamp() });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `users/${uid}`);
  }
}

export async function updateCollaborator(
  actor: Actor,
  targetUid: string,
  data: Partial<Pick<UserProfile, 'displayName' | 'displayNameAr' | 'role' | 'jobTitle' | 'initials' | 'active'>>
): Promise<void> {
  try {
    const payload = stripUndefined({
      displayName: data.displayName !== undefined ? clip(data.displayName, 120) : undefined,
      displayNameAr: data.displayNameAr !== undefined ? clip(data.displayNameAr, 120) : undefined,
      role: data.role,
      jobTitle: data.jobTitle !== undefined ? clip(data.jobTitle, 100) : undefined,
      initials: data.initials !== undefined ? clip(data.initials, 6) : undefined,
      active: data.active,
      updatedAt: serverTimestamp(),
    });
    await updateDoc(doc(db, 'users', targetUid), payload);
    await logAudit(actor, 'collaborateurs', 'update_user', targetUid, `Rôle: ${data.role ?? 'inchangé'}, Actif: ${data.active ?? 'inchangé'}`);
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `users/${targetUid}`);
  }
}

// =========================================================
// Clients & Client Events
// =========================================================
export async function saveClient(
  actor: Actor,
  data: Omit<Client, 'id' | 'cabinetId' | 'createdBy' | 'createdAt' | 'updatedAt'>,
  existingId?: string
): Promise<string> {
  const id = existingId || genId('cli');
  const ref = doc(db, 'clients', id);
  const fields = stripUndefined({
    code: clip(data.code, 32),
    type: data.type,
    nom: clip(data.nom, 160),
    nomAr: clip(data.nomAr, 160),
    nomCommercial: clip(data.nomCommercial, 160),
    adresse: clip(data.adresse, 300),
    wilaya: clip(data.wilaya, 80),
    telephone: clip(data.telephone, 40),
    email: clip(data.email, 160),
    representant: clip(data.representant, 140),
    statut: data.statut,
    observations: clip(data.observations, 1200),
    updatedAt: serverTimestamp(),
  });
  try {
    if (existingId) {
      await updateDoc(ref, fields);
      await logAudit(actor, 'clients', 'update', id, `Modification client: ${data.nom}`);
    } else {
      await setDoc(ref, {
        ...fields,
        cabinetId: CABINET_ID,
        createdBy: actor.uid,
        createdAt: serverTimestamp(),
      });
      await logAudit(actor, 'clients', 'create', id, `Création client: ${data.nom}`);
    }
    return id;
  } catch (err) {
    handleFirestoreError(err, existingId ? OperationType.UPDATE : OperationType.CREATE, `clients/${id}`);
  }
}

export async function removeClient(actor: Actor, id: string, label: string): Promise<void> {
  try {
    await deleteDoc(doc(db, 'clients', id));
    await logAudit(actor, 'clients', 'delete', id, `Suppression client: ${label}`);
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, `clients/${id}`);
  }
}

export async function addClientEvent(
  actor: Actor,
  data: Omit<ClientEvent, 'id' | 'cabinetId' | 'createdBy' | 'createdAt' | 'auteurNom'>
): Promise<string> {
  const id = genId('cev');
  try {
    await setDoc(
      doc(db, 'clientEvents', id),
      stripUndefined({
        cabinetId: CABINET_ID,
        clientId: data.clientId,
        type: data.type,
        titre: clip(data.titre, 200),
        details: clip(data.details, 1500),
        date: clip(data.date, 30),
        auteurNom: clip(actor.name, 120),
        createdBy: actor.uid,
        createdAt: serverTimestamp(),
      })
    );
    return id;
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, `clientEvents/${id}`);
  }
}

// =========================================================
// Entreprises
// =========================================================
export async function saveEntreprise(
  actor: Actor,
  data: Omit<Entreprise, 'id' | 'cabinetId' | 'createdBy' | 'createdAt' | 'updatedAt'>,
  existingId?: string
): Promise<string> {
  const id = existingId || genId('ent');
  const ref = doc(db, 'entreprises', id);
  const fields = stripUndefined({
    clientId: data.clientId,
    raisonSociale: clip(data.raisonSociale, 180),
    raisonSocialeAr: clip(data.raisonSocialeAr, 180),
    formeJuridique: data.formeJuridique,
    nomCommercial: clip(data.nomCommercial, 160),
    nif: clip(data.nif, 30),
    nis: clip(data.nis, 30),
    rc: clip(data.rc, 40),
    ai: clip(data.ai, 30),
    adresseSiege: clip(data.adresseSiege, 300),
    wilaya: clip(data.wilaya, 80),
    activite: clip(data.activite, 200),
    codeActivite: clip(data.codeActivite, 30),
    regimeFiscal: data.regimeFiscal,
    numCnas: clip(data.numCnas, 40),
    numCasnos: clip(data.numCasnos, 40),
    effectif: Number.isFinite(data.effectif) ? Math.max(0, Math.round(data.effectif!)) : 0,
    dateDebutActivite: clip(data.dateDebutActivite, 20),
    dateCloture: clip(data.dateCloture, 20),
    representant: clip(data.representant, 140),
    telephone: clip(data.telephone, 40),
    statut: data.statut,
    responsableId: clip(data.responsableId, 128),
    updatedAt: serverTimestamp(),
  });
  try {
    if (existingId) {
      await updateDoc(ref, fields);
      await logAudit(actor, 'entreprises', 'update', id, `Modification entreprise: ${data.raisonSociale}`);
    } else {
      await setDoc(ref, {
        ...fields,
        cabinetId: CABINET_ID,
        createdBy: actor.uid,
        createdAt: serverTimestamp(),
      });
      await logAudit(actor, 'entreprises', 'create', id, `Création entreprise: ${data.raisonSociale}`);
    }
    return id;
  } catch (err) {
    handleFirestoreError(err, existingId ? OperationType.UPDATE : OperationType.CREATE, `entreprises/${id}`);
  }
}

export async function removeEntreprise(actor: Actor, id: string, label: string): Promise<void> {
  try {
    await deleteDoc(doc(db, 'entreprises', id));
    await logAudit(actor, 'entreprises', 'delete', id, `Suppression entreprise: ${label}`);
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, `entreprises/${id}`);
  }
}

// =========================================================
// Dossiers & Exercices
// =========================================================
export async function saveDossier(
  actor: Actor,
  data: Omit<Dossier, 'id' | 'cabinetId' | 'createdBy' | 'createdAt' | 'updatedAt'>,
  existingId?: string
): Promise<string> {
  const id = existingId || genId('dos');
  const ref = doc(db, 'dossiers', id);
  const fields = stripUndefined({
    reference: clip(data.reference, 40),
    clientId: clip(data.clientId, 128),
    entrepriseId: data.entrepriseId,
    type: data.type,
    exercice: clip(data.exercice, 10),
    libelle: clip(data.libelle, 180),
    responsableId: clip(data.responsableId, 128),
    responsableNom: clip(data.responsableNom, 120),
    statut: data.statut,
    notes: clip(data.notes, 1200),
    updatedAt: serverTimestamp(),
  });
  try {
    if (existingId) {
      await updateDoc(ref, fields);
      await logAudit(actor, 'dossiers', 'update', id, `Mise à jour dossier: ${data.reference}`);
    } else {
      await setDoc(ref, {
        ...fields,
        cabinetId: CABINET_ID,
        createdBy: actor.uid,
        createdAt: serverTimestamp(),
      });
      await logAudit(actor, 'dossiers', 'create', id, `Création dossier: ${data.reference}`);
    }
    return id;
  } catch (err) {
    handleFirestoreError(err, existingId ? OperationType.UPDATE : OperationType.CREATE, `dossiers/${id}`);
  }
}

export async function removeDossier(actor: Actor, id: string, refStr: string): Promise<void> {
  try {
    await deleteDoc(doc(db, 'dossiers', id));
    await logAudit(actor, 'dossiers', 'delete', id, `Suppression dossier: ${refStr}`);
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, `dossiers/${id}`);
  }
}

export async function saveExercice(
  actor: Actor,
  data: Omit<Exercice, 'id' | 'cabinetId' | 'createdBy' | 'createdAt' | 'updatedAt'>,
  existingId?: string
): Promise<string> {
  const id = existingId || `exo_${data.annee}`;
  const ref = doc(db, 'exercices', id);
  try {
    if (existingId) {
      await updateDoc(ref, {
        dateDebut: clip(data.dateDebut, 20),
        dateFin: clip(data.dateFin, 20),
        statut: data.statut,
        updatedAt: serverTimestamp(),
      });
    } else {
      await setDoc(ref, {
        cabinetId: CABINET_ID,
        annee: clip(data.annee, 4),
        dateDebut: clip(data.dateDebut, 20),
        dateFin: clip(data.dateFin, 20),
        statut: data.statut,
        createdBy: actor.uid,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
    await logAudit(actor, 'administration', existingId ? 'update_exercice' : 'create_exercice', id, `Exercice ${data.annee} (${data.statut})`);
    return id;
  } catch (err) {
    handleFirestoreError(err, existingId ? OperationType.UPDATE : OperationType.CREATE, `exercices/${id}`);
  }
}

// =========================================================
// Contrats
// =========================================================
export async function saveContrat(
  actor: Actor,
  data: Omit<Contrat, 'id' | 'cabinetId' | 'createdBy' | 'createdAt' | 'updatedAt'>,
  existingId?: string
): Promise<string> {
  const id = existingId || genId('ctr');
  const ref = doc(db, 'contrats', id);
  const fields = stripUndefined({
    reference: clip(data.reference, 40),
    clientId: data.clientId,
    entrepriseId: data.entrepriseId,
    dateDebut: clip(data.dateDebut, 20),
    dateFin: clip(data.dateFin, 20),
    periodicite: data.periodicite,
    honorairesHT: Number(data.honorairesHT) || 0,
    tvaTaux: Number.isFinite(data.tvaTaux) ? data.tvaTaux : 19,
    modalitesPaiement: clip(data.modalitesPaiement, 200),
    prestations: data.prestations.slice(0, 30).map((p) => clip(p, 160)).filter(Boolean),
    statut: data.statut,
    notes: clip(data.notes, 1000),
    updatedAt: serverTimestamp(),
  });
  try {
    if (existingId) {
      await updateDoc(ref, fields);
      await logAudit(actor, 'contrats', 'update', id, `Modification contrat: ${data.reference}`);
    } else {
      await setDoc(ref, {
        ...fields,
        cabinetId: CABINET_ID,
        createdBy: actor.uid,
        createdAt: serverTimestamp(),
      });
      await logAudit(actor, 'contrats', 'create', id, `Création contrat: ${data.reference}`);
    }
    return id;
  } catch (err) {
    handleFirestoreError(err, existingId ? OperationType.UPDATE : OperationType.CREATE, `contrats/${id}`);
  }
}

export async function removeContrat(actor: Actor, id: string, refStr: string): Promise<void> {
  try {
    await deleteDoc(doc(db, 'contrats', id));
    await logAudit(actor, 'contrats', 'delete', id, `Suppression contrat: ${refStr}`);
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, `contrats/${id}`);
  }
}

// =========================================================
// Modèles de tâches
// =========================================================
export async function saveModeleTache(
  actor: Actor,
  data: Omit<ModeleTache, 'id' | 'cabinetId' | 'createdBy' | 'createdAt' | 'updatedAt'>,
  existingId?: string
): Promise<string> {
  const id = existingId || genId('mod');
  const ref = doc(db, 'modelesTaches', id);
  const fields = stripUndefined({
    code: clip(data.code, 30),
    titreFr: clip(data.titreFr, 160),
    titreAr: clip(data.titreAr, 160),
    typeTravail: data.typeTravail,
    categorie: data.categorie,
    periodicite: data.periodicite,
    jourEcheance: Math.min(31, Math.max(1, Math.round(data.jourEcheance))),
    regimeApplicable: data.regimeApplicable || 'tous',
    actif: data.actif,
    updatedAt: serverTimestamp(),
  });
  try {
    if (existingId) {
      await updateDoc(ref, fields);
    } else {
      await setDoc(ref, {
        ...fields,
        cabinetId: CABINET_ID,
        createdBy: actor.uid,
        createdAt: serverTimestamp(),
      });
    }
    await logAudit(actor, 'administration', existingId ? 'update_template' : 'create_template', id, `Modèle ${data.code}`);
    return id;
  } catch (err) {
    handleFirestoreError(err, existingId ? OperationType.UPDATE : OperationType.CREATE, `modelesTaches/${id}`);
  }
}

// =========================================================
// Travaux / Tâches
// =========================================================
export async function createTache(
  actor: Actor,
  data: Omit<Tache, 'id' | 'cabinetId' | 'createdBy' | 'createdAt' | 'updatedAt'>
): Promise<string> {
  const id = genId('tch');
  try {
    const safeStatut = data.statut === 'validee' ? 'a_valider' : data.statut;
    await setDoc(
      doc(db, 'taches', id),
      stripUndefined({
        cabinetId: CABINET_ID,
        reference: clip(data.reference, 40),
        entrepriseId: data.entrepriseId,
        dossierId: clip(data.dossierId, 128) || undefined,
        contratId: clip(data.contratId, 128) || undefined,
        titre: clip(data.titre, 200),
        typeTravail: data.typeTravail,
        categorie: data.categorie,
        periode: clip(data.periode, 30),
        dateLimite: clip(data.dateLimite, 20),
        assigneeId: clip(data.assigneeId, 128) || undefined,
        assigneeNom: clip(data.assigneeNom, 120) || undefined,
        priorite: data.priorite,
        statut: safeStatut,
        origine: data.origine,
        observations: clip(data.observations, 2000) || undefined,
        montantDeclaration: Number.isFinite(data.montantDeclaration) ? data.montantDeclaration : undefined,
        createdBy: actor.uid,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      })
    );
    return id;
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, `taches/${id}`);
  }
}

export async function updateTacheManager(
  actor: Actor,
  id: string,
  data: Partial<Omit<Tache, 'id' | 'cabinetId' | 'createdBy' | 'createdAt' | 'updatedAt'>>,
  auditAction?: string
): Promise<void> {
  try {
    const payload = stripUndefined({
      titre: data.titre !== undefined ? clip(data.titre, 200) : undefined,
      typeTravail: data.typeTravail,
      categorie: data.categorie,
      periode: data.periode !== undefined ? clip(data.periode, 30) : undefined,
      dateLimite: data.dateLimite !== undefined ? clip(data.dateLimite, 20) : undefined,
      assigneeId: data.assigneeId !== undefined ? clip(data.assigneeId, 128) : undefined,
      assigneeNom: data.assigneeNom !== undefined ? clip(data.assigneeNom, 120) : undefined,
      priorite: data.priorite,
      statut: data.statut,
      observations: data.observations !== undefined ? clip(data.observations, 2000) : undefined,
      commentaireValidation: data.commentaireValidation !== undefined ? clip(data.commentaireValidation, 1000) : undefined,
      submittedAt: data.submittedAt !== undefined ? clip(data.submittedAt, 30) : undefined,
      validatedBy: data.validatedBy !== undefined ? clip(data.validatedBy, 128) : undefined,
      validatedByNom: data.validatedByNom !== undefined ? clip(data.validatedByNom, 120) : undefined,
      validatedAt: data.validatedAt !== undefined ? clip(data.validatedAt, 30) : undefined,
      montantDeclaration: Number.isFinite(data.montantDeclaration) ? data.montantDeclaration : undefined,
      dossierId: data.dossierId !== undefined ? clip(data.dossierId, 128) : undefined,
      updatedAt: serverTimestamp(),
    });
    await updateDoc(doc(db, 'taches', id), payload);
    if (auditAction) {
      await logAudit(actor, 'travaux', auditAction, id, `Statut: ${data.statut ?? ''} ${data.commentaireValidation ? '— ' + data.commentaireValidation : ''}`);
    }
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `taches/${id}`);
  }
}

export async function updateTacheProgress(
  id: string,
  data: Pick<Tache, 'statut'> & Partial<Pick<Tache, 'observations' | 'submittedAt' | 'montantDeclaration'>>
): Promise<void> {
  try {
    const payload = stripUndefined({
      statut: data.statut,
      observations: data.observations !== undefined ? clip(data.observations, 2000) : undefined,
      submittedAt: data.submittedAt !== undefined ? clip(data.submittedAt, 30) : undefined,
      montantDeclaration: Number.isFinite(data.montantDeclaration) ? data.montantDeclaration : undefined,
      updatedAt: serverTimestamp(),
    });
    await updateDoc(doc(db, 'taches', id), payload);
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `taches/${id}`);
  }
}

export async function removeTache(actor: Actor, id: string, refStr: string): Promise<void> {
  try {
    await deleteDoc(doc(db, 'taches', id));
    await logAudit(actor, 'travaux', 'delete', id, `Suppression tâche: ${refStr}`);
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, `taches/${id}`);
  }
}

/**
 * Generates recurring tasks from active templates & enterprises, skipping duplicates (entrepriseId + typeTravail + periode).
 */
export async function generateRecurringTasks(
  actor: Actor,
  periode: string, // e.g. '2026-12'
  lang: Lang,
  modeles: ModeleTache[],
  entreprises: Entreprise[],
  existingTaches: Tache[],
  filterType?: 'fiscal' | 'social'
): Promise<number> {
  const [yr, mo] = periode.split('-').map((n) => parseInt(n, 10));
  const safeYear = yr || new Date().getFullYear();
  const safeMonth = mo || new Date().getMonth() + 1;
  const activeEnts = entreprises.filter((e) => e.statut === 'active');
  const activeMods = modeles.filter(
    (m) => m.actif && (!filterType || m.categorie === filterType)
  );

  const existingKeys = new Set(
    existingTaches.map((t) => `${t.entrepriseId}__${t.typeTravail}__${t.periode}`)
  );

  let created = 0;
  const batch = writeBatch(db);
  for (const ent of activeEnts) {
    for (const mod of activeMods) {
      if (mod.regimeApplicable && mod.regimeApplicable !== 'tous' && mod.regimeApplicable !== ent.regimeFiscal) {
        continue;
      }
      if (mod.categorie === 'social' && !ent.numCnas && (ent.effectif || 0) === 0 && mod.typeTravail === 'CNAS') {
        continue;
      }
      const key = `${ent.id}__${mod.typeTravail}__${periode}`;
      if (existingKeys.has(key)) continue;

      const lastDay = new Date(safeYear, safeMonth, 0).getDate();
      const dueDay = Math.min(mod.jourEcheance, lastDay);
      const dueDate = `${safeYear}-${String(safeMonth).padStart(2, '0')}-${String(dueDay).padStart(2, '0')}`;
      const id = genId('tch');
      const refStr = `${mod.code}-${periode.replace('-', '')}-${String(created + 1).padStart(2, '0')}`;

      batch.set(doc(db, 'taches', id), {
        cabinetId: CABINET_ID,
        reference: clip(refStr, 40),
        entrepriseId: ent.id,
        titre: clip(`${lang === 'ar' ? mod.titreAr : mod.titreFr} — ${periode}`, 200),
        typeTravail: mod.typeTravail,
        categorie: mod.categorie,
        periode,
        dateLimite: dueDate,
        assigneeId: ent.responsableId || actor.uid,
        assigneeNom: actor.name,
        priorite: 'normale',
        statut: 'a_faire',
        origine: 'automatique',
        createdBy: actor.uid,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      existingKeys.add(key);
      created++;
      if (created >= 40) break;
    }
    if (created >= 40) break;
  }

  if (created > 0) {
    try {
      await batch.commit();
      await logAudit(actor, 'travaux', 'auto_generate', periode, `${created} tâche(s) récurrente(s) générée(s) pour ${periode}`);
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, 'taches');
    }
  }
  return created;
}

// =========================================================
// Pièces attendues
// =========================================================
export async function savePiece(
  actor: Actor,
  data: Omit<PieceAttendue, 'id' | 'cabinetId' | 'createdBy' | 'createdAt' | 'updatedAt'>,
  existingId?: string
): Promise<string> {
  const id = existingId || genId('pce');
  const ref = doc(db, 'piecesAttendues', id);
  const fields = stripUndefined({
    entrepriseId: data.entrepriseId,
    dossierId: clip(data.dossierId, 128) || undefined,
    periode: clip(data.periode, 30),
    categorie: data.categorie,
    libelle: clip(data.libelle, 200),
    statut: data.statut,
    dateReception: clip(data.dateReception, 20) || undefined,
    recuParNom: clip(data.recuParNom, 120) || undefined,
    relancesCount: Math.max(0, Math.round(data.relancesCount || 0)),
    derniereRelance: clip(data.derniereRelance, 20) || undefined,
    notes: clip(data.notes, 800) || undefined,
    updatedAt: serverTimestamp(),
  });
  try {
    if (existingId) {
      await updateDoc(ref, fields);
    } else {
      await setDoc(ref, {
        ...fields,
        cabinetId: CABINET_ID,
        createdBy: actor.uid,
        createdAt: serverTimestamp(),
      });
    }
    return id;
  } catch (err) {
    handleFirestoreError(err, existingId ? OperationType.UPDATE : OperationType.CREATE, `piecesAttendues/${id}`);
  }
}

export async function removePiece(actor: Actor, id: string): Promise<void> {
  try {
    await deleteDoc(doc(db, 'piecesAttendues', id));
    await logAudit(actor, 'documents', 'delete_piece', id, 'Suppression pièce attendue');
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, `piecesAttendues/${id}`);
  }
}

// =========================================================
// Documents
// =========================================================
export async function createDocument(
  actor: Actor,
  data: Omit<DocumentRecord, 'id' | 'cabinetId' | 'createdBy' | 'createdAt' | 'updatedAt' | 'uploadedByNom'>
): Promise<string> {
  const id = genId('doc');
  try {
    await setDoc(
      doc(db, 'documents', id),
      stripUndefined({
        cabinetId: CABINET_ID,
        clientId: clip(data.clientId, 128) || undefined,
        entrepriseId: data.entrepriseId,
        dossierId: clip(data.dossierId, 128) || undefined,
        exercice: clip(data.exercice, 10),
        periode: clip(data.periode, 30) || undefined,
        categorie: data.categorie,
        nom: clip(data.nom, 200),
        nomFichier: clip(data.nomFichier, 200),
        mimeType: clip(data.mimeType, 120) || undefined,
        tailleOctets: Math.max(0, Math.round(data.tailleOctets)),
        version: Math.max(1, Math.round(data.version || 1)),
        confidentiel: Boolean(data.confidentiel),
        description: clip(data.description, 800) || undefined,
        referenceArchive: clip(data.referenceArchive, 100) || undefined,
        dataUrl: data.dataUrl && data.dataUrl.length <= 255000 ? data.dataUrl : undefined,
        uploadedByNom: clip(actor.name, 120),
        createdBy: actor.uid,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      })
    );
    await logAudit(actor, 'documents', 'upload', id, `Archivage document: ${data.nom} (${data.nomFichier})`);
    return id;
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, `documents/${id}`);
  }
}

export async function removeDocument(actor: Actor, id: string, nom: string): Promise<void> {
  try {
    await deleteDoc(doc(db, 'documents', id));
    await logAudit(actor, 'documents', 'delete', id, `Suppression document: ${nom}`);
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, `documents/${id}`);
  }
}

// =========================================================
// Facturation
// =========================================================
export async function saveFactureDraft(
  actor: Actor,
  data: Omit<Facture, 'id' | 'cabinetId' | 'createdBy' | 'createdAt' | 'updatedAt' | 'montantPaye'>,
  existingId?: string
): Promise<string> {
  const id = existingId || genId('fac');
  const ref = doc(db, 'factures', id);
  const fields = stripUndefined({
    numero: clip(data.numero, 40),
    clientId: data.clientId,
    entrepriseId: data.entrepriseId,
    contratId: clip(data.contratId, 128) || undefined,
    dateEmission: clip(data.dateEmission, 20),
    dateEcheance: clip(data.dateEcheance, 20),
    periode: clip(data.periode, 40) || undefined,
    lignes: data.lignes.slice(0, 40).map((l) => ({
      designation: clip(l.designation, 200),
      quantite: Number(l.quantite) || 0,
      prixUnitaire: Number(l.prixUnitaire) || 0,
      montantHT: Number(l.montantHT) || 0,
    })),
    totalHT: Number(data.totalHT) || 0,
    tvaTaux: Number(data.tvaTaux) || 0,
    totalTVA: Number(data.totalTVA) || 0,
    timbreFiscal: Number(data.timbreFiscal) || 0,
    totalTTC: Number(data.totalTTC) || 0,
    statut: data.statut === 'soumise' ? 'soumise' : 'brouillon',
    modeFacturation: data.modeFacturation,
    notes: clip(data.notes, 1000) || undefined,
    updatedAt: serverTimestamp(),
  });
  try {
    if (existingId) {
      await updateDoc(ref, fields);
      await logAudit(actor, 'facturation', 'update_draft', id, `Modification ${data.type} ${data.numero} (${data.statut})`);
    } else {
      await setDoc(
        ref,
        stripUndefined({
          ...fields,
          type: data.type,
          factureRefId: clip(data.factureRefId, 128) || undefined,
          montantPaye: 0,
          statut: 'brouillon',
          cabinetId: CABINET_ID,
          createdBy: actor.uid,
          createdAt: serverTimestamp(),
        })
      );
      await logAudit(actor, 'facturation', 'create_draft', id, `Création brouillon ${data.type} ${data.numero}`);
    }
    return id;
  } catch (err) {
    handleFirestoreError(err, existingId ? OperationType.UPDATE : OperationType.CREATE, `factures/${id}`);
  }
}

export async function approveAndIssueFacture(
  actor: Actor,
  facture: Facture,
  settings: CabinetSettings
): Promise<string> {
  const settingsRef = doc(db, 'settings', CABINET_ID);
  const facRef = doc(db, 'factures', facture.id);
  const year = (facture.dateEmission || todayISO()).slice(0, 4);
  const prefix =
    facture.type === 'devis'
      ? settings.prefixeDevis || 'DEV'
      : facture.type === 'avoir'
        ? settings.prefixeAvoir || 'AVO'
        : settings.prefixeFacture || 'FAC';

  try {
    const newNumero = await runTransaction(db, async (tx) => {
      const sSnap = await tx.get(settingsRef);
      const currentNum = sSnap.exists()
        ? Number((sSnap.data() as CabinetSettings).prochainNumFacture) || 1
        : 1;
      const finalNumero =
        facture.type === 'facture'
          ? `${prefix}-${year}-${String(currentNum).padStart(4, '0')}`
          : `${prefix}-${year}-${String(currentNum).padStart(4, '0')}`;

      tx.update(facRef, {
        numero: finalNumero,
        statut: 'emise',
        dateEmission: todayISO(),
        validatedBy: actor.uid,
        validatedByNom: clip(actor.name, 120),
        validatedAt: new Date().toISOString(),
        motifRejet: '',
        updatedAt: serverTimestamp(),
      });
      tx.update(settingsRef, {
        prochainNumFacture: currentNum + 1,
        updatedAt: serverTimestamp(),
      });
      return finalNumero;
    });
    await logAudit(actor, 'facturation', 'issue_invoice', facture.id, `Émission définitive ${newNumero} — ${facture.totalTTC.toFixed(2)} DA`);
    return newNumero;
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `factures/${facture.id}`);
  }
}

export async function rejectFacture(actor: Actor, id: string, motif: string): Promise<void> {
  try {
    await updateDoc(doc(db, 'factures', id), {
      statut: 'rejetee',
      motifRejet: clip(motif, 600),
      validatedBy: actor.uid,
      validatedByNom: clip(actor.name, 120),
      validatedAt: new Date().toISOString(),
      updatedAt: serverTimestamp(),
    });
    await logAudit(actor, 'facturation', 'reject_invoice', id, `Rejet facture: ${motif}`);
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `factures/${id}`);
  }
}

export async function removeFactureDraft(actor: Actor, id: string, num: string): Promise<void> {
  try {
    await deleteDoc(doc(db, 'factures', id));
    await logAudit(actor, 'facturation', 'delete_draft', id, `Suppression brouillon: ${num}`);
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, `factures/${id}`);
  }
}

export async function cancelIssuedFacture(actor: Actor, id: string, num: string, motif: string): Promise<void> {
  try {
    await updateDoc(doc(db, 'factures', id), {
      statut: 'annulee',
      motifRejet: clip(motif, 600),
      updatedAt: serverTimestamp(),
    });
    await logAudit(actor, 'facturation', 'cancel_invoice', id, `Annulation ${num}: ${motif}`);
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `factures/${id}`);
  }
}

// =========================================================
// Règlements & Trésorerie
// =========================================================
export async function recordReglement(
  actor: Actor,
  data: Omit<Reglement, 'id' | 'cabinetId' | 'createdBy' | 'createdAt'>,
  factures: Facture[]
): Promise<string> {
  const id = genId('reg');
  const batch = writeBatch(db);
  batch.set(
    doc(db, 'reglements', id),
    stripUndefined({
      cabinetId: CABINET_ID,
      reference: clip(data.reference, 40),
      clientId: data.clientId,
      entrepriseId: clip(data.entrepriseId, 128) || undefined,
      date: clip(data.date, 20),
      montant: Number(data.montant),
      mode: data.mode,
      referencePaiement: clip(data.referencePaiement, 80) || undefined,
      estAvance: Boolean(data.estAvance),
      affectations: data.affectations,
      notes: clip(data.notes, 800) || undefined,
      createdBy: actor.uid,
      createdAt: serverTimestamp(),
    })
  );

  for (const aff of data.affectations) {
    const fac = factures.find((f) => f.id === aff.factureId);
    if (!fac || aff.montant <= 0) continue;
    const newPaid = Math.min(fac.totalTTC, Math.round((fac.montantPaye + aff.montant) * 100) / 100);
    const newStatut = newPaid >= fac.totalTTC - 0.01 ? 'payee' : 'partielle';
    batch.update(doc(db, 'factures', fac.id), {
      montantPaye: newPaid,
      statut: newStatut,
      updatedAt: serverTimestamp(),
    });
  }

  try {
    await batch.commit();
    await logAudit(actor, 'tresorerie', 'record_payment', id, `Encaissement ${data.reference} — ${data.montant.toFixed(2)} DA (${data.mode})`);
    return id;
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, `reglements/${id}`);
  }
}

// =========================================================
// Agenda
// =========================================================
export async function saveAgendaEvent(
  actor: Actor,
  data: Omit<AgendaEvent, 'id' | 'cabinetId' | 'createdBy' | 'createdAt' | 'updatedAt'>,
  existingId?: string
): Promise<string> {
  const id = existingId || genId('agd');
  const ref = doc(db, 'agenda', id);
  const fields = stripUndefined({
    titre: clip(data.titre, 200),
    type: data.type,
    date: clip(data.date, 20),
    heure: clip(data.heure, 10) || undefined,
    clientId: clip(data.clientId, 128) || undefined,
    entrepriseId: clip(data.entrepriseId, 128) || undefined,
    collaborateurId: clip(data.collaborateurId, 128) || undefined,
    collaborateurNom: clip(data.collaborateurNom, 120) || undefined,
    description: clip(data.description, 1000) || undefined,
    statut: data.statut,
    updatedAt: serverTimestamp(),
  });
  try {
    if (existingId) {
      await updateDoc(ref, fields);
    } else {
      await setDoc(ref, {
        ...fields,
        cabinetId: CABINET_ID,
        createdBy: actor.uid,
        createdAt: serverTimestamp(),
      });
    }
    return id;
  } catch (err) {
    handleFirestoreError(err, existingId ? OperationType.UPDATE : OperationType.CREATE, `agenda/${id}`);
  }
}

export async function removeAgendaEvent(id: string): Promise<void> {
  try {
    await deleteDoc(doc(db, 'agenda', id));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, `agenda/${id}`);
  }
}

// =========================================================
// Explicit Demo Seeder (Algerian accounting firm dataset)
// Only invoked via explicit user button click!
// Committed in relational stages so Firestore exists() rules pass.
// =========================================================
export async function seedDemoData(actor: Actor): Promise<void> {
  const month = currentMonthKey();
  const year = month.slice(0, 4);
  const today = todayISO();

  // Stage 1: Exercices, Modèles de tâches, Clients
  const b1 = writeBatch(db);
  b1.set(doc(db, 'exercices', `exo_${Number(year) - 1}`), {
    cabinetId: CABINET_ID,
    annee: String(Number(year) - 1),
    dateDebut: `${Number(year) - 1}-01-01`,
    dateFin: `${Number(year) - 1}-12-31`,
    statut: 'cloture',
    createdBy: actor.uid,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });
  b1.set(doc(db, 'exercices', `exo_${year}`), {
    cabinetId: CABINET_ID,
    annee: year,
    dateDebut: `${year}-01-01`,
    dateFin: `${year}-12-31`,
    statut: 'ouvert',
    createdBy: actor.uid,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });

  const modeles = [
    { id: 'mod_g50', code: 'G50', titreFr: 'Déclaration mensuelle G50 (TVA / IRG / Acomptes)', titreAr: 'التصريح الشهري G50', typeTravail: 'G50', categorie: 'fiscal', periodicite: 'mensuelle', jourEcheance: 20, regimeApplicable: 'reel' },
    { id: 'mod_cnas', code: 'CNAS', titreFr: 'Déclaration cotisations CNAS (DAC)', titreAr: 'تصريح اشتراكات الضمان الاجتماعي CNAS', typeTravail: 'CNAS', categorie: 'social', periodicite: 'mensuelle', jourEcheance: 30, regimeApplicable: 'tous' },
    { id: 'mod_paie', code: 'PAIE', titreFr: 'Établissement des fiches de paie', titreAr: 'إعداد كشوف الأجور', typeTravail: 'PAIE', categorie: 'social', periodicite: 'mensuelle', jourEcheance: 28, regimeApplicable: 'tous' },
    { id: 'mod_ifu', code: 'IFU', titreFr: 'Déclaration prévisionnelle / définitive IFU (G12)', titreAr: 'تصريح الضريبة الجزافية IFU', typeTravail: 'IFU', categorie: 'fiscal', periodicite: 'annuelle', jourEcheance: 30, regimeApplicable: 'ifu' },
    { id: 'mod_bilan', code: 'BILAN', titreFr: 'Préparation bilan et liasse fiscale annuelle', titreAr: 'إعداد الميزانية والحزمة الجبائية السنوية', typeTravail: 'BILAN', categorie: 'comptable', periodicite: 'annuelle', jourEcheance: 30, regimeApplicable: 'reel' },
    { id: 'mod_das', code: 'DAS', titreFr: 'Déclaration annuelle des salaires (DAS)', titreAr: 'التصريح السنوي للأجور DAS', typeTravail: 'DAS', categorie: 'social', periodicite: 'annuelle', jourEcheance: 31, regimeApplicable: 'tous' },
  ];
  for (const m of modeles) {
    b1.set(doc(db, 'modelesTaches', m.id), {
      cabinetId: CABINET_ID,
      code: m.code,
      titreFr: m.titreFr,
      titreAr: m.titreAr,
      typeTravail: m.typeTravail,
      categorie: m.categorie,
      periodicite: m.periodicite,
      jourEcheance: m.jourEcheance,
      regimeApplicable: m.regimeApplicable,
      actif: true,
      createdBy: actor.uid,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  }

  const demoClients = [
    { id: 'cli_demo_1', code: 'CL-001', type: 'morale', nom: 'Groupe Benali Distribution', nomAr: 'مجمع بن علي للتوزيع', wilaya: '16 - Alger', adresse: 'Zone Industrielle Oued Smar, Alger', telephone: '0550 12 34 56', email: 'contact@benali-dist.dz', representant: 'Karim Benali', statut: 'actif' },
    { id: 'cli_demo_2', code: 'CL-002', type: 'morale', nom: 'Atlas BTP & Travaux', nomAr: 'أطلس للأشغال العمومية', wilaya: '31 - Oran', adresse: 'Boulevard de la Soummam, Oran', telephone: '0661 45 78 90', email: 'direction@atlasbtp.dz', representant: 'Sofiane Meziane', statut: 'actif' },
    { id: 'cli_demo_3', code: 'CL-003', type: 'physique', nom: 'Dr. Amel Mansouri', nomAr: 'د. آمال منصوري', wilaya: '25 - Constantine', adresse: 'Cité Zouaghi Slimane, Constantine', telephone: '0770 88 12 34', email: 'a.mansouri@cabinet.dz', representant: 'Amel Mansouri', statut: 'actif' },
    { id: 'cli_demo_4', code: 'CL-004', type: 'morale', nom: 'Numidia Agro Industries', nomAr: 'نوميديا للصناعات الغذائية', wilaya: '19 - Sétif', adresse: 'Zone d\'Activités El Eulma, Sétif', telephone: '0555 90 11 22', email: 'finance@numidia-agro.dz', representant: 'Rachid Khelifi', statut: 'actif' },
  ];
  for (const c of demoClients) {
    b1.set(doc(db, 'clients', c.id), {
      ...c,
      cabinetId: CABINET_ID,
      createdBy: actor.uid,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  }
  await b1.commit();

  // Stage 2: Entreprises
  const b2 = writeBatch(db);
  const demoEnts = [
    { id: 'ent_demo_1', clientId: 'cli_demo_1', raisonSociale: 'SARL El Bahia Import-Export', raisonSocialeAr: 'ش.ذ.م.م الباهية للاستيراد والتصدير', formeJuridique: 'SARL', nif: '002116099123456', nis: '002116099123450', rc: '16/00-0991234B21', ai: '16045123890', wilaya: '16 - Alger', activite: 'Commerce de gros produits alimentaires', codeActivite: '301102', regimeFiscal: 'reel', numCnas: '1608452100', effectif: 24, dateDebutActivite: '2021-03-15', dateCloture: '31/12', statut: 'active' },
    { id: 'ent_demo_2', clientId: 'cli_demo_2', raisonSociale: 'EURL Atlas BTP', raisonSocialeAr: 'م.ش.و.ذ.م.م أطلس للأشغال العمومية', formeJuridique: 'EURL', nif: '001931044567890', nis: '001931044567891', rc: '31/00-0445678B19', ai: '31012445678', wilaya: '31 - Oran', activite: 'Travaux de bâtiment et génie civil', codeActivite: '101101', regimeFiscal: 'reel', numCnas: '3104452211', effectif: 38, dateDebutActivite: '2019-06-01', dateCloture: '31/12', statut: 'active' },
    { id: 'ent_demo_3', clientId: 'cli_demo_3', raisonSociale: 'Cabinet Médical Dr. Mansouri', raisonSocialeAr: 'العيادة الطبية د. منصوري', formeJuridique: 'PP', nif: '198425000112233', nis: '198425000112230', ai: '25009876543', wilaya: '25 - Constantine', activite: 'Médecine générale libérale', regimeFiscal: 'ifu', numCasnos: '2501984122', effectif: 2, dateDebutActivite: '2022-09-10', dateCloture: '31/12', statut: 'active' },
    { id: 'ent_demo_4', clientId: 'cli_demo_4', raisonSociale: 'SPA Numidia Agro', raisonSocialeAr: 'ش.ذ.أ نوميديا للصناعات الغذائية', formeJuridique: 'SPA', nif: '001819077889900', nis: '001819077889901', rc: '19/00-0778899B18', ai: '19003322114', wilaya: '19 - Sétif', activite: 'Transformation agroalimentaire', codeActivite: '107204', regimeFiscal: 'reel', numCnas: '1907788123', effectif: 65, dateDebutActivite: '2018-01-20', dateCloture: '31/12', statut: 'active' },
  ];
  for (const e of demoEnts) {
    b2.set(doc(db, 'entreprises', e.id), {
      ...e,
      cabinetId: CABINET_ID,
      responsableId: actor.uid,
      createdBy: actor.uid,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  }
  await b2.commit();

  // Stage 3: Dossiers & Contrats
  const b3 = writeBatch(db);
  b3.set(doc(db, 'dossiers', 'dos_demo_1'), {
    cabinetId: CABINET_ID, reference: `DOS-${year}-001`, clientId: 'cli_demo_1', entrepriseId: 'ent_demo_1', type: 'comptable', exercice: year, libelle: `Comptabilité & Fiscalité ${year}`, responsableId: actor.uid, responsableNom: actor.name, statut: 'en_cours', createdBy: actor.uid, createdAt: serverTimestamp(), updatedAt: serverTimestamp(),
  });
  b3.set(doc(db, 'dossiers', 'dos_demo_2'), {
    cabinetId: CABINET_ID, reference: `DOS-${year}-002`, clientId: 'cli_demo_2', entrepriseId: 'ent_demo_2', type: 'fiscal', exercice: year, libelle: `Suivi fiscal G50 & IBS ${year}`, responsableId: actor.uid, responsableNom: actor.name, statut: 'en_cours', createdBy: actor.uid, createdAt: serverTimestamp(), updatedAt: serverTimestamp(),
  });
  b3.set(doc(db, 'dossiers', 'dos_demo_3'), {
    cabinetId: CABINET_ID, reference: `DOS-${year}-003`, clientId: 'cli_demo_4', entrepriseId: 'ent_demo_4', type: 'social', exercice: year, libelle: `Paie, CNAS & DAS ${year}`, responsableId: actor.uid, responsableNom: actor.name, statut: 'en_cours', createdBy: actor.uid, createdAt: serverTimestamp(), updatedAt: serverTimestamp(),
  });

  const demoContrats = [
    { id: 'ctr_demo_1', reference: `CTR-${year}-001`, clientId: 'cli_demo_1', entrepriseId: 'ent_demo_1', dateDebut: `${year}-01-01`, periodicite: 'mensuelle', honorairesHT: 45000, tvaTaux: 19, modalitesPaiement: 'Virement bancaire fin de mois', prestations: ['Tenue de comptabilité générale', 'Déclaration mensuelle G50', 'Paie et CNAS (24 salariés)', 'Bilan annuel'], statut: 'actif' },
    { id: 'ctr_demo_2', reference: `CTR-${year}-002`, clientId: 'cli_demo_2', entrepriseId: 'ent_demo_2', dateDebut: `${year}-01-01`, periodicite: 'mensuelle', honorairesHT: 60000, tvaTaux: 19, modalitesPaiement: 'Chèque sous 15 jours', prestations: ['Comptabilité analytique chantiers', 'Déclaration G50 & TVA', 'Déclaration CNAS & CACOBATPH', 'Liasses fiscales IBS'], statut: 'actif' },
    { id: 'ctr_demo_3', reference: `CTR-${year}-003`, clientId: 'cli_demo_3', entrepriseId: 'ent_demo_3', dateDebut: `${year}-01-01`, periodicite: 'annuelle', honorairesHT: 35000, tvaTaux: 19, modalitesPaiement: 'Espèces ou virement', prestations: ['Déclaration IFU (G12)', 'Suivi CASNOS'], statut: 'actif' },
    { id: 'ctr_demo_4', reference: `CTR-${year}-004`, clientId: 'cli_demo_4', entrepriseId: 'ent_demo_4', dateDebut: `${year}-01-01`, periodicite: 'mensuelle', honorairesHT: 95000, tvaTaux: 19, modalitesPaiement: 'Virement à 30 jours', prestations: ['Tenue comptable complète', 'G50 mensuelle', 'Paie & DAS (65 salariés)', 'Reporting trimestriel direction'], statut: 'actif' },
  ];
  for (const ct of demoContrats) {
    b3.set(doc(db, 'contrats', ct.id), {
      ...ct,
      cabinetId: CABINET_ID,
      createdBy: actor.uid,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  }
  await b3.commit();

  // Stage 4: Tâches, Pièces, Factures (draft), Agenda, Client Events
  const b4 = writeBatch(db);
  const demoTaches = [
    { id: 'tch_demo_1', reference: 'G50-001', entrepriseId: 'ent_demo_1', dossierId: 'dos_demo_1', titre: `G50 ${month} — SARL El Bahia`, typeTravail: 'G50', categorie: 'fiscal', periode: month, dateLimite: `${month}-20`, priorite: 'urgente', statut: 'a_valider', origine: 'automatique', montantDeclaration: 485000 },
    { id: 'tch_demo_2', reference: 'G50-002', entrepriseId: 'ent_demo_2', dossierId: 'dos_demo_2', titre: `G50 ${month} — EURL Atlas BTP`, typeTravail: 'G50', categorie: 'fiscal', periode: month, dateLimite: `${month}-12`, priorite: 'haute', statut: 'en_cours', origine: 'automatique', montantDeclaration: 720000 },
    { id: 'tch_demo_3', reference: 'CNAS-003', entrepriseId: 'ent_demo_4', dossierId: 'dos_demo_3', titre: `DAC CNAS ${month} — SPA Numidia Agro`, typeTravail: 'CNAS', categorie: 'social', periode: month, dateLimite: `${month}-28`, priorite: 'normale', statut: 'a_faire', origine: 'automatique', montantDeclaration: 342000 },
    { id: 'tch_demo_4', reference: 'PAIE-004', entrepriseId: 'ent_demo_1', dossierId: 'dos_demo_1', titre: `Paie ${month} — SARL El Bahia (24 sal.)`, typeTravail: 'PAIE', categorie: 'social', periode: month, dateLimite: `${month}-27`, priorite: 'normale', statut: 'en_attente', origine: 'manuelle' },
    { id: 'tch_demo_5', reference: 'BIL-005', entrepriseId: 'ent_demo_4', dossierId: 'dos_demo_3', titre: `Révision états financiers ${year} — Numidia Agro`, typeTravail: 'BILAN', categorie: 'comptable', periode: year, dateLimite: `${year}-12-30`, priorite: 'haute', statut: 'en_cours', origine: 'manuelle' },
  ];
  for (const tk of demoTaches) {
    b4.set(doc(db, 'taches', tk.id), {
      ...tk,
      cabinetId: CABINET_ID,
      assigneeId: actor.uid,
      assigneeNom: actor.name,
      createdBy: actor.uid,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  }

  const demoPieces = [
    { id: 'pce_demo_1', entrepriseId: 'ent_demo_1', periode: month, categorie: 'releves_bancaires', libelle: 'Relevé bancaire BNA — compte principal', statut: 'manquant', relancesCount: 1, derniereRelance: today },
    { id: 'pce_demo_2', entrepriseId: 'ent_demo_2', periode: month, categorie: 'factures_achat', libelle: 'Factures fournisseurs matériaux chantier Nord', statut: 'incomplet', relancesCount: 2, derniereRelance: today },
    { id: 'pce_demo_3', entrepriseId: 'ent_demo_4', periode: month, categorie: 'social', libelle: 'État des absences et heures supplémentaires', statut: 'recu', dateReception: today, recuParNom: actor.name, relancesCount: 0 },
  ];
  for (const p of demoPieces) {
    b4.set(doc(db, 'piecesAttendues', p.id), {
      ...p,
      cabinetId: CABINET_ID,
      createdBy: actor.uid,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  }

  const demoFactures = [
    { id: 'fac_demo_1', type: 'facture', numero: `BR-${year}-01`, clientId: 'cli_demo_1', entrepriseId: 'ent_demo_1', contratId: 'ctr_demo_1', dateEmission: `${month}-01`, dateEcheance: `${month}-15`, periode: month, lignes: [{ designation: `Honoraires comptabilité & fiscalité ${month}`, quantite: 1, prixUnitaire: 45000, montantHT: 45000 }], totalHT: 45000, tvaTaux: 19, totalTVA: 8550, timbreFiscal: 0, totalTTC: 53550, montantPaye: 0, statut: 'brouillon', modeFacturation: 'mensuelle' },
    { id: 'fac_demo_2', type: 'facture', numero: `BR-${year}-02`, clientId: 'cli_demo_2', entrepriseId: 'ent_demo_2', contratId: 'ctr_demo_2', dateEmission: `${month}-02`, dateEcheance: `${month}-16`, periode: month, lignes: [{ designation: `Mission comptable & G50 ${month}`, quantite: 1, prixUnitaire: 60000, montantHT: 60000 }], totalHT: 60000, tvaTaux: 19, totalTVA: 11400, timbreFiscal: 0, totalTTC: 71400, montantPaye: 0, statut: 'brouillon', modeFacturation: 'mensuelle' },
    { id: 'fac_demo_3', type: 'facture', numero: `BR-${year}-03`, clientId: 'cli_demo_4', entrepriseId: 'ent_demo_4', contratId: 'ctr_demo_4', dateEmission: `${month}-03`, dateEcheance: `${month}-28`, periode: month, lignes: [{ designation: `Honoraires forfait mensuel ${month}`, quantite: 1, prixUnitaire: 95000, montantHT: 95000 }], totalHT: 95000, tvaTaux: 19, totalTVA: 18050, timbreFiscal: 0, totalTTC: 113050, montantPaye: 0, statut: 'brouillon', modeFacturation: 'mensuelle' },
  ];
  for (const f of demoFactures) {
    b4.set(doc(db, 'factures', f.id), {
      ...f,
      cabinetId: CABINET_ID,
      createdBy: actor.uid,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  }

  b4.set(doc(db, 'agenda', 'agd_demo_1'), {
    cabinetId: CABINET_ID, titre: 'Rendez-vous clôture — Groupe Benali', type: 'rdv', date: `${month}-22`, heure: '10:00', clientId: 'cli_demo_1', entrepriseId: 'ent_demo_1', collaborateurId: actor.uid, collaborateurNom: actor.name, description: 'Point sur les relevés bancaires et TVA déductible.', statut: 'planifie', createdBy: actor.uid, createdAt: serverTimestamp(), updatedAt: serverTimestamp(),
  });
  b4.set(doc(db, 'agenda', 'agd_demo_2'), {
    cabinetId: CABINET_ID, titre: 'Échéance dépôt G50', type: 'echeance', date: `${month}-20`, heure: '09:00', collaborateurId: actor.uid, collaborateurNom: actor.name, description: 'Contrôle final des déclarations G50 du régime réel.', statut: 'planifie', createdBy: actor.uid, createdAt: serverTimestamp(), updatedAt: serverTimestamp(),
  });

  b4.set(doc(db, 'clientEvents', 'cev_demo_1'), {
    cabinetId: CABINET_ID, clientId: 'cli_demo_1', type: 'appel', titre: 'Relance relevé bancaire BNA', details: 'Promis par le gérant avant la fin de semaine.', date: today, auteurNom: actor.name, createdBy: actor.uid, createdAt: serverTimestamp(),
  });
  await b4.commit();

  // Stage 5: Issue two invoices properly (matching transition rules) & record payment
  const b5 = writeBatch(db);
  b5.update(doc(db, 'factures', 'fac_demo_1'), {
    numero: `FAC-${year}-0001`,
    statut: 'emise',
    validatedBy: actor.uid,
    validatedByNom: actor.name,
    validatedAt: new Date().toISOString(),
    updatedAt: serverTimestamp(),
  });
  b5.update(doc(db, 'factures', 'fac_demo_2'), {
    numero: `FAC-${year}-0002`,
    statut: 'emise',
    validatedBy: actor.uid,
    validatedByNom: actor.name,
    validatedAt: new Date().toISOString(),
    updatedAt: serverTimestamp(),
  });
  b5.update(doc(db, 'factures', 'fac_demo_3'), {
    statut: 'soumise',
    updatedAt: serverTimestamp(),
  });
  b5.update(doc(db, 'settings', CABINET_ID), {
    prochainNumFacture: 3,
    demoSeeded: true,
    updatedAt: serverTimestamp(),
  });
  await b5.commit();

  // Stage 6: Apply partial/full payment & log
  const b6 = writeBatch(db);
  b6.update(doc(db, 'factures', 'fac_demo_1'), {
    montantPaye: 53550,
    statut: 'payee',
    updatedAt: serverTimestamp(),
  });
  b6.update(doc(db, 'factures', 'fac_demo_2'), {
    montantPaye: 35000,
    statut: 'partielle',
    updatedAt: serverTimestamp(),
  });
  b6.set(doc(db, 'reglements', 'reg_demo_1'), {
    cabinetId: CABINET_ID,
    reference: `REG-${year}-001`,
    clientId: 'cli_demo_1',
    entrepriseId: 'ent_demo_1',
    date: today,
    montant: 53550,
    mode: 'virement',
    referencePaiement: 'VIR-BNA-4510',
    estAvance: false,
    affectations: [{ factureId: 'fac_demo_1', numero: `FAC-${year}-0001`, montant: 53550 }],
    createdBy: actor.uid,
    createdAt: serverTimestamp(),
  });
  b6.set(doc(db, 'reglements', 'reg_demo_2'), {
    cabinetId: CABINET_ID,
    reference: `REG-${year}-002`,
    clientId: 'cli_demo_2',
    entrepriseId: 'ent_demo_2',
    date: today,
    montant: 35000,
    mode: 'cheque',
    referencePaiement: 'CHQ-CPA-8841',
    estAvance: false,
    affectations: [{ factureId: 'fac_demo_2', numero: `FAC-${year}-0002`, montant: 35000 }],
    createdBy: actor.uid,
    createdAt: serverTimestamp(),
  });
  await b6.commit();

  await logAudit(actor, 'administration', 'seed_demo', CABINET_ID, 'Initialisation du jeu de données de démonstration algériennes');
}
