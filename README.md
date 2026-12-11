# SafeRoad

SafeRoad helps a school share school bus updates with families. Parents can see the bus, route, stop time, and pickup or drop-off messages. School staff manage buses, routes, students, and new account requests.

## What you can do

- **Parents:** See bus location and route updates for students linked to your account.
- **Drivers:** See your route, update student pickup and drop-off, and report a problem.
- **School managers:** Manage buses, routes, students, trips, and account requests.
- **School admins:** Manage staff accounts and school settings.
- **New accounts:** Enter the student ID and the mobile number saved by the school. School staff must approve the request before bus details are shown.

The demo school and sample bus routes are in Pune, Maharashtra. The sample names, phone numbers, and addresses are made up for testing.

## What you need

- Node.js 20 or newer
- MongoDB running on your computer, or a MongoDB connection link

## Start the project on Windows

Open **two PowerShell windows** in the SafeRoad project folder.

### 1. Set up the server

```powershell
cd server
Copy-Item .env.example .env
npm install
npm run dev
```

If you use MongoDB Atlas or another database, edit `server/.env` and set `MONGO_URI` to your database link. Keep this file private.

### 2. Set up the website

In the second PowerShell window:

```powershell
cd client
Copy-Item .env.example .env
npm install
npm run dev
```

Open `http://localhost:5173` in your browser. The server runs at `http://localhost:5000`.

## Demo sign-in

The demo password for all sample accounts is `SafeRoad123!`.

| Role | Email |
| --- | --- |
| School admin | `admin@saferoad.edu` |
| School manager | `manager@saferoad.edu` |
| Bus driver | `marcus.driver@saferoad.edu` |
| Bus driver | `elena.driver@saferoad.edu` |
| Bus driver | `david.driver@saferoad.edu` |
| Parent | `claire.parent@saferoad.edu` |
| Parent | `omar.parent@saferoad.edu` |
| Parent | `priya.parent@saferoad.edu` |

These are for local demos only. Change demo passwords and secret keys before using the site for a real school.

## Add sample data

The sample data is in `server/src/scripts/seed.js`.

> **Warning:** `npm run seed` removes all records from the database named in `server/.env`, then adds sample records. Use it only with a test database. Do not run it on a school database.

```powershell
cd server
npm run seed
```

## Check the project

Run the server tests:

```powershell
cd server
npm test
```

Build the website:

```powershell
cd client
npm run build
```

## Deploy with Vercel

This repository uses two Vercel services: `client` for the website and `server` for the API. The website calls the API on the same domain at `/api/v1`, so the browser does not need a private service binding.

1. Import this repository in Vercel with the repository root as the project root.
2. Add these environment variables to the Vercel project:
   - `MONGO_URI`: a hosted MongoDB connection string that Vercel can reach.
   - `JWT_ACCESS_SECRET`: a new, long random secret.
   - `JWT_REFRESH_SECRET`: a different new, long random secret.
3. Deploy. Vercel sends `/api/*` to the API, and all other paths to the website.

For local Vercel routing, use a Vercel CLI release that supports Services and run `vercel dev --local` from the repository root. The Services feature is currently in beta on Vercel. The CLI installed in this workspace (54.14.2) does not understand service-target rewrites, so local Vercel routing still needs verification with a newer compatible CLI.

**File upload limit:** Profile, bus, and incident images currently save to the server's local disk and use `/uploads/*` URLs. This config sends those URLs to the website, and Vercel server files are not durable between runs. Set up durable object storage and add its public image route before relying on image uploads in production.
