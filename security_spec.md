# Security Specification — Gestion Cabinet Pro

## 1. Data Invariants
1. **Default Deny & Master Gate**: Every Firestore document is denied by default (`match /{document=**}`). Only authenticated users with verified emails (`email_verified == true`) and an active profile (`users/{uid}.active == true`) or the bootstrapped admin (`nourdjef5@gmail.com`) may interact with cabinet data.
2. **PII Isolation**: User emails, phones, and addresses live in `usersPrivate/{userId}` and are readable/writable strictly by the owner or an Admin / Chef de bureau. Team-visible metadata lives in `users/{userId}`.
3. **No Self-Assigned Privilege Escalation**: Users creating their own profile cannot set `role` to `admin` or `chef_bureau` unless they are already the bootstrapped admin. Only Admin can modify `role` or `active`.
4. **Immutable Ownership & Timestamps**: `createdBy`, `cabinetId`, and `createdAt` cannot be modified after creation. `createdAt` and `updatedAt` must equal `request.time`.
5. **Relational Integrity**: On create, `entreprises.clientId` must exist in `clients`, `dossiers.entrepriseId` must exist in `entreprises`, `taches.entrepriseId` must exist in `entreprises`, `contrats.entrepriseId` must exist in `entreprises`, `factures.entrepriseId` must exist in `entreprises`, `piecesAttendues.entrepriseId` must exist in `entreprises`.
6. **Terminal State Locking — Travaux**: A task with `statut == 'validee'` cannot be edited by non-managers. Only `admin` or `chef_bureau` may validate a task (`statut` -> `'validee'` / `'a_corriger'`) or reopen it.
7. **Terminal State Locking — Facturation**: Once a `facture` is `emise`, `partielle`, `payee`, or `annulee`, its lines, totals, number, and client cannot be modified or deleted by standard collaborators. Only payment progress (`montantPaye`, `statut`) or controlled Admin/Chef actions are permitted.
8. **Append-Only Audit Log**: `journalAudit` records cannot be updated or deleted by anyone (including admins). `actorId` must equal `request.auth.uid`.
9. **Path Variable Hardening & Strict Key Validation**: Every single-doc operation validates `isValidId(id)`. Every `create` checks `keys().hasAll(...) && keys().hasOnly(...)`. Every `update` invokes `isValid[Entity](incoming())` and checks `affectedKeys().hasOnly(...)`. Every string has a `.size()` bound.
10. **Secure List Queries**: Every `allow list` explicitly checks `resource.data.cabinetId == 'main'` combined with `isFirmMember()` (or ownership/manager checks for `usersPrivate`).

## 2. The "Dirty Dozen" Attack Payloads
1. **Self-Admin Escalation**: New user tries to create `/users/{uid}` with `{ role: "admin" }` → `PERMISSION_DENIED`.
2. **Email Spoofing**: Unverified token (`email_verified: false`) claims `email: "nourdjef5@gmail.com"` → `PERMISSION_DENIED`.
3. **Shadow Field Injection**: Creating a `/clients/{id}` with an extra field `{ isVipHack: true }` → `PERMISSION_DENIED`.
4. **Value Poisoning on Update**: Updating `/taches/{id}` with `{ statut: "en_cours", priorite: 99999 }` → `PERMISSION_DENIED`.
5. **Cross-User PII Read**: Collaborator reads `/usersPrivate/{otherUid}` → `PERMISSION_DENIED`.
6. **Client-Side Timestamp Forgery**: Creating `/clients/{id}` with `createdAt: "2020-01-01T00:00:00Z"` instead of `serverTimestamp()` → `PERMISSION_DENIED`.
7. **Tampering Validated Task**: Comptable updates a task where `existing().statut == "validee"` → `PERMISSION_DENIED`.
8. **Unauthorized Invoice Emission**: Comptable updates `/factures/{id}` from `brouillon` directly to `emise` → `PERMISSION_DENIED`.
9. **Deleting Issued Invoice**: Any user attempts `delete` on `/factures/{id}` where `statut == "emise"` → `PERMISSION_DENIED`.
10. **Audit Log Erasure**: Admin attempts `delete` or `update` on `/journalAudit/{id}` → `PERMISSION_DENIED`.
11. **ID Poisoning**: Creating `/clients/` with a 200-char or symbol-injected ID (`../../etc/passwd`) → `PERMISSION_DENIED`.
12. **Orphaned Enterprise**: Creating `/entreprises/{id}` pointing to a non-existent `clientId: "ghost_client"` → `PERMISSION_DENIED`.
