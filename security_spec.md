# Security Specification — FieldAlbum NGO Report Archive

## 1. Data Invariants
1. **Owner-Scoped NGO Pages**: A `pages/{pageId}` document may only be created, updated, or deleted by the authenticated, email-verified user whose `request.auth.uid == pageId` and `incoming().ownerId == request.auth.uid`.
2. **Master Gate on Subcollections**: Every document in `pages/{pageId}/albums/{albumId}` and `pages/{pageId}/photos/{photoId}` validates parent page ownership via `get(/databases/$(database)/documents/pages/$(pageId)).data.ownerId == request.auth.uid` for all writes.
3. **Referential Integrity**: A photo in `pages/{pageId}/photos/{photoId}` cannot be created unless its referenced `albumId` exists in `pages/{pageId}/albums/{albumId}`.
4. **View-Only Sharing Gate**: Unauthenticated or non-owner visitors can read `pages/{pageId}`, `albums`, and `photos` ONLY when `pages/{pageId}.isPublicShared == true`, and can `get` `shareLinks/{shareId}` ONLY when `active == true`. Blanket `list` on `pages` or `shareLinks` is strictly denied to non-owners.
5. **Immutable Audit & Ownership Fields**: `ownerId` and `createdAt` are immutable on all entities; `createdAt` on create and `updatedAt` on create/update must equal `request.time`.

## 2. The "Dirty Dozen" Payloads (All Must Return PERMISSION_DENIED)
1. **Unauthenticated Write**: Create `pages/user1` with `request.auth == null`.
2. **Unverified Email Write**: Create `pages/user1` with `request.auth.token.email_verified == false`.
3. **UID Spoofing on Page**: Create `pages/victimUid` while authenticated as `attackerUid`.
4. **Owner Field Spoofing**: Create `pages/attackerUid` with `ownerId: "victimUid"`.
5. **Shadow Field Injection (Page)**: Create `pages/attackerUid` with extra key `"isAdmin": true`.
6. **Oversized String Poisoning**: Create `albums/alb1` with `title` length > 160 chars or `description` > 2500 chars.
7. **ID Poisoning**: Write `albums/bad$id/with/slash` or ID > 128 chars.
8. **Orphaned Photo**: Create `photos/p1` referencing nonexistent `albumId: "missing-album"`.
9. **Timestamp Forgery**: Create `albums/alb1` with client-supplied `createdAt` != `request.time`.
10. **Immutable Owner Mutation**: Update `albums/alb1` attempting to change `ownerId` or `createdAt`.
11. **Non-Owner Public Scraping**: `list` `/pages` or `/shareLinks` as another signed-in user or anonymous visitor.
12. **Private Page Leak**: `get` `/pages/victimUid` or `list` `/pages/victimUid/albums` when `isPublicShared == false` as a non-owner.
