# Security Specification — THAKUR JEE Diagnostic Center & Lab (Firestore)

## 1. Data Invariants
1. **Zero Public Admin Registration:** Only the bootstrapped center owner (`amarnathkumarbgp1818@gmail.com` with `email_verified == true`) or an active `OWNER` record in `/admins/{adminId}` can create or deactivate staff admin accounts. Public users and non-owner staff can never elevate roles or add admins.
2. **Strict PII Isolation:** Patient appointments in `/appointments/{appointmentId}` contain PII (`patientName`, `mobileNumber`, `email`, `message`, `reportOriginalName`). `get` and `list` access is strictly restricted to verified active administrators (`isAdmin()`). Unauthenticated users and arbitrary signed-in Google users can never read any appointment.
3. **Referential Integrity on Booking:** A new appointment in `/appointments/{appointmentId}` can only be created if `testCategoryId` references an existing document in `/test_categories/{categoryId}` whose `active` field is `true`.
4. **Initial Workflow State Integrity:** Public appointment creation must set `status == 'PENDING'`, `adminNotes == ''`, `updatedByEmail == ''`, and `createdAt == request.time && updatedAt == request.time`.
5. **Immutable Booking Core Fields:** Once booked, patient details (`bookingReference`, `patientName`, `mobileNumber`, `email`, `testCategoryId`, `testCategoryName`, `department`, `appointmentDate`, `preferredTime`, `message`, report metadata, `createdAt`) cannot be altered during admin status updates.
6. **Public Directory Scoping:** Public visitors can only `get` or `list` `/test_categories/{categoryId}` where `resource.data.active == true`, and can only `get` the canonical `/business_settings/main` document (no `list` on `/business_settings`).
7. **Temporal & Volumetric Integrity:** All `createdAt` / `updatedAt` timestamps must match `request.time`. All string fields have explicit `.size()` bounds and regex checks; all single-document IDs match `^[a-zA-Z0-9_\-]+$` with `<= 128` chars.
8. **Zero Pricing Data:** No price, fee, discount, or payment fields are permitted in `hasOnly()` schemas for any collection.

## 2. The "Dirty Dozen" Adversarial Payloads

| # | Attack Class | Target Collection & Operation | Adversarial Payload / Condition | Expected Result |
|---|-------------|-------------------------------|----------------------------------|-----------------|
| 1 | **Privilege Escalation (Self-Admin)** | `create /admins/attacker_gmail_com` as non-owner signed-in user | `{ "email": "attacker@gmail.com", "fullName": "Attacker", "role": "OWNER", "active": true, "createdAt": "<request.time>", "updatedAt": "<request.time>" }` | `PERMISSION_DENIED` |
| 2 | **Email Spoofing (Unverified Email)** | `list /appointments` as signed-in user with `email: "amarnathkumarbgp1818@gmail.com"` and `email_verified: false` | Read query with unverified email token | `PERMISSION_DENIED` |
| 3 | **PII Blanket Read** | `get /appointments/appt_001` as authenticated non-admin user | Read single appointment containing patient phone/email | `PERMISSION_DENIED` |
| 4 | **PII Query Scraping** | `list /appointments` as unauthenticated or non-admin user | Collection query without admin privileges | `PERMISSION_DENIED` |
| 5 | **Shadow Field / Price Injection** | `create /appointments/appt_shadow` as public user | Valid booking fields + `"price": 500, "isVerified": true` | `PERMISSION_DENIED` |
| 6 | **State Shortcutting on Booking** | `create /appointments/appt_skip` as public user | Valid booking fields with `"status": "CONFIRMED"` instead of `"PENDING"` | `PERMISSION_DENIED` |
| 7 | **Orphaned / Inactive Category Reference** | `create /appointments/appt_orphan` as public user | Valid booking fields referencing nonexistent or `active: false` `testCategoryId` | `PERMISSION_DENIED` |
| 8 | **Timestamp Backdating** | `create /appointments/appt_backdate` as public user | Valid booking fields with client-forged `createdAt` != `request.time` | `PERMISSION_DENIED` |
| 9 | **Path ID Poisoning** | `create /appointments/bad..id/../../hack` or 200-char ID | Invalid characters or oversized document ID | `PERMISSION_DENIED` |
| 10 | **Immutable Field Tampering on Update** | `update /appointments/appt_001` as admin | Changing `patientName` or `mobileNumber` alongside `status` | `PERMISSION_DENIED` |
| 11 | **Value Poisoning on Whitelisted Key** | `update /appointments/appt_001` as admin | Updating `status` to `"HACKED"` or `adminNotes` to a 2000-char string | `PERMISSION_DENIED` |
| 12 | **Archived Category Public Leak** | `list /test_categories` without `where('active', '==', true)` as public user | Unfiltered public query attempting to read archived (`active: false`) categories | `PERMISSION_DENIED` |
