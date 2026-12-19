# Cahier des charges --- Gestion Cabinet Pro

**Version :** 1.4\
**Date :** 18 décembre 2026\
**Statut :** Cahier des charges fonctionnel et technique préliminaire\
**Nom de travail :** GESTION CABINET PRO

------------------------------------------------------------------------

## 1. Présentation du projet

Le projet consiste à développer un logiciel de gestion complète destiné
à un bureau comptable en Algérie.

L'application doit centraliser la gestion des clients, des entreprises,
des dossiers, des travaux comptables et fiscaux, des échéances, des
collaborateurs, des documents, des contrats, de la facturation et des
règlements.

Le logiciel doit être autonome et indépendant d'ELBASSIT COMPTA.

### 1.1 Objectifs

-   Centraliser les informations du cabinet et de ses clients.
-   Organiser et suivre les missions confiées au cabinet.
-   Automatiser la création des tâches récurrentes lorsque les règles
    sont définies.
-   Permettre l'ajout manuel de tâches exceptionnelles.
-   Contrôler et valider les travaux réalisés.
-   Gérer les contrats, les honoraires, les factures et les règlements.
-   Archiver les documents et conserver l'historique des opérations.
-   Donner aux responsables une vue globale de l'activité du cabinet.

## 2. Décisions validées

  -----------------------------------------------------------------------
  Sujet                               Décision
  ----------------------------------- -----------------------------------
  Plateforme                          Windows et Web

  Nombre de postes prévu              5 postes

  Utilisateurs                        Plusieurs utilisateurs simultanés

  Périmètre                           Gestion complète du bureau
                                      comptable

  Hébergement                         Serveur local existant

  Système du serveur                  Windows

  Fonctionnement sans Internet        Obligatoire

  Base de données                     PostgreSQL proposé

  Serveur applicatif                  Python / FastAPI proposé

  Interface                           React proposé

  Application Windows                 Tauri proposé, à confirmer lors du
                                      choix technique final

  Création des travaux                Mixte : automatique et manuelle

  Validation des travaux              Obligatoire par le responsable

  Intégration ELBASSIT                Aucune intégration ; logiciel
                                      indépendant

  Facturation                         Mixte : mensuelle, annuelle et à la
                                      prestation

  Émission des factures               Préparation par collaborateur,
                                      validation par responsable

  Langue de l'interface               À confirmer ; français/arabe
                                      recommandé
  -----------------------------------------------------------------------

Les technologies indiquées constituent une proposition d'architecture et
devront être vérifiées selon les caractéristiques du serveur existant et
les compétences disponibles.

## 3. Architecture technique cible

### 3.1 Principe général

L'application fonctionne sur le réseau local du cabinet. Le serveur
Windows héberge l'application, la base de données et les documents. Les
cinq postes accèdent à l'application par navigateur ou par une
application de bureau.

``` text
                  SERVEUR WINDOWS EXISTANT
        +------------------------------------------+
        | Application / API                        |
        | Base de données PostgreSQL               |
        | Stockage des documents                   |
        | Sauvegardes et journaux                   |
        +------------------------------------------+
                         |
                  Réseau local LAN
          +--------------+--------------+
          |              |              |
       Poste 1         Poste 2        Poste 3
          |              |              |
       Poste 4         Poste 5
```

### 3.2 Fonctionnement hors ligne

Le fonctionnement normal du logiciel ne doit nécessiter aucune connexion
Internet. Les postes doivent pouvoir accéder au serveur par le réseau
local, même si la connexion Internet du cabinet est interrompue.

Une panne du serveur ou du réseau local empêchera toutefois l'accès
centralisé jusqu'au rétablissement du service. Une procédure de
sauvegarde et de restauration est donc indispensable.

### 3.3 Sécurité et sauvegarde

-   Comptes individuels pour chaque utilisateur.
-   Mots de passe stockés sous forme de hachage sécurisé.
-   Droits d'accès attribués selon les rôles et les dossiers.
-   Journalisation des connexions et des opérations sensibles.
-   Protection des documents confidentiels.
-   Sauvegarde quotidienne automatisée de la base de données.
-   Copie des sauvegardes sur un support distinct.
-   Deuxième copie périodique sur un support physiquement séparé.
-   Tests périodiques de restauration.
-   Protection électrique du serveur recommandée (onduleur).
-   Accès réseau limité aux postes et services autorisés.

