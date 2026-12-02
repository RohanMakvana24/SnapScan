# SnapScan Owner Provisioning & Credential Lifecycle

## Admin-Controlled Provisioning

SnapScan disables self-service public registration. All `BUSINESS_OWNER` accounts are provisioned via Super Admin APIs (`/api/v1/admin/owners` or during business onboarding in [owner.service.ts](file:///home/rohanmakwana/Desktop/crons/snapscan/apps/api/src/modules/business-owners/owner.service.ts)).

## Capabilities

- **List & Search (`/admin/owners`):** Paginated, searchable by name/email/phone, filterable by `UserStatus`, showing assigned businesses and temporary-password status.
- **Standalone & Inline Creation:** Generates a 16-character cryptographically random temporary password (`generateTemporaryPassword`), hashes with Argon2id, sets `mustChangePassword = true`, and returns the plaintext temporary password once.
- **Multi-Business Membership:** An existing owner can be linked to multiple businesses (`POST /api/v1/admin/businesses/:businessId/owners`) and switch workspaces inside `/dashboard`.
- **Last-Owner Protection:** Removing an owner (`DELETE /api/v1/admin/businesses/:businessId/owners/:ownerId`) returns `409 Conflict` if the target business is `ACTIVE` (non-archived) and has only one remaining owner.
- **Session Revocation on Suspend or Reset:** Setting an owner to `INACTIVE` or `SUSPENDED` (`PATCH /api/v1/admin/owners/:ownerId/status`) or calling `POST /api/v1/admin/owners/:ownerId/reset-password` atomically revokes all active `user_sessions` and `refresh_tokens` inside a Prisma transaction.
