/**
 * Phase 0 Security Rules Test Specification for CryptoPulse.
 * Verifies all 12 "Dirty Dozen" adversarial payloads are rejected with PERMISSION_DENIED.
 *
 * Run against the Firebase Emulator Suite with @firebase/rules-unit-testing:
 *   npx firebase emulators:exec "npx tsx firestore.rules.test.ts"
 */

export interface DirtyDozenCase {
  id: number;
  name: string;
  actor: 'anonymous' | 'member' | 'spoofed_admin' | 'admin';
  operation: 'get' | 'list' | 'create' | 'update' | 'delete';
  path: string;
  payload?: Record<string, unknown>;
  expected: 'PERMISSION_DENIED';
}

export const DIRTY_DOZEN_TESTS: DirtyDozenCase[] = [
  {
    id: 1,
    name: 'Unauthenticated Signal Read',
    actor: 'anonymous',
    operation: 'get',
    path: '/signals/sig-btc-01',
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 2,
    name: 'Non-Admin Signal Creation',
    actor: 'member',
    operation: 'create',
    path: '/signals/sig-hack',
    payload: {
      pair: 'BTC/USDT',
      direction: 'LONG',
      entry: '96000',
      sl: '94000',
      tp1: '99000',
      timeframe: '1h',
      note: 'Unauthorized',
      status: 'active',
      visibility: 'members',
      authorId: 'member-uid',
    },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 3,
    name: 'Email Spoofing Admin Bypass (email_verified: false)',
    actor: 'spoofed_admin',
    operation: 'create',
    path: '/signals/sig-spoof',
    payload: {
      pair: 'BTC/USDT',
      direction: 'LONG',
      entry: '96000',
      sl: '94000',
      tp1: '99000',
      timeframe: '1h',
      note: 'Spoofed',
      status: 'active',
      visibility: 'members',
      authorId: 'spoof-uid',
    },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 4,
    name: 'Shadow Field Injection on Signal',
    actor: 'admin',
    operation: 'create',
    path: '/signals/sig-ghost',
    payload: {
      pair: 'BTC/USDT',
      direction: 'LONG',
      entry: '96000',
      sl: '94000',
      tp1: '99000',
      timeframe: '1h',
      note: 'Ghost field test',
      status: 'active',
      visibility: 'members',
      authorId: 'admin-uid',
      isVerified: true,
    },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 5,
    name: 'Client Timestamp Forgery',
    actor: 'admin',
    operation: 'create',
    path: '/signals/sig-time',
    payload: {
      pair: 'ETH/USDT',
      direction: 'SHORT',
      entry: '3500',
      sl: '3600',
      tp1: '3300',
      timeframe: '4h',
      note: 'Forged createdAt',
      status: 'active',
      visibility: 'members',
      authorId: 'admin-uid',
      createdAt: '2020-01-01T00:00:00Z',
    },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 6,
    name: 'Author UID Spoofing',
    actor: 'admin',
    operation: 'create',
    path: '/signals/sig-author',
    payload: {
      pair: 'SOL/USDT',
      direction: 'LONG',
      entry: '200',
      sl: '190',
      tp1: '220',
      timeframe: '1h',
      note: 'Wrong authorId',
      status: 'active',
      visibility: 'members',
      authorId: 'someone-else',
    },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 7,
    name: 'ID Poisoning Attack',
    actor: 'admin',
    operation: 'create',
    path: '/signals/invalid id with spaces and $ymbols!',
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 8,
    name: 'Value Poisoning on Status Update',
    actor: 'admin',
    operation: 'update',
    path: '/signals/sig-btc-01',
    payload: {
      status: 'invalid_status_value',
    },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 9,
    name: 'Self-Assigned Admin Escalation',
    actor: 'member',
    operation: 'create',
    path: '/users/member-uid',
    payload: {
      uid: 'member-uid',
      username: 'airi',
      displayName: 'airi',
      role: 'admin',
    },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 10,
    name: 'Cross-User Profile Read',
    actor: 'member',
    operation: 'get',
    path: '/users/other-member-uid',
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 11,
    name: 'Immutable Field Tampering on User Profile',
    actor: 'member',
    operation: 'update',
    path: '/users/member-uid',
    payload: {
      uid: 'hijacked-uid',
      displayName: 'airi',
    },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 12,
    name: 'Unauthorized List on Private Users Collection',
    actor: 'member',
    operation: 'list',
    path: '/users',
    expected: 'PERMISSION_DENIED',
  },
];
