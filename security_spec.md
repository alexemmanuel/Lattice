# Lattice Security Specification (Phase 0: Payload-First Security TDD)

## 1. Data Invariants

1. **Identity Binding**: Every `profiles/{userId}`, `users/{userId}`, and `daily_scores/{scoreId}` write must be performed by an authenticated user with `request.auth.token.email_verified == true` and matching `uid == request.auth.uid`.
2. **One Submission Per Day**: Every `daily_scores/{scoreId}` document ID must deterministically equal `{dateKey}_{request.auth.uid}`, preventing duplicate daily entries.
3. **Immutability & Terminal Lock**: Once a `daily_scores/{scoreId}` document is created with `status == 'submitted'`, it can never be updated or deleted by any client.
4. **Atomic Profile Sync**: Creating a `daily_scores/{scoreId}` document requires the user's `profiles/{uid}` document to exist after the transaction/batch (`existsAfter`).
5. **PII Isolation**: Public `profiles/{userId}` and `daily_scores/{scoreId}` contain zero PII (no email, phone, or address). Private preferences live exclusively in `users/{userId}` with owner-only `get` and `list: false`.
6. **Zero Blanket List Queries**: `allow list` on `profiles` and `daily_scores` enforces `resource.data.isPublic == true`; `allow list` on `users` is `false`.
7. **Temporal Integrity**: All `createdAt` and `updatedAt` fields must equal `request.time`; `createdAt` is immutable on updates.

## 2. The "Dirty Dozen" Adversarial Payloads

1. **Shadow Field Injection on Profile Create**: Adding `"isAdmin": true` to `/profiles/{uid}` create payload -> `PERMISSION_DENIED`.
2. **Unverified Email Write**: Authenticated user with `email_verified: false` creating `/profiles/{uid}` -> `PERMISSION_DENIED`.
3. **Identity Spoofing on Daily Score**: User A attempting to write `/daily_scores/2026-12-01_userB` with `uid: "userB"` -> `PERMISSION_DENIED`.
4. **Score Inflation / Out-of-Bounds**: Submitting `score: 9999` (above max 1000) to `/daily_scores/{date}_{uid}` -> `PERMISSION_DENIED`.
5. **Immutable Score Tampering**: Updating `score` or `totalTimeMs` on an already-submitted `/daily_scores/{date}_{uid}` -> `PERMISSION_DENIED`.
6. **Score Deletion Farming**: Deleting `/daily_scores/{date}_{uid}` to retry the daily puzzle -> `PERMISSION_DENIED`.
7. **ID Poisoning**: Creating `/profiles/` with a 200-char junk ID or special characters `../admin` -> `PERMISSION_DENIED`.
8. **Fake Client Timestamp**: Setting `createdAt` to a backdated timestamp instead of `request.time` -> `PERMISSION_DENIED`.
9. **Immutable Field Mutation**: Attempting to alter `createdAt` or `uid` during `/profiles/{uid}` update -> `PERMISSION_DENIED`.
10. **Cross-User Private Read (PII / State Leak)**: User A attempting `get` or `list` on `/users/{userB}` -> `PERMISSION_DENIED`.
11. **Array Type/Size Poisoning**: Submitting `stageTimesMs: ["fast", "fast", "fast"]` or 10 elements in `daily_scores` -> `PERMISSION_DENIED`.
12. **Orphaned Score Without Profile**: Submitting `/daily_scores/{date}_{uid}` when `/profiles/{uid}` does not exist -> `PERMISSION_DENIED`.
