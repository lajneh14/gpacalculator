/**
 * Payload-First Security TDD specification for Firestore Rules.
 * Verifies the 12 adversarial payloads defined in security_spec.md against
 * the ruleset invariants (intended for Firebase Emulator Rules Unit Testing).
 */
export const DIRTY_DOZEN_CASES = [
  { name: '1. Unauthenticated config write', path: 'config/calculator', op: 'write', expected: 'PERMISSION_DENIED' },
  { name: '2. Regular admin config update', path: 'config/calculator', op: 'update', expected: 'PERMISSION_DENIED' },
  { name: '3. Self-assigned super_admin creation', path: 'admins/attackerUid', op: 'create', expected: 'PERMISSION_DENIED' },
  { name: '4. Role inflation against admin invite', path: 'admins/invitedUid', op: 'create', expected: 'PERMISSION_DENIED' },
  { name: '5. Unverified email spoof of bootstrapped super admin', path: 'config/calculator', op: 'write', expected: 'PERMISSION_DENIED' },
  { name: '6. Public list on analytics_events', path: 'analytics_events', op: 'list', expected: 'PERMISSION_DENIED' },
  { name: '7. Ghost field in analytics_events create', path: 'analytics_events/ev1', op: 'create', expected: 'PERMISSION_DENIED' },
  { name: '8. Client-forged timestamp on analytics_events', path: 'analytics_events/ev2', op: 'create', expected: 'PERMISSION_DENIED' },
  { name: '9. Oversized doc ID (>128 chars) or field string', path: 'analytics_events/' + 'a'.repeat(150), op: 'create', expected: 'PERMISSION_DENIED' },
  { name: '10. Unscoped list on admin_invites PII', path: 'admin_invites', op: 'list', expected: 'PERMISSION_DENIED' },
  { name: '11. Regular admin deleting analytics_events', path: 'analytics_events/ev1', op: 'delete', expected: 'PERMISSION_DENIED' },
  { name: '12. Immutable uid/createdAt mutation on admins/{uid}', path: 'admins/user1', op: 'update', expected: 'PERMISSION_DENIED' },
];
