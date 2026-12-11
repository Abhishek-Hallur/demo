# Admin dashboard work log

## Scope and baseline audit

- Existing admin workflows are split across Dispatch, Buses, Students, Routes, and Live Tracking screens. Buses and students already have CRUD modals, but student records cannot save pickup/drop-off coordinates.
- Live Tracking already polls every 8 seconds and has retry/refresh states. Bus markers do not distinguish stale GPS data, and the page does not report its connection freshness.
- GPS position changes currently come from trip simulation and update the trip and bus coordinates. There is no dedicated hardware device ingestion endpoint in this project.
- Admin dashboard data contains trip and incident summaries, but not actionable operational alerts for stale GPS, unassigned students, or route overlap.
- Route assignment is already present on the student form. A proximity-based recommendation can be provided for review without silently changing assignments.

## Decisions / assumptions

- A GPS signal is fresh for 120 seconds; telemetry becomes inactive after this idle timeout. Maintenance buses stay in maintenance.
- Address lookup is an explicit search action through the API, not autocomplete. The public OpenStreetMap Nominatim service requires an identifying User-Agent, attribution, and a maximum of one request per second; it is used conservatively and remains replaceable with a production geocoder.
- Route overlap means stops on different active routes within 150 meters. This is an advisory issue for admin review, not an automatic route edit.
- Nearest route/bus guidance is a suggestion requiring admin confirmation.

## Change log

| Status | Area | Change |
|---|---|---|
| Complete | Student locations | Added editable pickup/drop-off map pins, explicit address search, saved coordinate/address fields, and nearest route/bus suggestion for admin confirmation. |
| Complete | Automation | Added a dashboard issue panel for stale/no GPS, unassigned students, and route stop pairs within 150 m. |
| Partial | GPS | The existing protected trip GPS update path (including its simulator) activates non-maintenance buses; live/dashboard requests expire active buses after 120 seconds without GPS. Added active/idle/offline map and list statuses and resilient 8-second polling UI. Hardware device ingestion remains to be integrated because no device protocol/authentication exists in the project. |
| Complete | Verification | 11 API tests pass and the production client build passes. Added API coverage for location persistence, role access, and GPS expiry. Browser pass confirmed address lookup moves the pin and shows the route/bus recommendation. |

## Files changed

`client/src/components/StudentLocationPicker.jsx`, `client/src/components/FleetMap.jsx`, `client/src/components/Badge.jsx`, `client/src/pages/StudentsPage.jsx`, `client/src/pages/DashboardPage.jsx`, `client/src/pages/TrackingPage.jsx`, `client/src/pages/AdminScreens.jsx`, `client/src/styles/global.css`, `server/src/models/Student.js`, `server/src/validators/student.validator.js`, `server/src/services/geocoding.service.js`, `server/src/services/dashboard.service.js`, `server/src/services/trip.service.js`, `server/src/controllers/admin.controller.js`, `server/src/routes/admin.routes.js`, `server/src/app.js`, `server/tests/fleet-and-rbac.test.js`, and this work log.

## Automations added