## 4. Modules fonctionnels

  -----------------------------------------------------------------------
  Code                    Module                  Fonctionnalités
                                                  principales
  ----------------------- ----------------------- -----------------------
  M01                     Tableau de bord         Indicateurs, alertes,
                                                  tâches et échéances

  M02                     Clients                 Création, recherche,
                                                  modification et
                                                  archivage

  M03                     Entreprises             Identité juridique,
                                                  fiscale et
                                                  administrative

  M04                     Dossiers                Dossiers comptables,
                                                  fiscaux et sociaux

  M05                     Travaux                 Création, affectation,
                                                  suivi et validation

  M06                     Fiscalité               Déclarations,
                                                  obligations et
                                                  échéances

  M07                     Social                  Salaires, déclarations
                                                  sociales et personnel

  M08                     Contrats                Missions, prestations,
                                                  périodicité et
                                                  honoraires

  M09                     Facturation             Devis, factures, avoirs
                                                  et validation

  M10                     Trésorerie              Encaissements, avances,
                                                  impayés et relances

  M11                     Documents               Classement, recherche
                                                  et archivage

  M12                     Agenda                  Rendez-vous, rappels et
                                                  échéances

  M13                     Collaborateurs          Utilisateurs, rôles et
                                                  affectations

  M14                     Rapports                Statistiques, éditions
                                                  et exports

  M15                     Administration          Paramètres, exercices,
                                                  sécurité et sauvegardes
  -----------------------------------------------------------------------

## 5. Gestion des clients et des entreprises

### 5.1 Principe de séparation

Le client, l'entreprise, le dossier et le contrat sont des objets
distincts.

Un client peut être une personne physique ou une personne morale qui
confie une ou plusieurs missions au cabinet. Un client peut être associé
à plusieurs entreprises. Chaque entreprise peut posséder plusieurs
dossiers, exercices et missions.

### 5.2 Fiche client

Champs à prévoir :

-   Identifiant interne unique.
-   Type de client : personne physique ou morale.
-   Nom ou raison sociale.
-   Nom commercial, le cas échéant.
-   Adresse.
-   Téléphone et adresse électronique.
-   Contacts et représentants.
-   Date de création de la fiche.
-   Statut : prospect, actif, suspendu ou archivé.
-   Observations internes.

### 5.3 Fiche entreprise

-   Raison sociale.
-   Forme juridique : EURL, SARL, SPA, personne physique, etc.
-   Nom commercial.
-   NIF.
-   NIS.
-   Numéro du registre de commerce.
-   Article d'imposition, le cas échéant.
-   Adresse du siège.
-   Établissements secondaires.
-   Activité et code d'activité.
-   Régime fiscal.
-   Informations sociales utiles.
-   Date de début d'activité.
-   Date de clôture de l'exercice.
-   Coordonnées des représentants.
-   Statut de l'entreprise.

Les identifiants administratifs doivent être contrôlés selon les règles
applicables, sans supposer qu'un champ est toujours obligatoire pour
toutes les formes juridiques.

## 6. Gestion des dossiers et des missions

Une entreprise peut avoir plusieurs dossiers :

-   Dossier comptable.
-   Dossier fiscal.
-   Dossier social.
-   Dossier juridique ou administratif.
-   Autres missions spécifiques.

Chaque dossier doit comporter un responsable, un exercice ou une
période, un statut, des documents associés et un historique.

Les exercices comptables doivent être gérés séparément afin de conserver
les archives des années précédentes.

## 7. Gestion des travaux

### 7.1 Création mixte

Le logiciel doit prendre en charge deux modes de création.

**Génération automatique :** - À partir du régime fiscal et social. - À
partir des prestations prévues au contrat. - À partir de la périodicité
configurée. - À partir de l'exercice et du calendrier des obligations. -
À partir de modèles de tâches paramétrables.

**Création manuelle :** - Tâche exceptionnelle. - Demande de
documents. - Régularisation. - Contrôle comptable. - Mission
ponctuelle. - Relance client. - Toute autre tâche autorisée.

Les échéances légales doivent être paramétrables et mises à jour selon
les textes applicables. Le logiciel ne doit pas figer des dates fiscales
supposées universelles.

### 7.2 Circuit de traitement

1.  Création automatique ou manuelle.
2.  Affectation à un collaborateur.
3.  Réalisation du travail.
4.  Ajout des observations et justificatifs.
5.  Soumission au responsable.
6.  Contrôle par le responsable.
7.  Validation ou retour pour correction.

