# Cadence Security Specification (Phase 0 TDD)

## 1. Data Invariants
1. All documents under `/users/{userId}` and its subcollections (`tracks`, `milestones`, `dailyLogs`) belong exclusively to `request.auth.uid == userId` with `request.auth.token.email_verified == true`.
2. Every document's `userId` field must match `userId` and `request.auth.uid`, and `userId` and `createdAt` are immutable after creation.
3. No `id` field is ever permitted inside Firestore document bodies (`hasOnly` rejects any unexpected or shadow key).
4. `createdAt` on create and `updatedAt` on create/update must equal `request.time` (`serverTimestamp()`).
5. `milestones` must reference a `trackId` that belongs to the same user (`/users/{userId}/tracks/{trackId}` exists).
6. `dailyLogs/{dateKey}` document ID must match `^\d{4}-\d{2}-\d{2}$` and equal `data.dateKey`.

## 2. Adversarial Payloads Blocked
1. Unauthenticated read/write to `/users/{userId}`.
2. Cross-user read/write (`auth.uid !== userId`).
3. Unverified email write (`email_verified === false`).
4. Shadow field injection (`{ id: "hack", isAdmin: true }` in any collection).
5. Client-forged `createdAt` or `updatedAt` timestamp (not `request.time`).
6. Oversized `title` (>120 on track, >200 on milestone) or `reflectionNote` (>4000).
7. Invalid domain enum (`domain: "GAMING"`) or accent enum (`accentColor: "neon"`).
8. Negative `totalMinutes` or `focusRating > 5` on `dailyLogs`.
9. Mutating `userId`, `dateKey`, or `createdAt` on `update`.
10. Invalid document ID path poisoning (`id` > 128 chars or containing spaces/symbols).
11. Orphaned milestone referencing a non-existent `trackId` on `create`.
12. Invalid `targetDateKey` format (e.g. `"tomorrow"` instead of `""` or `"YYYY-MM-DD"`).
