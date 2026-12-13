# Security Specification & Hardened Invariants

## 1. Data Invariants
1. `config/calculator`: Publicly readable (`get` only); only `super_admin` or `root_admin` may update text/links; ONLY `root_admin` may modify the `layout` field.
2. `analytics_events`: Any visitor can append a strictly schema-validated event with `createdAt == request.time` and zero PII; only active verified admins (`admin`, `super_admin`, `root_admin`) may read; only `super_admin` or `root_admin` may delete batches.
3. `analytics_snapshots`: Only `root_admin` may read/restore; `super_admin` or `root_admin` may create immutable snapshots before clearing.
4. `config_snapshots`: Append-only by `super_admin` or `root_admin`; updates and deletes are strictly forbidden (`false`).
5. `admins`: Only `super_admin` or `root_admin` may manage accounts; a user may read only their own `admins/{email}` document; an unprivileged user cannot self-elevate to `admin` or `super_admin`.
6. `root_admins_v2`: Strictly isolated from `admins`, `super_admin`, and `admin`; accessible exclusively by `root_admin` (`lajneh14@gmail.com` with `email_verified == true`).
7. `admin_audit_logs`, `admin_access_logs`, `root_audit_logs`: Strictly append-only (`update: false, delete: false`). `root_audit_logs` is readable exclusively by `root_admin`.
8. `system_meta`: `emergency_state` is readable via `get` for maintenance mode enforcement and admin freeze checking, and writable exclusively by `root_admin`.

## 2. Dirty Dozen Payloads (Must Return PERMISSION_DENIED)
1. Unauthenticated `update` on `config/calculator`.
2. `super_admin` attempting to modify `config/calculator.layout`.
3. `admin` attempting to update `config/calculator.siteName`.
4. Visitor sending a shadow field (`isAdmin: true`) inside `analytics_events`.
5. Visitor sending a forged past `createdAt` timestamp on `analytics_events`.
6. Authenticated non-admin attempting `list` on `analytics_events`.
7. `super_admin` attempting `get` or `list` on `analytics_snapshots`.
8. `super_admin` attempting `delete` on `config_snapshots`.
9. Regular user attempting `create` on `admins/{email}` to grant themselves `super_admin`.
10. Frozen `super_admin` (when `system_meta/emergency_state.adminsFrozen == true`) attempting any write on `config/calculator`.
11. `super_admin` attempting to read or write `root_admins_v2` or `root_audit_logs`.
12. Unverified email (`email_verified: false`) spoofing the owner email address.
