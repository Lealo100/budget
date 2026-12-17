# Security Specification — Clearflow Budget & Subscription Tracker

## 1. Data Invariants
1. **Strict Ownership**: Every document under `/users/{userId}` and its subcollections (`transactions`, `subscriptions`, `budgets`, `goals`) belongs exclusively to `userId == request.auth.uid`, and `request.auth.token.email_verified == true`.
2. **Identity Integrity & Immutability**: `ownerId` (or `uid` on `/users/{userId}`) must equal `request.auth.uid` on create and remain immutable (`incoming().ownerId == existing().ownerId`) on update.
3. **Temporal Integrity**: `createdAt` must equal `request.time` on create and remain immutable on update; `updatedAt` must equal `request.time` on both create and update.
4. **Type & Boundary Safety**: All monetary amounts (`amountCents`, `monthlyLimitCents`, `targetAmountCents`, `monthlyContributionCents`) must be integers (`int`) within safe bounds (`> 0` and `<= 1000000000`, except `currentAmountCents` which may be `>= 0`). All strings have strict `.size()` bounds and regex patterns for dates (`YYYY-MM-DD`), month keys (`YYYY-MM`), and document IDs (`^[a-zA-Z0-9_\\-]+$`).
5. **No Shadow Fields**: Both create (`hasAll` + `hasOnly`) and action-based update (`affectedKeys().hasOnly(...)`) reject unmapped or ghost keys.
6. **PII Isolation**: User documents store only non-PII preferences (`uid`, `displayName`, `currency`, timestamps). Emails, phone numbers, and addresses are never stored in Firestore.

## 2. The "Dirty Dozen" Adversarial Payloads (Must All Be Denied)
1. **Unauthenticated Write**: Creating `/users/u1/transactions/t1` with `request.auth == null` -> `PERMISSION_DENIED`.
2. **Unverified Email Write**: Creating `/users/u1/transactions/t1` with `request.auth.token.email_verified == false` -> `PERMISSION_DENIED`.
3. **Cross-Tenant Read/List**: User `u2` attempting `get` or `list` on `/users/u1/transactions` -> `PERMISSION_DENIED`.
4. **Identity Spoofing on Create**: User `u1` creating `/users/u1/transactions/t1` with `ownerId: "u2"` -> `PERMISSION_DENIED`.
5. **Shadow / Ghost Field Injection**: User `u1` creating `/users/u1/goals/g1` with extra key `isAdmin: true` -> `PERMISSION_DENIED`.
6. **Client Timestamp Forgery**: User `u1` creating `/users/u1/subscriptions/s1` with `createdAt` set to a past client timestamp instead of `request.time` -> `PERMISSION_DENIED`.
7. **Immutable Field Mutation**: User `u1` updating `/users/u1/transactions/t1` to change `ownerId` or `createdAt` -> `PERMISSION_DENIED`.
8. **Negative / Overflow Amount Poisoning**: User `u1` creating `/users/u1/transactions/t1` with `amountCents: -500` or `amountCents: "100"` -> `PERMISSION_DENIED`.
9. **ID Poisoning (Denial of Wallet)**: User `u1` creating `/users/u1/transactions/<1KB-junk-id>` or `/users/u1/transactions/bad$id` -> `PERMISSION_DENIED`.
10. **Invalid Date / Month Format**: User `u1` creating `/users/u1/budgets/b1` with `monthKey: "2026-13-01"` or `transactions/t1` with `date: "12/16/2026"` -> `PERMISSION_DENIED`.
11. **Oversized String Exhaustion**: User `u1` creating `/users/u1/transactions/t1` with `description` of 500 chars (`> 120`) -> `PERMISSION_DENIED`.
12. **Cross-Tenant User Profile Tampering**: User `u2` updating `/users/u1` currency -> `PERMISSION_DENIED`.
