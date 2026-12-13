# Security Specification & Payload-First TDD

## 1. Data Invariants
1. `config/calculator` may be read (`get`) publicly, never listed (`list`), and modified (`create`/`update`/`delete`) ONLY by a verified `super_admin` (`lajneh14@gmail.com` verified or an active `super_admin` doc in `/admins/{uid}`).
2. `analytics_events/{eventId}` may be created by visitors with strictly validated schema fields, valid `eventType` enum, `createdAt == request.time`, and bounded string lengths; `get`/`list` are restricted strictly to `isAdmin()`; `update` is forbidden; `delete` is restricted strictly to `isSuperAdmin()`.
3. `admins/{uid}` prevents self-assigned privilege escalation: users may only create their own `/admins/{uid}` doc if they have a verified email matching an active `/admin_invites/{inviteId}` doc with the exact same `role` (or if they are the bootstrapped Super Admin email `lajneh14@gmail.com`). Only `isSuperAdmin()` can list, update roles, or revoke/delete `/admins/{uid}`.
4. `admin_invites/{inviteId}` contains admin email addresses (PII) and is strictly restricted: `get`/`list` allowed only for `isSuperAdmin()` or the verified email holder (`resource.data.email == request.auth.token.email`); writes allowed only for `isSuperAdmin()`.
5. Unverified emails (`email_verified == false`) are rejected from all admin/super-admin privileges.

## 2. The "Dirty Dozen" Attack Payloads (All Must Fail with `PERMISSION_DENIED`)
1. **Unauthenticated Config Mutation**: Anonymous client attempts `setDoc(doc(db, 'config', 'calculator'), ...)` -> DENIED.
2. **Regular Admin Config Mutation**: User with `role: 'admin'` attempts `updateDoc(doc(db, 'config', 'calculator'), ...)` -> DENIED.
3. **Self-Assigned Super Admin Escalation**: Regular user attempts `setDoc(doc(db, 'admins', myUid), { uid: myUid, role: 'super_admin', ... })` without valid invite -> DENIED.
4. **Role Inflation via Invite**: Invited `admin` attempts to claim `role: 'super_admin'` in `/admins/{uid}` -> DENIED.
5. **Email Spoofing Attack**: User with `email: 'lajneh14@gmail.com'` and `email_verified: false` attempts Super Admin read/write -> DENIED.
6. **Public Analytics Scraping**: Unauthenticated or non-admin user runs `getDocs(collection(db, 'analytics_events'))` -> DENIED.
7. **Analytics Ghost Field / Shadow Payload**: Visitor creates `analytics_events/{id}` with extra field `isAdmin: true` -> DENIED (`hasOnly` check).
8. **Analytics Backdated Timestamp**: Visitor creates `analytics_events/{id}` with client timestamp instead of `request.time` -> DENIED.
9. **Oversized ID / String Poisoning**: Visitor writes `analytics_events` with 200-char doc ID or 2000-char `institutionName` -> DENIED.
10. **PII Invite Enumeration**: Non-super-admin authenticated user runs `getDocs(collection(db, 'admin_invites'))` without matching `email == request.auth.token.email` -> DENIED.
11. **Regular Admin Deleting Analytics**: User with `role: 'admin'` attempts `deleteDoc(doc(db, 'analytics_events', id))` -> DENIED.
12. **Immutable Field Tampering**: User attempts to change `createdAt` or `uid` on `/admins/{uid}` during update -> DENIED.
