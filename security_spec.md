# Firestore Security Specification

## 1. Data Invariants
1. **Student PII Isolation**: Unauthenticated visitors and unauthorized signed-in users can NEVER `get`, `list`, `update`, or `delete` documents in `/registrations/{registrationId}`. Only the Owner Admin (`muhammedjaisal23@gmail.com`) and verified Google accounts present in `/shared_access/{emailId}` can read or check in registrations.
2. **Atomic Duplicate Prevention**: Each registration uses a deterministic SHA-256 document ID of `normalizedName|normalizedPhone`. Public visitors are only allowed `create` with `checkedIn == false`, `checkedInAt == null`, `checkedInBy == ''`, and `createdAt == request.time`. A duplicate registration targets an existing ID, which Firestore evaluates as `update` and immediately rejects with `PERMISSION_DENIED`.
3. **Role-Based Shared Access**: Only verified Full Admins (Owner Admin or a `shared_access` entry with `role == 'admin'`) can create, update, or delete `/shared_access/{emailId}` entries, update `/program/config`, or delete registrations. Check-in staff (`role == 'scanner'`) can read registrations and transition a pending registration from `checkedIn: false` to `checkedIn: true` (one-way terminal check-in lock).
4. **Verified Email Enforcement**: Every privileged read/write requires `request.auth != null && request.auth.token.email_verified == true`.
5. **Strict Schema & Size Guards**: Every document write validates exact required/allowed keys (`hasAll` + `hasOnly`), string `.size()` limits, path ID regex `^[a-zA-Z0-9_\-]+$`, immutable creation fields, and server timestamps (`request.time`).

## 2. The "Dirty Dozen" Attack Payloads
1. **Unauthenticated PII Read**: Unauthenticated `get` or `list` on `/registrations/{id}` -> MUST be `PERMISSION_DENIED`.
2. **Unauthorized Authenticated PII Read**: Signed-in user NOT in `shared_access` calling `get`/`list` on `/registrations` -> MUST be `PERMISSION_DENIED`.
3. **Pre-Checked-In Registration Spoof**: Public `create` on `/registrations/{id}` with `checkedIn: true` -> MUST be `PERMISSION_DENIED`.
4. **Shadow Field Injection on Registration**: Public `create` on `/registrations/{id}` adding extra field `isAdmin: true` -> MUST be `PERMISSION_DENIED`.
5. **Backdated Timestamp Spoof**: Public `create` on `/registrations/{id}` with client timestamp instead of `request.time` -> MUST be `PERMISSION_DENIED`.
6. **Duplicate Registration Overwrite**: Public `setDoc` on an already existing `/registrations/{id}` (evaluated as `update`) -> MUST be `PERMISSION_DENIED`.
7. **Self-Grant Shared Access**: Non-admin signed-in user attempting `create` on `/shared_access/{ownEmailId}` -> MUST be `PERMISSION_DENIED`.
8. **Scanner Privilege Escalation**: `scanner` role user attempting to create a `shared_access` entry or delete a registration -> MUST be `PERMISSION_DENIED`.
9. **Scanner Mutating Student Details**: `scanner` role user attempting to alter `name` or `phone` during check-in update -> MUST be `PERMISSION_DENIED`.
10. **Scanner Reverting Terminal Check-In**: `scanner` role user attempting to flip `checkedIn: true` back to `false` -> MUST be `PERMISSION_DENIED`.
11. **Unverified Email Admin Spoof**: Token with `email: "muhammedjaisal23@gmail.com"` and `email_verified: false` -> MUST be `PERMISSION_DENIED`.
12. **Resource / ID Poisoning**: Document ID > 128 chars or containing invalid characters (`../evil`), or `name` string > 100 chars -> MUST be `PERMISSION_DENIED`.
