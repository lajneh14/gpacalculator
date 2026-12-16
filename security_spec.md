# Security Specification & Hardened Invariants

## 1. Data Invariants
1. `config/calculator`: Publicly readable (`get` only); only `super_admin` or `root_admin` may update text/links; ONLY `root_admin` may modify the `layout` field.
2. `analytics_events`: Any visitor can append a strictly schema-validated event with `createdAt == request.time` and zero PII; only active verified admins (`admin`, `super_admin`, `root_admin`) may read; only `super_admin` or `root_admin` may delete batches.
3. `analytics_snapshots`: Only `root_admin` may read/restore; `super_admin` or `root_admin` may create immutable snapshots before clearing.
4. `config_snapshots`: Append-only by `super_admin` or `root_admin` (storing both pre-edit and post-edit versions); updates and deletes are strictly forbidden (`false`).
5. `staff_lookup`: `get`-only lookup mapping lowercase staff username to internal `@staff.engvault` auth email; `list` is strictly forbidden (`false`) to prevent enumeration; writable only by `root_admin` or `super_admin`.
6. `admins`: Keyed by Firebase Auth UID (`@staff.engvault`); `root_admin` has full control over `admin` and `super_admin` accounts (usernames, passwords via rotated Auth UIDs, roles, status); `super_admin` may manage `admin` accounts only.
7. `root_admins_v2`: Strictly isolated from `admins`, `super_admin`, and `admin`; accessible exclusively by `root_admin` (`@root.engvault` username/password auth).
8. `admin_audit_logs`, `root_audit_logs`: Strictly append-only (`update: false, delete: false`). `root_audit_logs` is readable exclusively by `root_admin`.
9. `admin_access_logs`: Stores signed-in admin identity and device telemetry only (zero geolocation); `root_admin` may delete legacy records.
10. `system_meta`: `emergency_state`, `root_bootstrap_v2`, and `contact_settings` are readable via `get`; emergency lock state and root bootstrap are writable exclusively by `root_admin`, while `contact_settings` is writable by `root_admin` or active `super_admin`.
11. `contact_messages`: Visitors may only `create` strictly validated contact messages with `status == 'unread'` and `createdAt == request.time`; ONLY `root_admin` or active `super_admin` may read (`get`/`list`), update (`status`, `updatedAt`), or delete contact messages.

## 2. Dirty Dozen Payloads (Must Return PERMISSION_DENIED)
1. Unauthenticated `update` on `config/calculator`.
2. `super_admin` attempting to modify `config/calculator.layout`.
3. `admin` attempting to update `config/calculator.siteName`.
4. Visitor sending a shadow field (`isAdmin: true`) inside `analytics_events` or `contact_messages`.
5. Visitor sending a forged past `createdAt` timestamp on `analytics_events` or `contact_messages`.
6. Unauthenticated or non-admin attempting `list` on `staff_lookup`, `analytics_events`, or `contact_messages`.
7. Regular `admin` attempting `get`, `list`, or `delete` on `analytics_snapshots` or `contact_messages`.
8. Regular `admin` attempting to modify `system_meta/contact_settings` or change the recipient email.
9. Regular `admin` attempting `create` on `admins/{uid}` to escalate to `super_admin`.
10. Frozen `super_admin` (when `system_meta/emergency_state.adminsFrozen == true`) attempting any write on `config/calculator`, `system_meta/contact_settings`, or `contact_messages`.
11. `super_admin` attempting to read or write `root_admins_v2` or `root_audit_logs`.
12. Visitor attempting to `create` a `contact_messages` doc with `status: 'read'` or an oversized 5KB message body.
