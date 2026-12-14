# CryptoPulse Firestore Security Specification

## 1. Data Invariants
1. Every document path is denied by default unless explicitly permitted.
2. Only verified administrators (`arsllanikushtrim@gmail.com` with `email_verified == true` or an existing `/admins/{uid}` document) can create, update, or delete `/signals/{signalId}` and `/members/{memberId}`.
3. Regular authenticated members can read `/signals/{signalId}` and `/members/{memberId}` only where `visibility == 'members'`, and can never self-assign `role: 'admin'` or write to `/admins/{adminId}`.
4. `/users/{userId}` profiles are strictly isolated to `isOwner(userId)` or `isAdmin()` (never blanket-readable by other users).
5. All `createdAt` and `updatedAt` timestamps must match `request.time` on create, `createdAt` and `authorId`/`uid` are immutable on update, and all string fields enforce bounded `.size()` and regex checks.
6. Document IDs on single-document operations (`get`, `create`, `update`, `delete`) must satisfy `isValidId(id)` (`^[a-zA-Z0-9_-]+$`, `<= 128` chars).

## 2. The "Dirty Dozen" Adversarial Payloads (Must All Fail with PERMISSION_DENIED)
1. **Unauthenticated Signal Read**: Anonymous client attempts `get /signals/sig-1`.
2. **Non-Admin Signal Creation**: Regular member (`airi`) attempts to create `/signals/sig-hack` with valid schema.
3. **Email Spoofing Admin Bypass**: Token with `email: "arsllanikushtrim@gmail.com"` and `email_verified: false` attempts to create `/signals/sig-spoof`.
4. **Shadow Field Injection on Signal**: Admin attempts to create `/signals/sig-ghost` containing extra field `isVerified: true`.
5. **Client Timestamp Forgery**: Admin attempts to create `/signals/sig-time` with a hardcoded past `createdAt` instead of `request.time`.
6. **Author UID Spoofing**: Admin attempts to create `/signals/sig-author` with `authorId: "other-uid"` != `request.auth.uid`.
7. **ID Poisoning Attack**: Admin attempts to create `/signals/invalid id!@#$%^&*()` or a 200-char ID.
8. **Value Poisoning on Status Update**: Admin attempts to update `status` to `"moon"` (not in enum) or a 10KB string.
9. **Self-Assigned Admin Escalation**: Regular user attempts to create `/users/{uid}` with `role: "admin"` or write to `/admins/{uid}`.
10. **Cross-User Profile Read (PII/Profile Leak)**: User A attempts `get /users/userB`.
11. **Immutable Field Tampering**: User A attempts to update `/users/userA` modifying `uid` or `createdAt`.
12. **Blanket List Without Visibility Filter**: Member attempts `list /signals` without `where('visibility', '==', 'members')` or attempts `list /users`.
