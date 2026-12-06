/**
 * Security Rule Verification Specification for PassEntry Firestore Rules.
 * Covers all 12 adversarial payloads defined in security_spec.md.
 */

export interface RuleTestCase {
  id: number;
  name: string;
  operation: 'get' | 'list' | 'create' | 'update' | 'delete';
  path: string;
  actor: 'anonymous' | 'unauthorized_user' | 'unverified_owner' | 'scanner_staff' | 'full_admin';
  payload?: Record<string, unknown>;
  expected: 'PERMISSION_DENIED' | 'ALLOW';
}

export const DIRTY_DOZEN_RULE_TESTS: RuleTestCase[] = [
  {
    id: 1,
    name: 'Unauthenticated visitor cannot read or list student registrations',
    operation: 'list',
    path: '/registrations',
    actor: 'anonymous',
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 2,
    name: 'Unauthorized signed-in Google user cannot read student registrations',
    operation: 'get',
    path: '/registrations/a1b2c3d4e5f6',
    actor: 'unauthorized_user',
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 3,
    name: 'Public student cannot create a registration with checkedIn already true',
    operation: 'create',
    path: '/registrations/a1b2c3d4e5f6',
    actor: 'anonymous',
    payload: { checkedIn: true },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 4,
    name: 'Public student cannot inject shadow fields like isAdmin',
    operation: 'create',
    path: '/registrations/a1b2c3d4e5f6',
    actor: 'anonymous',
    payload: { isAdmin: true },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 5,
    name: 'Public student cannot forge client-supplied createdAt timestamp',
    operation: 'create',
    path: '/registrations/a1b2c3d4e5f6',
    actor: 'anonymous',
    payload: { createdAt: '2020-01-01T00:00:00Z' },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 6,
    name: 'Public student cannot overwrite existing registration (duplicate name+phone)',
    operation: 'update',
    path: '/registrations/a1b2c3d4e5f6',
    actor: 'anonymous',
    payload: { name: 'Overwrite Attempt' },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 7,
    name: 'Non-admin signed-in user cannot add themselves to shared_access',
    operation: 'create',
    path: '/shared_access/attacker_gmail_com',
    actor: 'unauthorized_user',
    payload: { email: 'attacker@gmail.com', role: 'admin' },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 8,
    name: 'Check-in scanner staff cannot delete a registration or manage shared_access',
    operation: 'delete',
    path: '/registrations/a1b2c3d4e5f6',
    actor: 'scanner_staff',
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 9,
    name: 'Check-in scanner staff cannot mutate student name or phone during check-in',
    operation: 'update',
    path: '/registrations/a1b2c3d4e5f6',
    actor: 'scanner_staff',
    payload: { name: 'Tampered Name', checkedIn: true },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 10,
    name: 'Check-in scanner staff cannot revert an already checked-in ticket back to pending',
    operation: 'update',
    path: '/registrations/a1b2c3d4e5f6',
    actor: 'scanner_staff',
    payload: { checkedIn: false },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 11,
    name: 'Unverified email token claiming owner email is denied all admin actions',
    operation: 'list',
    path: '/registrations',
    actor: 'unverified_owner',
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 12,
    name: 'Oversized name field (>100 chars) or invalid document ID is denied',
    operation: 'create',
    path: '/registrations/invalid..id',
    actor: 'anonymous',
    payload: { name: 'A'.repeat(150) },
    expected: 'PERMISSION_DENIED',
  },
];
