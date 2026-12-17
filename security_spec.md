# PartyPlay Firestore Security Specification

## 1. Data Invariants
1. **Default-Deny Baseline**: Every unspecified collection or document path is denied by the catch-all rule.
2. **Admin Isolation**: Only a verified Firebase Auth user whose email matches the bootstrapped administrator email (`soufianeekouines@gmail.com` with `email_verified == true`) or who has a verified `admins/{uid}` record can read or write `licenses` and `admins`.
3. **Host Preset Ownership**: A `hostPresets/{presetId}` document can only be created, read, updated, or deleted by its verified owner (`ownerUid == request.auth.uid`), with immutable `ownerUid` and `createdAt`, and server-enforced `request.time` timestamps.
4. **Strict Payload Boundaries**: Every string has bounded `.size()`, every ID matches `^[a-zA-Z0-9_\-]+$`, and every `create`/`update` enforces `hasAll` + `hasOnly` / `affectedKeys().hasOnly()`.
5. **Terminal State Locking**: Once a `licenses/{licenseId}` document reaches `status == 'revoked'`, non-admin mutations are impossible and even admin state transitions are explicitly scoped.

## 2. Dirty Dozen Adversarial Payloads
1. Unauthenticated `get` on `/licenses/lic_1` -> `PERMISSION_DENIED`.
2. Signed-in non-admin user attempting `list` on `/licenses` -> `PERMISSION_DENIED`.
3. Signed-in user with `email_verified == false` attempting to spoof admin email -> `PERMISSION_DENIED`.
4. Non-admin attempting `create` on `/admins/{uid}` (self-escalation) -> `PERMISSION_DENIED`.
5. Host creating a `hostPresets` doc with `ownerUid` set to another user's UID -> `PERMISSION_DENIED`.
6. Host updating a `hostPresets` doc with a shadow field `isAdmin: true` -> `PERMISSION_DENIED`.
7. Host creating a `hostPresets` doc with `title` exceeding 80 characters -> `PERMISSION_DENIED`.
8. Host creating a `hostPresets` doc with a client-forged `createdAt` timestamp != `request.time` -> `PERMISSION_DENIED`.
9. Host updating `ownerUid` or `createdAt` on an existing `hostPresets` doc -> `PERMISSION_DENIED`.
10. Poisoned document ID (`/hostPresets/invalid$$$id` or >128 chars) -> `PERMISSION_DENIED`.
11. Host listing `hostPresets` without `where('ownerUid', '==', uid)` -> `PERMISSION_DENIED`.
12. Creating a `licenses` doc with invalid `licenseType` enum (`"Free"`) or negative `maxInstallations` -> `PERMISSION_DENIED`.
