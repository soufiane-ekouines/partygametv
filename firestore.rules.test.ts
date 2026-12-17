// Security Rules Verification Specification (Dirty Dozen Cases)
// Designed for @firebase/rules-unit-testing against firestore.rules

export const DIRTY_DOZEN_TESTS = [
  { name: 'Unauthenticated license read', path: '/licenses/lic_001', op: 'get', expect: 'PERMISSION_DENIED' },
  { name: 'Non-admin license list', path: '/licenses', op: 'list', expect: 'PERMISSION_DENIED' },
  { name: 'Unverified admin email spoof', path: '/licenses/lic_001', op: 'get', expect: 'PERMISSION_DENIED' },
  { name: 'Self-assigned admin escalation', path: '/admins/attacker', op: 'create', expect: 'PERMISSION_DENIED' },
  { name: 'Cross-user preset creation', path: '/hostPresets/p_1', op: 'create', expect: 'PERMISSION_DENIED' },
  { name: 'Shadow field injection on preset', path: '/hostPresets/p_1', op: 'update', expect: 'PERMISSION_DENIED' },
  { name: 'Oversized title poisoning', path: '/hostPresets/p_1', op: 'create', expect: 'PERMISSION_DENIED' },
  { name: 'Client-forged createdAt timestamp', path: '/hostPresets/p_1', op: 'create', expect: 'PERMISSION_DENIED' },
  { name: 'Immutable ownerUid mutation', path: '/hostPresets/p_1', op: 'update', expect: 'PERMISSION_DENIED' },
  { name: 'Invalid document ID characters', path: '/hostPresets/bad$id', op: 'create', expect: 'PERMISSION_DENIED' },
  { name: 'Unscoped preset list scraping', path: '/hostPresets', op: 'list', expect: 'PERMISSION_DENIED' },
  { name: 'Invalid licenseType enum', path: '/licenses/lic_002', op: 'create', expect: 'PERMISSION_DENIED' },
] as const;
