/**
 * Security Rule Verification Spec — Dirty Dozen Test Matrix
 * Validates that all 12 adversarial payloads defined in security_spec.md
 * are explicitly blocked by firestore.rules invariants.
 */

export interface DirtyDozenCase {
  id: number;
  name: string;
  collection: 'profiles' | 'daily_scores' | 'users';
  operation: 'get' | 'list' | 'create' | 'update' | 'delete';
  expected: 'PERMISSION_DENIED';
  guardEnforced: string;
}

export const DIRTY_DOZEN_CASES: DirtyDozenCase[] = [
  {
    id: 1,
    name: 'Shadow Field Injection (isAdmin: true) on Profile Create',
    collection: 'profiles',
    operation: 'create',
    expected: 'PERMISSION_DENIED',
    guardEnforced: 'isValidProfile -> data.keys().hasOnly(...)',
  },
  {
    id: 2,
    name: 'Unverified Email Profile Write',
    collection: 'profiles',
    operation: 'create',
    expected: 'PERMISSION_DENIED',
    guardEnforced: 'isVerifiedUser() -> request.auth.token.email_verified == true',
  },
  {
    id: 3,
    name: 'Identity Spoofing on Daily Score Submission',
    collection: 'daily_scores',
    operation: 'create',
    expected: 'PERMISSION_DENIED',
    guardEnforced: "data.scoreId == data.dateKey + '_' + request.auth.uid && data.uid == request.auth.uid",
  },
  {
    id: 4,
    name: 'Score Inflation Above 1000 Maximum',
    collection: 'daily_scores',
    operation: 'create',
    expected: 'PERMISSION_DENIED',
    guardEnforced: 'data.score is int && data.score >= 100 && data.score <= 1000',
  },
  {
    id: 5,
    name: 'Immutable Daily Score Tampering via Update',
    collection: 'daily_scores',
    operation: 'update',
    expected: 'PERMISSION_DENIED',
    guardEnforced: 'allow update: if false;',
  },
  {
    id: 6,
    name: 'Score Deletion Farming',
    collection: 'daily_scores',
    operation: 'delete',
    expected: 'PERMISSION_DENIED',
    guardEnforced: 'allow delete: if false;',
  },
  {
    id: 7,
    name: 'Document ID Poisoning (>150 chars or invalid characters)',
    collection: 'profiles',
    operation: 'create',
    expected: 'PERMISSION_DENIED',
    guardEnforced: 'isValidId(userId)',
  },
  {
    id: 8,
    name: 'Backdated Client Timestamp Forgery',
    collection: 'daily_scores',
    operation: 'create',
    expected: 'PERMISSION_DENIED',
    guardEnforced: 'data.createdAt == request.time',
  },
  {
    id: 9,
    name: 'Immutable createdAt Mutation on Profile Update',
    collection: 'profiles',
    operation: 'update',
    expected: 'PERMISSION_DENIED',
    guardEnforced: 'incoming().createdAt == existing().createdAt && affectedKeys().hasOnly(...)',
  },
  {
    id: 10,
    name: 'Cross-User Private State Read / List',
    collection: 'users',
    operation: 'get',
    expected: 'PERMISSION_DENIED',
    guardEnforced: 'isOwner(userId) && allow list: if false;',
  },
  {
    id: 11,
    name: 'Array Type or Length Poisoning in stageTimesMs',
    collection: 'daily_scores',
    operation: 'create',
    expected: 'PERMISSION_DENIED',
    guardEnforced: 'data.stageTimesMs.size() == 3 && data.stageTimesMs[0..2] is int',
  },
  {
    id: 12,
    name: 'Orphaned Daily Score Without Existing Profile',
    collection: 'daily_scores',
    operation: 'create',
    expected: 'PERMISSION_DENIED',
    guardEnforced: 'existsAfter(/databases/$(database)/documents/profiles/$(request.auth.uid))',
  },
];