### 7.3 Statuts

-   À faire.
-   En cours.
-   En attente d'informations.
-   À valider.
-   À corriger.
-   Validée.
-   Annulée.

Une tâche validée ne peut pas être modifiée silencieusement. Toute
réouverture ou correction doit être historisée.

### 7.4 Données d'une tâche

-   Référence unique.
-   Entreprise et dossier concernés.
-   Type de travail.
-   Période concernée.
-   Date de création.
-   Date limite.
-   Collaborateur responsable.
-   Priorité.
-   Statut.
-   Date de soumission.
-   Responsable de validation.
-   Date de validation.
-   Observations et pièces jointes.
-   Historique des changements.

## 8. Gestion fiscale et sociale

Le logiciel doit permettre de suivre les obligations applicables à
chaque entreprise, selon son régime et les missions réellement confiées
au cabinet.

Exemples de travaux à prévoir, selon le cas :

-   G50.
-   TVA.
-   IBS.
-   IRG.
-   IFU.
-   Déclarations sociales.
-   DAS.
-   Préparation du bilan annuel.
-   États financiers.
-   Autres déclarations et obligations.

Le logiciel est un outil de suivi et de pilotage. Il ne doit pas
considérer qu'une déclaration est prise en charge par le cabinet si elle
ne figure pas dans le contrat ou dans les missions attribuées.

## 9. Gestion des pièces manquantes

Pour chaque entreprise et chaque période, le logiciel doit suivre les
documents reçus, manquants ou à vérifier.

Exemples :

-   Factures d'achat.
-   Factures de vente.
-   Relevés bancaires.
-   Pièces justificatives.
-   Documents sociaux.
-   Déclarations antérieures.
-   Documents administratifs.

Fonctions attendues :

-   Liste des pièces attendues.
-   Statut reçu / manquant / incomplet / à vérifier.
-   Date de réception.
-   Utilisateur ayant enregistré la réception.
-   Document numérique associé.
-   Relance interne ou client.
-   Historique des demandes.

## 10. Historique des relations clients

Le logiciel doit conserver les événements utiles à la relation avec le
client :

-   Appels téléphoniques.
-   Rendez-vous.
-   Demandes de documents.
-   Réclamations.
-   Relances.
-   Courriers et échanges.
-   Observations internes.

Chaque événement doit être daté et associé à l'utilisateur qui l'a
enregistré.

## 11. Contrats et prestations

Chaque contrat doit préciser :

-   Client et entreprise concernés.
-   Date de début et, le cas échéant, date de fin.
-   Prestations incluses.
-   Périodicité.
-   Honoraires.
-   Conditions de facturation.
-   Modalités de paiement.
-   Statut du contrat.
-   Documents contractuels.

Les tâches récurrentes peuvent être générées à partir des prestations
actives du contrat.

## 12. Facturation du cabinet

### 12.1 Modes de facturation

-   Mensuelle.
-   Annuelle.
-   À la prestation.
-   Forfait personnalisé.

### 12.2 Circuit de validation

1.  Un collaborateur prépare une facture.
2.  La facture est enregistrée en brouillon.
3.  Elle est soumise au responsable.
4.  Le responsable vérifie les informations et les montants.
5.  Il valide ou rejette la facture.
6.  Après validation, la facture est émise et reçoit sa numérotation
    définitive.

### 12.3 Fonctions

-   Devis.
-   Factures.
-   Avoirs.
-   Gestion HT, TVA et TTC.
-   Taux de TVA paramétrables.
-   Encaissements partiels ou totaux.
-   Avances.
-   Échéanciers.
-   Créances et impayés.
-   Relances.
-   Export PDF et Excel.
-   Historique des opérations.

### 12.4 Règles de contrôle

Une facture émise ne doit pas être supprimée ou modifiée librement. Les
corrections doivent suivre une procédure contrôlée et historisée,
conformément aux règles applicables.

La numérotation doit être cohérente, chronologique et paramétrable selon
les exigences légales. Les mentions obligatoires et paramètres fiscaux
doivent pouvoir être adaptés aux évolutions réglementaires algériennes.

## 13. Gestion des règlements et de la trésorerie

