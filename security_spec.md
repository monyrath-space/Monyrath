# Security Specification — FieldAlbum NGO Report Archive

## 1. Access Invariants
1. **Owner-Scoped Archive**: Only the verified Google account whose Firebase UID equals the page ID can create, update, or delete that archive and its project, album, and photo records.
2. **Restricted View-Only Sharing Gate**: A non-owner must be signed in with a verified Google email, the share link must be active, and that email must appear in `pages/{pageId}/accessControl/config.allowedEmails` before it can read the page, albums, or photos.
3. **Self-Service Requests, Owner Approval**: A signed-in visitor may create only their own access request while the link is active. Only the archive owner can list, approve, decline, or remove requests and approved email addresses.
4. **No Broad Discovery**: Page listing, share-link listing, and access-control listing are denied. A signed-in person may use a known active link but cannot use it to read archive content until approved.

## 2. Access Control Checks (Must Return PERMISSION_DENIED)
1. **Unauthenticated Write**: Create `pages/user1` with `request.auth == null`.
2. **Unverified Email Write**: Create `pages/user1` with `request.auth.token.email_verified == false`.
3. **UID Spoofing on Page**: Create `pages/victimUid` while authenticated as `attackerUid`.
4. **Owner Field Spoofing**: Create `pages/attackerUid` with `ownerId: "victimUid"`.
5. **Unapproved Viewer Leak**: Read a shared page, album, or photo as a signed-in email absent from the approved list.
6. **Anonymous Share Leak**: Read a share link or archive without a verified sign-in.
7. **Request Spoofing**: Create an access request using another person’s user ID or email.
8. **Request Manipulation**: Update an existing access request as a visitor.
9. **Viewer List Leak**: Read or list `accessControl/config` as a non-owner.
10. **Non-Owner Public Scraping**: List `/pages` or `/shareLinks` as another signed-in user or anonymous visitor.
11. **Private Page Leak**: Read `/pages/victimUid` or list its albums when the share link is inactive or the email is not approved.