- GPS signal state: valid trip GPS updates set a non-maintenance bus to active. Every 8-second tracking refresh and dashboard summary expires active buses whose latest GPS timestamp is older than 120 seconds; zero-speed fresh buses show Idle, while stale/no-signal buses show Offline.
- Assignment helper: when pickup coordinates exist, the student form ranks active routes by distance to the closest stop and shows a bus assigned to that route, if any. Admin must press “Use suggestion” and save.
- Operational issue checks: admin dashboard checks for buses beyond the GPS timeout, active students without a route, and active route stop pairs within 150 m. Alerts link to the relevant management screen. These are review prompts and do not edit assignments or routes.
- Address lookup: explicit one-shot search is cached for six hours and serialized to one upstream request per second per server process. The public Nominatim service requires application identification, attribution, low request volume, and does not support client-side autocomplete; production deployments with multiple API instances should configure a dedicated geocoding provider or shared limiter/cache. [Nominatim usage policy](https://operations.osmfoundation.org/policies/nominatim/)
- Map tiles: browser review showed the old CARTO layer responding with “API KEY REQUIRED.” Switched both map views to the standard OpenStreetMap tile endpoint with linked attribution and optional `VITE_MAP_TILE_URL`; the browser cache is relied on and no prefetch is implemented. The standard tile service is best-effort and requires its published attribution/referrer/caching rules, so higher-traffic production deployments should use a provider with an appropriate SLA. [OSM tile usage policy](https://operations.osmfoundation.org/policies/tiles/)
- Route overlap detection uses a spatial grid to avoid pairwise comparison across every route stop as the roster grows.

## Usage / remaining work

- Credits consumed/remaining: Not exposed by the execution environment; no credit count can be reported accurately.
- Remaining integration: this repository has no authenticated hardware GPS device ingestion protocol. The current active/idle/offline automation is tied to the existing protected trip GPS update path (including its simulator). A physical device needs a device-authenticated ingestion endpoint before deployment.
- Visual/accessibility review: checked semantic labels, keyboard-operable buttons/forms, error and connection feedback, existing responsive grid behavior, and semantic status colors. No automated browser/contrast test suite is configured.
- Preview fix: removed an invalid nested search form inside the student editor; address lookup now uses an independent button and leaves the student form open.
- Run locally using the existing dependencies: `cd server; npm run dev` and `cd client; npm run dev` in separate terminals. Database configuration is required in `server/.env`.

## Iteration 2 — registration approvals, Indian demo data, and QA (11 Dec 2026)

### Audit findings

- Public registration previously created an immediately usable parent account without checking a student roster record, guardian consent, or staff approval.
- The `Student` roster is the only existing source of issued student IDs and registered guardian mobile numbers. The project has no college roster, college reviewer role, email/SMS provider, or browser end-to-end test runner.
- Pending accounts could not sign in to see a review state because the API had no approval-status endpoint or restricted-account path.

### Completed changes

- Added account types (`school_parent`, `college_student`), registration metadata, consent timestamp/version, reviewer audit fields, and `pending`, `approved`, `rejected`, and `suspended` states.
- Registration now requires a roster ID, a valid Indian mobile that matches the mobile on the roster record, relationship to the student for guardians, and explicit consent. It creates a pending account and does not link that account to student transport data until staff approval.
- Added a restricted approval-status API and a status page. Pending, rejected, and suspended accounts can check the latest in-app status message; protected transport data remains blocked.
- Added manager/admin account review with status filters, approve/reject, suspend/reinstate, reopening rejected requests, roster context, consent date, success/error feedback, and periodic queue refresh.
- Approval links the account to only the matched student. Existing parent access and new linked-account access are scoped to assigned students for overviews, buses, routes, incidents, trip check-ins, and notifications. State changes revoke refresh tokens and write applicant status notifications.
- Localized fresh demo seed data to a fictional Pune, Maharashtra school community: Indian mobile numbers, MH vehicle registrations, Pune neighbourhoods, state/district/PIN in sample stop addresses, and `en-IN` date/time display. Updated map/editor defaults to Pune. The existing configured database was not reseeded.
- Added API coverage for guardian registration and approval, college applicant approval, student record mismatch, consent validation, access restriction, rejection/suspension notices, and linked student visibility.

### Automations added

- A successful registration creates an in-app notice for the applicant and active managers/admins. The queue and notification badge refresh periodically.
- Approval links the matched roster record and unlocks only that student’s transport views. Rejection/suspension unlinks access; a suspended account can be reinstated by authorized staff. Each status transition records reviewer and timestamp and notifies the applicant.
- Existing route/GPS automations from Iteration 1 remain documented above.

### Assumptions and limits

- The school’s existing `Student.studentCode` is the configurable-by-data roster identifier and `Student.emergencyContact.phone` is the verified mobile. School staff must keep these records accurate. Matching an ID plus on-file mobile and collecting consent is not an OTP proof of possession.
- College applicants currently use the same roster record and manager/admin approval path because separate college records and a college-admin role do not exist. The UI accepts a college enrollment/roll ID, but it must match the linked record’s `studentCode`; a college-specific roster and ID validation rule are a required follow-up before onboarding a real college.
- Status delivery is in-app only; no external email/SMS provider is configured. There is no OTP delivery or notification retry queue.
- Pune sample details are fictional demonstration data. `server/src/scripts/seed.js` clears and recreates collections, so it was not run against the configured development database; tests invoke it only in the isolated in-memory test database.
- Build output is generated under `client/dist` by the client build. No dependency installs were performed.

### Verification

- `server`: `npm test` — 13 tests passed across 2 files, including isolated in-memory database flows.
- `client`: `npm run build` — passed with Vite production build.
- No browser E2E harness or automated contrast checker is configured. API checks and compilation do not replace manual browser verification of every visual state.
- Credits are not exposed by the execution environment, so no usage figure is available.

### Changed files in this iteration

`client/src/App.jsx`, `client/src/components/AppShell.jsx`, `client/src/components/Badge.jsx`, `client/src/components/FleetMap.jsx`, `client/src/components/ProtectedRoute.jsx`, `client/src/components/StudentLocationPicker.jsx`, `client/src/pages/AccountApprovalPages.jsx`, `client/src/pages/AuthPages.jsx`, `client/src/pages/DashboardPage.jsx`, `client/src/pages/IncidentsAndNotificationsPages.jsx`, `client/src/pages/RoutesPage.jsx`, `client/src/pages/TrackingPage.jsx`, `server/src/controllers/admin.controller.js`, `server/src/controllers/auth.controller.js`, `server/src/middleware/auth.js`, `server/src/models/Bus.js`, `server/src/models/Notification.js`, `server/src/models/Student.js`, `server/src/models/User.js`, `server/src/routes/admin.routes.js`, `server/src/routes/auth.routes.js`, `server/src/routes/student.routes.js`, `server/src/scripts/seed.js`, `server/src/services/auth.service.js`, `server/src/services/bus.service.js`, `server/src/services/dashboard.service.js`, `server/src/services/incident.service.js`, `server/src/services/route.service.js`, `server/src/services/student.service.js`, `server/src/services/trip.service.js`, `server/src/services/user.service.js`, `server/src/utils/indianPhone.js`, `server/src/validators/auth.validator.js`, `server/src/validators/incident.validator.js`, `server/src/validators/user.validator.js`, `server/tests/auth.test.js`, and `server/tests/fleet-and-rbac.test.js`.

### Prioritized backlog

1. **High impact / medium effort:** Add a college registry with institution-specific enrollment/roll-number validators and a college-admin reviewer role. Do this before enabling real college registrations.
2. **High impact / medium effort:** Integrate an approved SMS/email provider for mobile OTP, status delivery, retries, and delivery audit. Guardian mobile matching and consent alone do not verify that the applicant controls that number.
3. **High impact / medium effort:** Add immutable approval audit history and rate-limit/monitor repeated roster-ID lookup attempts; current state stores only the latest reviewer and timestamp.
4. **Medium impact / medium effort:** Add browser E2E coverage for registration, pending status polling, manager review, approval, rejection, suspension, and mobile navigation; add automated accessibility/contrast checks.
5. **Medium impact / low effort:** Move the fictional school name, campus coordinates, accepted ID formats, locale, and status polling interval into school-level settings rather than seed/UI constants.
6. **Medium impact / medium effort:** Add deployment documentation for secret rotation, production cookie/HTTPS settings, backups, and service health monitoring; review server production configuration before public deployment.

## Iteration 3 — simple website wording and GitHub publish (11 Dec 2026)

- Rewrote the landing page, parent sign-in, registration, approval-status, parent bus dashboard, and key admin navigation labels in short, plain English. Kept Indian context clear with +91 10-digit mobile guidance and Pune demo data.
- Replaced the old setup guide with short Windows PowerShell steps, correct demo accounts, and a clear warning that `npm run seed` removes records from the configured database.
- User confirmed replacing the existing `master` project. Publishing the current SafeRoad workspace to `https://github.com/Abhishek-Hallur/demo` replaces its files while keeping the earlier commit in Git history.
- Verification after wording changes: server `npm test` — 13 passed; client `npm run build` — passed.
- Publishing hygiene: `.env`, `node_modules`, client build output, and uploaded user files were excluded. Image assets and `.stitch` design files are included as project assets.