-   Enregistrement des règlements.
-   Règlements partiels.
-   Règlements multiples affectés à plusieurs factures.
-   Avances clients.
-   Reste à payer.
-   Historique par client et par facture.
-   Liste des créances échues.
-   État des encaissements par période.
-   Relances des clients débiteurs.

## 14. Gestion documentaire

Le logiciel doit permettre de classer les documents par client,
entreprise, dossier, exercice, catégorie et période.

Fonctions :

-   Import de fichiers.
-   Consultation et téléchargement.
-   Recherche par nom, catégorie ou période.
-   Gestion des versions si nécessaire.
-   Droits d'accès.
-   Historique de dépôt et de consultation pour les documents sensibles.
-   Sauvegarde des fichiers avec la base de données.

Les fichiers doivent être stockés dans un emplacement contrôlé sur le
serveur, et non dans des dossiers personnels dispersés sur les postes.

## 15. Utilisateurs et droits

Profils proposés :

  -----------------------------------------------------------------------
  Profil                              Autorisations principales
  ----------------------------------- -----------------------------------
  Administrateur                      Configuration technique et accès
                                      global

  Chef de bureau                      Supervision, validation et gestion
                                      globale

  Comptable                           Gestion des dossiers attribués et
                                      préparation des travaux

  Secrétariat                         Clients, documents, rendez-vous et
                                      tâches autorisées
  -----------------------------------------------------------------------

Les droits doivent être configurables par module et, si nécessaire, par
entreprise ou dossier.

Chaque utilisateur dispose de son propre compte. Les opérations
importantes doivent être associées à l'identité de leur auteur.

## 16. Tableau de bord et rapports

Le tableau de bord doit présenter notamment :

-   Nombre de clients actifs.
-   Nombre d'entreprises suivies.
-   Travaux à faire.
-   Travaux en cours.
-   Travaux en retard.
-   Travaux en attente de validation.
-   Échéances à venir.
-   Factures émises.
-   Encaissements.
-   Créances clients.
-   Activité par collaborateur.

Les chiffres du tableau de bord doivent être calculés à partir des
données réelles et filtrables par période, entreprise ou collaborateur
selon les droits.

## 17. Agenda et notifications

-   Calendrier des échéances.
-   Rendez-vous clients.
-   Rappels internes.
-   Alertes de retard.
-   Alertes de tâches à valider.
-   Notifications de pièces manquantes.
-   Filtres par collaborateur et par entreprise.

Les notifications internes doivent fonctionner sans Internet.

## 18. Indépendance vis-à-vis d'ELBASSIT COMPTA

Le logiciel de gestion du cabinet est totalement indépendant d'ELBASSIT
COMPTA.

Sont exclus du périmètre initial :

-   Synchronisation automatique.
-   Connexion directe à la base de données ELBASSIT.
-   Dépendance à son installation.
-   Échanges automatiques de données.

Le logiciel doit fonctionner de manière autonome, que ELBASSIT soit
installé ou non.

## 19. Modèle de données préliminaire

Tables principales proposées :

  Table                     Rôle
  ------------------------- ----------------------------------------
  CLIENTS                   Personnes et clients du cabinet
  ENTREPRISES               Entités juridiques suivies
  CONTACTS                  Contacts des clients et entreprises
  ETABLISSEMENTS            Établissements secondaires
  UTILISATEURS              Comptes utilisateurs
  ROLES                     Profils et rôles
  PERMISSIONS               Autorisations
  DOSSIERS                  Dossiers de gestion
  EXERCICES                 Exercices comptables
  CONTRATS                  Contrats de mission
  PRESTATIONS               Prestations contractuelles
  MODELES_TACHES            Modèles de travaux récurrents
  TACHES                    Travaux à réaliser
  VALIDATIONS               Décisions de validation
  ECHEANCES                 Obligations et dates limites
  PIECES_ATTENDUES          Documents attendus
  DOCUMENTS                 Fichiers archivés
  EVENEMENTS_CLIENTS        Historique des échanges
  DEVIS                     Devis du cabinet
  FACTURES                  Factures émises
  LIGNES_FACTURES           Détail des factures
  AVOIRS                    Avoirs et corrections
  REGLEMENTS                Paiements reçus
  AFFECTATIONS_REGLEMENTS   Affectation des paiements aux factures
  JOURNAL_AUDIT             Historique des opérations sensibles
  PARAMETRES                Paramètres généraux

