export type Lang = 'fr' | 'ar';

export type ModuleKey =
  | 'dashboard'
  | 'clients'
  | 'entreprises'
  | 'dossiers'
  | 'travaux'
  | 'fiscalite'
  | 'social'
  | 'contrats'
  | 'facturation'
  | 'tresorerie'
  | 'documents'
  | 'agenda'
  | 'collaborateurs'
  | 'rapports'
  | 'administration';

export type UserRole = 'admin' | 'chef_bureau' | 'comptable' | 'secretariat';

export interface UserProfile {
  uid: string;
  cabinetId: 'main';
  displayName: string;
  displayNameAr?: string;
  role: UserRole;
  jobTitle?: string;
  initials?: string;
  active: boolean;
  lang: Lang;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface UserPrivate {
  uid: string;
  email: string;
  phone?: string;
  address?: string;
  updatedAt?: unknown;
}

export interface CabinetSettings {
  cabinetId: 'main';
  nomFr: string;
  nomAr: string;
  adresseFr?: string;
  adresseAr?: string;
  telephone?: string;
  email?: string;
  nif?: string;
  nis?: string;
  rc?: string;
  ai?: string;
  tvaDefaut: number;
  prefixeFacture: string;
  prefixeDevis?: string;
  prefixeAvoir?: string;
  prochainNumFacture: number;
  exerciceActif: string;
  rib?: string;
  demoSeeded?: boolean;
  updatedAt?: unknown;
}

export type ClientType = 'physique' | 'morale';
export type ClientStatut = 'prospect' | 'actif' | 'suspendu' | 'archive';

export interface Client {
  id: string;
  cabinetId: 'main';
  code: string;
  type: ClientType;
  nom: string;
  nomAr?: string;
  nomCommercial?: string;
  adresse?: string;
  wilaya?: string;
  telephone?: string;
  email?: string;
  representant?: string;
  statut: ClientStatut;
  observations?: string;
  createdBy: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export type ClientEventType =
  | 'appel'
  | 'rdv'
  | 'demande_doc'
  | 'reclamation'
  | 'relance'
  | 'courrier'
  | 'note';

export interface ClientEvent {
  id: string;
  cabinetId: 'main';
  clientId: string;
  type: ClientEventType;
  titre: string;
  details?: string;
  date: string;
  auteurNom?: string;
  createdBy: string;
  createdAt?: unknown;
}

export type FormeJuridique = 'EURL' | 'SARL' | 'SPA' | 'SNC' | 'PP' | 'AE' | 'AUTRE';
export type RegimeFiscal = 'reel' | 'ifu' | 'simplifie' | 'non_soumis';
export type EntrepriseStatut = 'active' | 'en_creation' | 'en_sommeil' | 'radiee';

export interface Entreprise {
  id: string;
  cabinetId: 'main';
  clientId: string;
  raisonSociale: string;
  raisonSocialeAr?: string;
  formeJuridique: FormeJuridique;
  nomCommercial?: string;
  nif?: string;
  nis?: string;
  rc?: string;
  ai?: string;
  adresseSiege?: string;
  wilaya?: string;
  activite?: string;
  codeActivite?: string;
  regimeFiscal: RegimeFiscal;
  numCnas?: string;
  numCasnos?: string;
  effectif?: number;
  dateDebutActivite?: string;
  dateCloture?: string;
  representant?: string;
  telephone?: string;
  statut: EntrepriseStatut;
  responsableId?: string;
  createdBy: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export type DossierType = 'comptable' | 'fiscal' | 'social' | 'juridique' | 'specifique';
export type DossierStatut = 'ouvert' | 'en_cours' | 'cloture' | 'archive';

export interface Dossier {
  id: string;
  cabinetId: 'main';
  reference: string;
  clientId?: string;
  entrepriseId: string;
  type: DossierType;
  exercice: string;
  libelle?: string;
  responsableId?: string;
  responsableNom?: string;
  statut: DossierStatut;
  notes?: string;
  createdBy: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface Exercice {
  id: string;
  cabinetId: 'main';
  annee: string;
  dateDebut: string;
  dateFin: string;
  statut: 'ouvert' | 'cloture';
  createdBy: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export type Periodicite = 'mensuelle' | 'trimestrielle' | 'annuelle' | 'prestation' | 'forfait';

export interface Contrat {
  id: string;
  cabinetId: 'main';
  reference: string;
  clientId: string;
  entrepriseId: string;
  dateDebut: string;
  dateFin?: string;
  periodicite: Periodicite;
  honorairesHT: number;
  tvaTaux?: number;
  modalitesPaiement?: string;
  prestations: string[];
  statut: 'actif' | 'suspendu' | 'termine' | 'resilie';
  notes?: string;
  createdBy: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export type TypeTravail =
  | 'G50'
  | 'TVA'
  | 'IBS'
  | 'IRG'
  | 'IFU'
  | 'CNAS'
  | 'CASNOS'
  | 'DAS'
  | 'BILAN'
  | 'PAIE'
  | 'COMPTA'
  | 'JURIDIQUE'
  | 'RELANCE'
  | 'DOCUMENTS'
  | 'AUTRE';

export type CategorieTravail = 'fiscal' | 'social' | 'comptable' | 'juridique' | 'administratif';
export type Priorite = 'basse' | 'normale' | 'haute' | 'urgente';
export type TacheStatut =
  | 'a_faire'
  | 'en_cours'
  | 'en_attente'
  | 'a_valider'
  | 'a_corriger'
  | 'validee'
  | 'annulee';

export interface ModeleTache {
  id: string;
  cabinetId: 'main';
  code: string;
  titreFr: string;
  titreAr: string;
  typeTravail: Exclude<TypeTravail, 'RELANCE' | 'DOCUMENTS'>;
  categorie: CategorieTravail;
  periodicite: 'mensuelle' | 'trimestrielle' | 'annuelle' | 'ponctuelle';
  jourEcheance: number;
  regimeApplicable?: 'tous' | 'reel' | 'ifu' | 'simplifie';
  actif: boolean;
  createdBy: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface Tache {
  id: string;
  cabinetId: 'main';
  reference: string;
  entrepriseId: string;
  dossierId?: string;
  contratId?: string;
  titre: string;
  typeTravail: TypeTravail;
  categorie: CategorieTravail;
  periode: string;
  dateLimite: string;
  assigneeId?: string;
  assigneeNom?: string;
  priorite: Priorite;
  statut: TacheStatut;
  origine: 'manuelle' | 'automatique';
  observations?: string;
  commentaireValidation?: string;
  submittedAt?: string;
  validatedBy?: string;
  validatedByNom?: string;
  validatedAt?: string;
  montantDeclaration?: number;
  createdBy: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export type PieceCategorie =
  | 'factures_achat'
  | 'factures_vente'
  | 'releves_bancaires'
  | 'justificatifs'
  | 'social'
  | 'fiscal'
  | 'administratif';

export type PieceStatut = 'manquant' | 'incomplet' | 'a_verifier' | 'recu';

export interface PieceAttendue {
  id: string;
  cabinetId: 'main';
  entrepriseId: string;
  dossierId?: string;
  periode: string;
  categorie: PieceCategorie;
  libelle: string;
  statut: PieceStatut;
  dateReception?: string;
  recuParNom?: string;
  relancesCount: number;
  derniereRelance?: string;
  notes?: string;
  createdBy: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export type DocCategorie =
  | 'comptable'
  | 'fiscal'
  | 'social'
  | 'juridique'
  | 'contrat'
  | 'facture'
  | 'administratif'
  | 'autre';

export interface DocumentRecord {
  id: string;
  cabinetId: 'main';
  clientId?: string;
  entrepriseId: string;
  dossierId?: string;
  exercice: string;
  periode?: string;
  categorie: DocCategorie;
  nom: string;
  nomFichier: string;
  mimeType?: string;
  tailleOctets: number;
  version: number;
  confidentiel: boolean;
  description?: string;
  referenceArchive?: string;
  dataUrl?: string;
  uploadedByNom?: string;
  createdBy: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface LigneFacture {
  designation: string;
  quantite: number;
  prixUnitaire: number;
  montantHT: number;
}

export type FactureType = 'devis' | 'facture' | 'avoir';
export type FactureStatut =
  | 'brouillon'
  | 'soumise'
  | 'emise'
  | 'partielle'
  | 'payee'
  | 'rejetee'
  | 'annulee';

export interface Facture {
  id: string;
  cabinetId: 'main';
  type: FactureType;
  numero: string;
  clientId: string;
  entrepriseId: string;
  contratId?: string;
  dateEmission: string;
  dateEcheance: string;
  periode?: string;
  lignes: LigneFacture[];
  totalHT: number;
  tvaTaux: number;
  totalTVA: number;
  timbreFiscal: number;
  totalTTC: number;
  montantPaye: number;
  statut: FactureStatut;
  modeFacturation: 'mensuelle' | 'annuelle' | 'prestation' | 'forfait';
  validatedBy?: string;
  validatedByNom?: string;
  validatedAt?: string;
  motifRejet?: string;
  notes?: string;
  factureRefId?: string;
  createdBy: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface AffectationReglement {
  factureId: string;
  numero: string;
  montant: number;
}

export type ModePaiement = 'especes' | 'cheque' | 'virement' | 'cib_edahabia' | 'autre';

export interface Reglement {
  id: string;
  cabinetId: 'main';
  reference: string;
  clientId: string;
  entrepriseId?: string;
  date: string;
  montant: number;
  mode: ModePaiement;
  referencePaiement?: string;
  estAvance: boolean;
  affectations: AffectationReglement[];
  notes?: string;
  createdBy: string;
  createdAt?: unknown;
}

export interface AgendaEvent {
  id: string;
  cabinetId: 'main';
  titre: string;
  type: 'rdv' | 'rappel' | 'echeance' | 'reunion';
  date: string;
  heure?: string;
  clientId?: string;
  entrepriseId?: string;
  collaborateurId?: string;
  collaborateurNom?: string;
  description?: string;
  statut: 'planifie' | 'termine' | 'annule';
  createdBy: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface AuditLog {
  id: string;
  cabinetId: 'main';
  actorId: string;
  actorNom: string;
  action: string;
  module: string;
  entityId: string;
  details: string;
  createdAt?: unknown;
}

export const WILAYAS_DZ: { code: string; fr: string; ar: string }[] = [
  { code: '01', fr: '01 - Adrar', ar: '01 - أدرار' },
  { code: '02', fr: '02 - Chlef', ar: '02 - الشلف' },
  { code: '03', fr: '03 - Laghouat', ar: '03 - الأغواط' },
  { code: '04', fr: '04 - Oum El Bouaghi', ar: '04 - أم البواقي' },
  { code: '05', fr: '05 - Batna', ar: '05 - باتنة' },
  { code: '06', fr: '06 - Béjaïa', ar: '06 - بجاية' },
  { code: '07', fr: '07 - Biskra', ar: '07 - بسكرة' },
  { code: '08', fr: '08 - Béchar', ar: '08 - بشار' },
  { code: '09', fr: '09 - Blida', ar: '09 - البليدة' },
  { code: '10', fr: '10 - Bouira', ar: '10 - البويرة' },
  { code: '11', fr: '11 - Tamanrasset', ar: '11 - تمنراست' },
  { code: '12', fr: '12 - Tébessa', ar: '12 - تبسة' },
  { code: '13', fr: '13 - Tlemcen', ar: '13 - تلمسان' },
  { code: '14', fr: '14 - Tiaret', ar: '14 - تيارت' },
  { code: '15', fr: '15 - Tizi Ouzou', ar: '15 - تيزي وزو' },
  { code: '16', fr: '16 - Alger', ar: '16 - الجزائر' },
  { code: '17', fr: '17 - Djelfa', ar: '17 - الجلفة' },
  { code: '18', fr: '18 - Jijel', ar: '18 - جيجل' },
  { code: '19', fr: '19 - Sétif', ar: '19 - سطيف' },
  { code: '20', fr: '20 - Saïda', ar: '20 - سعيدة' },
  { code: '21', fr: '21 - Skikda', ar: '21 - سكيكدة' },
  { code: '22', fr: '22 - Sidi Bel Abbès', ar: '22 - سيدي بلعباس' },
  { code: '23', fr: '23 - Annaba', ar: '23 - عنابة' },
  { code: '24', fr: '24 - Guelma', ar: '24 - قالمة' },
  { code: '25', fr: '25 - Constantine', ar: '25 - قسنطينة' },
  { code: '26', fr: '26 - Médéa', ar: '26 - المدية' },
  { code: '27', fr: '27 - Mostaganem', ar: '27 - مستغانم' },
  { code: '28', fr: '28 - M\'Sila', ar: '28 - المسيلة' },
  { code: '29', fr: '29 - Mascara', ar: '29 - معسكر' },
  { code: '30', fr: '30 - Ouargla', ar: '30 - ورقلة' },
  { code: '31', fr: '31 - Oran', ar: '31 - وهران' },
  { code: '32', fr: '32 - El Bayadh', ar: '32 - البيض' },
  { code: '33', fr: '33 - Illizi', ar: '33 - إليزي' },
  { code: '34', fr: '34 - Bordj Bou Arréridj', ar: '34 - برج بوعريريج' },
  { code: '35', fr: '35 - Boumerdès', ar: '35 - بومرداس' },
  { code: '36', fr: '36 - El Tarf', ar: '36 - الطارف' },
  { code: '37', fr: '37 - Tindouf', ar: '37 - تندوف' },
  { code: '38', fr: '38 - Tissemsilt', ar: '38 - تيسمسيلت' },
  { code: '39', fr: '39 - El Oued', ar: '39 - الوادي' },
  { code: '40', fr: '40 - Khenchela', ar: '40 - خنشلة' },
  { code: '41', fr: '41 - Souk Ahras', ar: '41 - سوق أهراس' },
  { code: '42', fr: '42 - Tipaza', ar: '42 - تيبازة' },
  { code: '43', fr: '43 - Mila', ar: '43 - ميلة' },
  { code: '44', fr: '44 - Aïn Defla', ar: '44 - عين الدفلى' },
  { code: '45', fr: '45 - Naâma', ar: '45 - النعامة' },
  { code: '46', fr: '46 - Aïn Témouchent', ar: '46 - عين تموشنت' },
  { code: '47', fr: '47 - Ghardaïa', ar: '47 - غرداية' },
  { code: '48', fr: '48 - Relizane', ar: '48 - غليزان' },
  { code: '49', fr: '49 - Timimoun', ar: '49 - تيميمون' },
  { code: '50', fr: '50 - Bordj Badji Mokhtar', ar: '50 - برج باجي مختار' },
  { code: '51', fr: '51 - Ouled Djellal', ar: '51 - أولاد جلال' },
  { code: '52', fr: '52 - Béni Abbès', ar: '52 - بني عباس' },
  { code: '53', fr: '53 - In Salah', ar: '53 - عين صالح' },
  { code: '54', fr: '54 - In Guezzam', ar: '54 - عين قزام' },
  { code: '55', fr: '55 - Touggourt', ar: '55 - تقرت' },
  { code: '56', fr: '56 - Djanet', ar: '56 - جانت' },
  { code: '57', fr: '57 - El M\'Ghair', ar: '57 - المغير' },
  { code: '58', fr: '58 - El Meniaa', ar: '58 - المنيعة' },
];
