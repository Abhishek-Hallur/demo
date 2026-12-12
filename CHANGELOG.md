# SafeRoad change log

## 12/12/2026 – Easier enrollment and driver checks

- Kept **Enroll Student** visible at the bottom of the form, including when transport details are open.
- SafeRoad now creates a unique 10-character ID when school staff saves a new student. The page shows the ID so staff can share it with the parent.
- Added driver phone passkeys. Drivers can use the phone's built-in face check, fingerprint, or PIN after signing in with their school account once. SafeRoad stores the passkey key, not a face or fingerprint image.
- Passkey setup and sign-in challenges expire after five minutes and can only be used once.
- Added bus QR creation and printing for school staff. Drivers must scan the assigned bus (or type the printed code if scanning is not available) before starting their route. The server also checks that the submitted bus number belongs to the trip.
- Added driver setup steps to `USER_GUIDE.md`.
- Added backend tests for unique generated student IDs, correct/wrong bus checks, and driver-only passkey setup.
- Upgraded Mongoose, Zod, Vite, Vitest, and the in-memory Mongo test tool to patched releases; updated Mongoose query options for its current API.

### Checks run

- Client production build: passed.
- Backend tests: 19 passed.
- `git diff --check`: passed.
- Full dependency audit for client and server: 0 reported vulnerabilities.

### Notes

- Production phone passkeys require `CLIENT_URL` to contain the live HTTPS site address. Set `WEBAUTHN_RP_ID` only if the passkey domain should differ from that address's hostname.