Ce modèle est préliminaire. Le schéma relationnel détaillé, les clés
primaires, les clés étrangères, les contraintes d'intégrité et les index
seront définis pendant la conception technique.

## 20. Interface utilisateur

L'interface doit être :

-   Sobre et professionnelle.
-   Simple à prendre en main.
-   Adaptée aux écrans Windows.
-   Utilisable au clavier et à la souris.
-   Dotée d'une recherche rapide.
-   Organisée autour d'un menu principal.
-   Adaptée à plusieurs centaines d'entreprises.
-   Disponible en français et en arabe si cette option est confirmée.

Écrans principaux à concevoir :

1.  Connexion.
2.  Tableau de bord.
3.  Liste et fiche client.
4.  Liste et fiche entreprise.
5.  Dossiers et exercices.
6.  Liste et fiche tâche.
7.  Calendrier des échéances.
8.  Gestion des pièces manquantes.
9.  Contrats et prestations.
10. Facturation et règlements.
11. Documents.
12. Utilisateurs et droits.
13. Rapports.
14. Paramètres et sauvegardes.

## 21. Exigences non fonctionnelles

-   Utilisation simultanée par cinq postes au minimum.
-   Données centralisées.
-   Transactions sécurisées pour éviter les incohérences en cas d'accès
    simultanés.
-   Sauvegarde et restauration testées.
-   Journalisation des actions sensibles.
-   Gestion des erreurs et des interruptions.
-   Temps de réponse adapté à une utilisation quotidienne.
-   Maintenance centralisée.
-   Fonctionnement normal sans Internet.
-   Possibilité d'évolution du nombre de postes et du volume de données.

## 22. Points restant à décider

Les éléments suivants ne sont pas encore définitivement arrêtés :

1.  Langue de l'interface : français uniquement ou français/arabe.
2.  Caractéristiques matérielles du serveur existant : processeur, RAM,
    stockage et version de Windows.
3.  Accès distant éventuel à l'avenir.
4.  Politique détaillée de conservation et d'archivage.
5.  Modèles exacts des documents et états à imprimer.
6.  Règles détaillées de numérotation et de validation des factures.
7.  Détail du modèle de données et des écrans.
8.  Stratégie de déploiement, de mise à jour et de maintenance.

## 23. Proposition de phases de réalisation

### Phase 1 --- Analyse et conception

-   Finalisation du cahier des charges.
-   Modèle conceptuel et relationnel de données.
-   Définition des rôles et permissions.
-   Maquettes des écrans.

### Phase 2 --- Socle technique

-   Installation du serveur applicatif.
-   Mise en place de PostgreSQL.
-   Authentification et gestion des utilisateurs.
-   Journalisation et sauvegardes.

### Phase 3 --- Gestion administrative

-   Clients.
-   Entreprises.
-   Contacts.
-   Dossiers.
-   Exercices.
-   Contrats et prestations.

### Phase 4 --- Gestion opérationnelle

-   Tâches automatiques et manuelles.
-   Affectations.
-   Échéances.
-   Pièces manquantes.
-   Circuit de validation.
-   Agenda et notifications.

### Phase 5 --- Gestion financière

-   Devis.
-   Factures.
-   Validation des factures.
-   Règlements.
-   Créances et rapports financiers.

### Phase 6 --- Documents et rapports

-   Archivage.
-   Recherche documentaire.
-   Exports PDF et Excel.
-   Tableaux de bord et statistiques.

### Phase 7 --- Tests et déploiement

-   Tests multi-utilisateurs.
-   Tests hors ligne.
-   Tests de sauvegarde et de restauration.
-   Tests des droits d'accès.
-   Installation sur le serveur Windows.
-   Déploiement sur les cinq postes.
-   Formation des utilisateurs.

------------------------------------------------------------------------

## 24. Principe directeur du projet

Le logiciel doit être un outil de pilotage complet du cabinet comptable,
et non un simple répertoire de clients.

Il doit permettre au responsable de savoir, à tout moment :

-   Quels clients sont suivis par le cabinet.
-   Quelles missions sont prévues pour chaque entreprise.
-   Quels documents sont manquants.
-   Quels travaux doivent être réalisés.
-   Qui est responsable de chaque travail.
-   Quels travaux attendent une validation.
-   Quelles factures sont émises ou impayées.
-   Quelle est la charge de travail de chaque collaborateur.

**Fin du cahier des charges préliminaire --- Version 1.4.**
