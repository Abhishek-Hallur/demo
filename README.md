# 🚌 SafeRide — School Bus Tracking & Safety Information System

**SafeRide** is a full-stack, real-time school bus fleet tracking, student attendance, and child-safety platform built for **School Administrators**, **Bus Drivers**, and **Parents**. It combines **Socket.IO** live GPS telemetry, **Leaflet + OpenStreetMap** interactive maps, automated **geofence / overspeed / route-deviation** detection, **QR-code boarding** with printable ID cards, **SOS emergency** dispatch, **missed-child trip-end verification**, **historical trip replay**, **Recharts fleet analytics**, optional **Telegram Bot** alerts, and **Mobile PWA** installability.

---

## Table of Contents

1. [Project Overview & Key Features](#1-project-overview--key-features)
2. [Tech Stack](#2-tech-stack)
3. [Project Folder Structure](#3-project-folder-structure)
4. [Architecture Overview](#4-architecture-overview)
5. [Setup & Installation](#5-setup--installation)
6. [Demo Credentials](#6-demo-credentials)
7. [5-Minute Live Demo Walkthrough (For College Evaluation)](#7-5-minute-live-demo-walkthrough-for-college-evaluation)
8. [Viva Quick-Reference Q&A](#8-viva-quick-reference-qa)

---

## 1. Project Overview & Key Features

SafeRide solves the everyday visibility and child-safety gap in school transportation by connecting buses, drivers, parents, and school administrators through a single real-time command system.

### Core Capabilities
- **Role-Based Dashboards (JWT + RBAC):** Dedicated portals for `admin`, `driver`, and `parent` roles protected by Express middleware and React `ProtectedRoute` guards.
- **Live GPS Tracking (`Socket.IO` + `Leaflet` / `OpenStreetMap`):** Drivers (or the included CLI Bus Simulator) stream GPS coordinates every 3 seconds via `driver:location`, updating bus markers, speeds, and route polylines across Admin and Parent maps in real time.
- **Automated Safety Monitor (`server/utils/safetyMonitor.js`):**
  - **Live Stop ETAs:** Computes Haversine distance and estimated arrival time (minutes) to every stop on the route.
  - **Geofence Alerts:** Fires a one-time `"~5 minutes away"` alert to stop parents (`etaMinutes <= 5` or `distanceMeters <= 1500`) and a `"has reached school"` alert when within `GEOFENCE_RADIUS_M` (default `200 m`) of the final stop.
  - **Overspeed Detection:** Triggers a high-severity alert when speed exceeds `OVERSPEED_LIMIT_KMH` (default `40 km/h`, adjustable at runtime by Admin) with a `30 s` per-trip cooldown.
  - **Route Deviation Detection:** Computes perpendicular distance from the bus to the assigned stop-to-stop polyline and alerts if deviation exceeds `DEVIATION_RADIUS_M` (default `200 m`) with a `45 s` cooldown.
- **QR Code Boarding & Printable Student ID Cards:**
  - Creating a student automatically generates a high-error-correction PNG QR code (`qrcode`) encoding their student ID.
  - Admins can download the QR PNG or open a print-ready **SafeRide Student ID Card**.
  - Drivers scan students in 3 ways: **Live Webcam (`jsqr`)**, **Upload QR Image**, or **Quick-Tap Manifest**, updating parent dashboards instantaneously via `student:boarding`.
- **SOS Emergency Dispatch:** Drivers can trigger a one-tap **SOS Emergency** alert (`POST /api/driver/sos`) that displays dismissible critical banners with OpenStreetMap coordinates to Admins and Parents.
- **Missed-Child Trip-End Check:** Ending a trip requires driver confirmation that the bus is empty and cross-checks `Trip.studentsBoarded` against each student's `boardingStatus`. Any student not marked `deboarded` triggers a `critical` `missed_child` alert across Admin, Driver, and affected Parents.
- **Historical Trip Replay:**
  - **Admin (`Trip Replay` tab):** Replays `Trip.locationHistory` along the route with Play/Pause/Reset, speed selector (`0.5x`, `1x`, `2x`, `4x`, `8x`), timeline scrubber, and clickable alert markers that jump straight to the incident timestamp.
  - **Parent (`Recent Trip History` → `Replay`):** Opens an inline modal replay viewer for completed trips on their child's bus.
- **Fleet Analytics (`Recharts`):** Interactive KPI cards and 4 charts — *Average Delay per Route*, *Overspeed Incidents per Driver*, *Trips per Day*, and *Safety Alerts by Type*.
- **Bus GPS Simulator (`server/simulator.js`):** Streams realistic interpolated Bengaluru route coordinates over authenticated Socket.IO with simulated overspeed bursts and ~280 m lateral route deviations for effortless indoor demos.
- **Optional Telegram Bot Alerts (`server/utils/telegram.js`):** Forwards safety, boarding, SOS, and missed-child alerts to a configured Telegram chat via the Bot HTTP API (gracefully skipped if unconfigured).
- **Mobile PWA (`manifest.webmanifest` + `sw.js`):** Installable dark-themed web app (`#0f172a` + `#FCD34D`) with an offline app-shell cache that bypasses `/api`, `/socket.io`, and map tile requests so live data is never stale.

---

## 2. Tech Stack

| Layer | Technology | Purpose |
| :--- | :--- | :--- |
| **Frontend UI** | React 18 (`vite` 5), Tailwind CSS 3, `lucide-react` | Responsive dark-mode dashboards (`#0f172a` & `#FCD34D`) & mobile PWA shell |
| **Maps & Visualization** | `leaflet`, `react-leaflet`, OpenStreetMap tiles, `recharts` | Interactive live fleet/trip maps, replay playback, & analytics charts |
| **QR & Notifications** | `jsqr` (client), `qrcode` (server), `react-toastify` | Webcam/image QR scanning, PNG QR generation, & real-time toast alerts |
| **Backend Runtime** | Node.js 18+, Express 4, `express-validator`, `cors`, `dotenv` | Role-scoped REST APIs, request validation, & CORS configuration |
| **Real-Time Engine** | `socket.io` / `socket.io-client` 4.7 | JWT-authenticated WebSocket rooms for 3 s GPS & instant safety alerts |
| **Database & ODM** | MongoDB + Mongoose 8 | Persistent schemas for Users, Buses, Routes, Stops, Students, Trips, & Alerts |
| **Auth & Security** | `jsonwebtoken` + `bcryptjs` | Stateless JWT authentication & salted bcrypt password hashing |
| **External Alerts** | Telegram Bot HTTP API (`fetch`) | Optional fire-and-forget push alerts to a school/admin Telegram channel |

---

## 3. Project Folder Structure

```text
School Bus Tracking and Safety Information System/
├── README.md
├── server/
│   ├── .env.example                 # Environment variable template
│   ├── package.json                 # Server scripts (start, dev, seed, simulator)
│   ├── index.js                     # Express app, HTTP server, Socket.IO bootstrap
│   ├── seed.js                      # Idempotent Bengaluru demo data + QR code seeder
│   ├── simulator.js                 # CLI Bus GPS simulator (live Socket.IO + --demo)
│   ├── config/
│   │   └── db.js                    # MongoDB connection helper
│   ├── middleware/
│   │   └── auth.js                  # verifyToken & requireRole(...) Express middleware
│   ├── models/
│   │   ├── Alert.js                 # geofence | overspeed | deviation | sos | missed_child | boarding
│   │   ├── Bus.js                   # Bus metadata, live lat/lng/speed, tripStatus
│   │   ├── Route.js                 # Named route with ordered Stop references
│   │   ├── Stop.js                  # Stop coordinates, sequence, estimatedArrivalTime
│   │   ├── Student.js               # Student profile, QR data URL, boardingStatus
│   │   ├── Trip.js                  # Trip lifecycle, locationHistory[], boarded/missed refs
│   │   └── User.js                  # Admin, Driver, Parent accounts + bcrypt/JWT methods
│   ├── routes/
│   │   ├── auth.js                  # /api/auth/* (login, register, me)
│   │   ├── admin.js                 # /api/admin/* (CRUD, alerts, config, trips, analytics)
│   │   ├── driver.js                # /api/driver/* (trip start/end, boarding, sos, students)
│   │   └── parent.js                # /api/parent/* (child, trips, trip replay detail, alerts)
│   ├── socket/
│   │   └── tracking.js              # Socket.IO JWT auth, rooms, join:bus, driver:location
│   └── utils/
│       ├── geo.js                   # Haversine, point-to-polyline deviation, stop ETAs
│       ├── jwt.js                   # signToken & verifyToken helpers
│       ├── safetyMonitor.js         # Overspeed, deviation & geofence evaluation + cooldowns
│       └── telegram.js              # Optional Telegram Bot sendMessage helper
└── client/
    ├── package.json                 # Vite + React + Tailwind + Leaflet + Recharts
    ├── index.html                   # PWA manifest & mobile web-app meta tags
    ├── vite.config.js               # Dev proxy (/api & /socket.io -> localhost:5000)
    ├── tailwind.config.js           # Custom colors (bus-yellow, dark-bg, dark-card)
    ├── postcss.config.js
    ├── public/
    │   ├── bus-icon.svg             # App & PWA vector icon
    │   ├── manifest.webmanifest     # PWA install manifest
    │   └── sw.js                    # Service worker (shell cache; bypasses API/WS/tiles)
    └── src/
        ├── main.jsx                 # React root + production Service Worker registration
        ├── App.jsx                  # BrowserRouter, role routes, & ToastContainer
        ├── index.css                # Tailwind directives & Leaflet dark popup styles
        ├── context/
        │   ├── AuthContext.jsx      # JWT login/logout & Axios Authorization header state
        │   └── SocketContext.jsx    # Authenticated Socket.IO lifecycle & connection hook
        ├── utils/
        │   └── trackingHelpers.js   # Formatting, ID normalization, route interpolation
        ├── components/
        │   ├── BusMap.jsx           # Reusable Leaflet/OSM live map + Follow Bus camera
        │   ├── Navbar.jsx           # Responsive top bar with role badge & logout
        │   ├── ProtectedRoute.jsx   # Role-enforced client route guard
        │   ├── admin/
        │   │   ├── AlertsPanel.jsx      # Filterable alerts + runtime overspeed limit bar
        │   │   ├── AnalyticsPanel.jsx   # Recharts KPIs & 4 fleet safety charts
        │   │   ├── ManageFleetPanel.jsx # CRUD tabs for Buses/Drivers/Routes/Stops/Students/Parents
        │   │   ├── QrModal.jsx          # QR preview, PNG download, & Printable ID Card
        │   │   └── TripReplayPanel.jsx  # Admin trip replay map, speed slider & alert jump
        │   ├── driver/
        │   │   └── QrScannerModal.jsx   # Camera (jsQR), Upload QR Image, & Quick-Tap modal
        │   └── parent/
        │       └── ParentTripReplayModal.jsx # Completed trip route playback modal
        └── pages/
            ├── Login.jsx            # Login form + 1-click Demo Quick-Fill buttons
            ├── admin/Dashboard.jsx  # Fleet Command Center (Map, Alerts, Replay, Analytics, Manage)
            ├── driver/Dashboard.jsx # Trip controls, 3 s GPS/local sim, QR scan, SOS, Manifest
            └── parent/Dashboard.jsx # Child card, live bus & ETA, alerts, trip history + replay
```

---

## 4. Architecture Overview

### System Flow Diagram

```mermaid
flowchart LR
    subgraph Clients["Client Apps (React PWA + Leaflet + Socket.IO Client)"]
        D["Driver Dashboard / CLI Simulator"]
        A["Admin Command Center"]
        P["Parent Portal"]
    end

    subgraph Server["Node.js + Express + Socket.IO Server (:5000)"]
        REST["REST API (/api/auth, /admin, /driver, /parent)"]
        SOCK["Socket.IO Gateway (JWT Auth + Rooms)"]
        SM["Safety Monitor (geo.js + safetyMonitor.js)"]
    end

    subgraph External["Persistence & Notifications"]
        DB[("MongoDB (Mongoose)")]
        TG["Telegram Bot API (Optional)"]
        OSM["OpenStreetMap Tile Server"]
    end

    D -- "POST /api/driver/trip/*, /boarding, /sos" --> REST
    D -- "WS emit: driver:location (every 3s)" --> SOCK
    SOCK --> SM
    SM -- "Haversine, Deviation, ETA & Cooldowns" --> DB
    SM -- "WS emit: bus:location & alert:new" --> SOCK
    REST -- "Trip/Boarding/SOS Alerts" --> SOCK
    SOCK -- "Rooms: admin, bus:<id>, user:<id>" --> A
    SOCK -- "Rooms: bus:<id>, user:<id>" --> P
    REST <--> DB
    SM -. "Fire-and-forget" .-> TG
    REST -. "Fire-and-forget" .-> TG
    Clients -. "Map Tiles" .-> OSM
```

### REST vs. Socket.IO Data Flow

- **REST API (Transactional State & Historical Queries):**
  - **Auth:** `POST /api/auth/login`, `POST /api/auth/register` (guarded by `OPEN_REGISTRATION=true`), `GET /api/auth/me`.
  - **Admin:** Fleet CRUD (`/api/admin/buses`, `/drivers`, `/routes`, `/stops`, `/students`, `/students/:id/qr`, `/parents`), alert management (`GET /api/admin/alerts`, `PATCH /api/admin/alerts/:id/resolve`), runtime safety config (`GET/PUT /api/admin/config`), trip replay (`GET /api/admin/trips`, `GET /api/admin/trips/:id`), and analytics (`GET /api/admin/analytics`).
  - **Driver:** `GET /api/driver/students`, `GET /api/driver/trip/active`, `POST /api/driver/trip/start`, `POST /api/driver/boarding`, `POST /api/driver/sos`, `POST /api/driver/trip/end`.
  - **Parent:** `GET /api/parent/child`, `GET /api/parent/trips`, `GET /api/parent/trips/:id`, `GET /api/parent/alerts`.
- **Socket.IO (Real-Time Telemetry & Push Alerts):**
  - On connect, `setupTrackingSocket` (`server/socket/tracking.js`) validates `socket.handshake.auth.token` and auto-joins `user:<id>`, `admin` (for admins), and assigned `bus:<busId>` rooms.
  - **Inbound:** `join:bus` (authorized via `canJoinBusRoom`) and `driver:location` (`{ tripId, busId, lat, lng, speed, timestamp }`, accepted from assigned drivers or admins).
  - **Outbound:** `bus:location` (live coords, speed, stop `etas`, `overspeedLimit`), `trip:started`, `trip:ended`, `student:boarding`, `alert:new`, `alert:resolved`, `sos:alert`, `missed_child:alert`.

### Safety Monitor Pipeline (`server/utils/safetyMonitor.js`)

On every `driver:location` tick:
1. Updates `Bus.currentLat`, `Bus.currentLng`, `Bus.currentSpeed`, `Bus.lastUpdated` and appends the coordinate to the active `Trip.locationHistory`.
2. Loads ordered route stops and calculates per-stop ETAs via `calculateStopEtas` (using `25 km/h` fallback when stopped or `< 5 km/h`).
3. **Overspeed Check:** If `speed > getOverspeedLimit()` (default `40 km/h`) and `30 s` have elapsed since the last overspeed alert on this trip, persists an `overspeed` alert and emits `alert:new` to `admin`.
4. **Route Deviation Check:** Calls `pointToRouteDistanceMeters(lat, lng, stops)`. If `> 200 m` and `45 s` have elapsed, persists a `deviation` alert and emits `alert:new` to `admin`.
5. **Geofence Checks:**
   - *Approaching Stop:* Once per stop per trip, if `etaMinutes <= 5` or `distanceMeters <= 1500` (excluding the final school stop), notifies parents of students assigned to that stop.
   - *Reached School:* Once per trip, if distance to the final stop is `<= 200 m`, notifies all parents on that bus and admins.
6. Forwards created alerts to Telegram (`sendTelegramAlert`) asynchronously without blocking socket throughput.

---

## 5. Setup & Installation

### Prerequisites
- **Node.js 18+** (required for built-in `fetch` used by `simulator.js` and `telegram.js`) & **npm**
- **MongoDB** (local Community Server on `mongodb://localhost:27017` or a MongoDB Atlas connection string)

### 1. Configure Backend Environment (`server/.env`)

Copy `server/.env.example` to `server/.env`:

```bash
cd server
cp .env.example .env
```

*(On Windows PowerShell, use `Copy-Item .env.example .env`.)*

Edit `server/.env` as needed:

```env
PORT=5000
MONGODB_URI=mongodb://localhost:27017/saferide
JWT_SECRET=your_super_secret_jwt_key_change_this
JWT_EXPIRES_IN=7d
CLIENT_URL=http://localhost:5173
OPEN_REGISTRATION=true
TELEGRAM_BOT_TOKEN=
TELEGRAM_CHAT_ID=
OVERSPEED_LIMIT_KMH=40
GEOFENCE_RADIUS_M=200
```

> **Optional Telegram Bot Setup:**
> 1. Message `@BotFather` on Telegram, run `/newbot`, and copy the bot token into `TELEGRAM_BOT_TOKEN`.
> 2. Send a message to your bot (or add it to a group) and obtain the numeric chat ID via `https://api.telegram.org/bot<TOKEN>/getUpdates`, then set `TELEGRAM_CHAT_ID`.
> 3. Leave both empty to disable Telegram forwarding — SafeRide works identically without them.

### 2. Install Dependencies

```bash
# Terminal 1 — Server dependencies
cd server
npm install

# Terminal 2 — Client dependencies
cd client
npm install
```

### 3. Seed the Demo Database

Run the idempotent Bengaluru seeder (creates 1 admin, 3 drivers, 5 parents, 2 routes, 10 stops, 3 buses, 10 QR-coded students, 6 historical completed trips, and sample alerts):

```bash
cd server
npm run seed
```

### 4. Start Backend & Frontend Dev Servers

```bash
# Terminal 1 — Start Express + Socket.IO API (http://localhost:5000)
cd server
npm run dev

# Terminal 2 — Start React Vite PWA (http://localhost:5173)
cd client
npm run dev
```

Vite automatically proxies `/api` and `/socket.io` requests to `http://localhost:5000` (configured in `client/vite.config.js`).

### 5. Run the Bus GPS Simulator (Recommended for Demo)

In a **third terminal**, stream live GPS coordinates for `BUS-101` (`driver1@saferide.com` by default):

```bash
cd server
npm run simulator
```

Useful simulator flags:
- `node simulator.js --email driver2@saferide.com --password SafeRide@123` — Simulate `BUS-102` on the *North-West Express* route.
- `node simulator.js --interval 2000 --auto-end` — Tick every 2 seconds and automatically call `POST /api/driver/trip/end` on `Ctrl+C`.
- `node simulator.js --demo` — Run an offline terminal-only GPS simulation without connecting to the server.

---

## 6. Demo Credentials

All seeded accounts share the password **`SafeRide@123`** (configurable via `DEMO_PASSWORD` before seeding). The Login page (`http://localhost:5173/login`) also includes **Demo Quick-Fill** buttons for **Admin**, **Driver**, and **Parent**.

| Role | Name | Email | Password | Assigned Bus / Route / Children |
| :--- | :--- | :--- | :--- | :--- |
| **Admin** | Ananya Sharma | `admin@saferide.com` | `SafeRide@123` | Full fleet access (`BUS-101`, `BUS-102`, `BUS-103`) |
| **Driver** | Ramesh Kumar | `driver1@saferide.com` | `SafeRide@123` | `BUS-101` — *South-Central Loop* |
| **Driver** | Suresh Gowda | `driver2@saferide.com` | `SafeRide@123` | `BUS-102` — *North-West Express* |
| **Driver** | Mahesh Nair | `driver3@saferide.com` | `SafeRide@123` | `BUS-103` — *South-Central Loop* |
| **Parent** | Priya Nair | `parent1@saferide.com` | `SafeRide@123` | Aarav Nair (`SR2026-001`), Diya Nair (`SR2026-002`) on `BUS-101` |
| **Parent** | Vikram Rao | `parent2@saferide.com` | `SafeRide@123` | Rohan Rao (`SR2026-003`) on `BUS-101`, Meera Rao (`SR2026-004`) on `BUS-102` |
| **Parent** | Deepa Menon | `parent3@saferide.com` | `SafeRide@123` | Ishaan Menon (`SR2026-005`), Kavya Menon (`SR2026-006`) on `BUS-102` |
| **Parent** | Karthik Reddy | `parent4@saferide.com` | `SafeRide@123` | Vivaan Reddy (`SR2026-007`) on `BUS-102`, Anika Reddy (`SR2026-008`) on `BUS-103` |
| **Parent** | Sneha Iyer | `parent5@saferide.com` | `SafeRide@123` | Aditya Iyer (`SR2026-009`), Saanvi Iyer (`SR2026-010`) on `BUS-103` |

---

## 7. 5-Minute Live Demo Walkthrough (For College Evaluation)

Open **3 browser windows** (e.g., Normal + Incognito + second profile) and keep the server, client, and simulator terminals ready:

### Minute 1 — Admin Command Center & Live Fleet Map
1. Open `http://localhost:5173/login`, click **Admin** in the Demo Quick-Fill bar, and click **Sign In**.
2. Show the **Live Fleet Map** KPIs (*Total Buses*, *Active Trips*, *Idle Buses*, *Avg / Max Speed*), all 3 Bengaluru buses (`BUS-101`, `BUS-102`, `BUS-103`), and click the **`BUS-101`** card to focus and toggle **Follow Bus: ON**.

### Minute 2 — Live GPS Movement, Overspeed & Route Deviation Alerts
1. Run `npm run simulator` inside `server/`. Explain that `simulator.js` logs in via REST JWT, auto-starts a trip for `driver1@saferide.com`, and emits `driver:location` every 3 seconds.
2. Watch `BUS-101` pulse yellow and glide smoothly along *South-Central Loop* stops (*Jayanagar 4th Block → Koramangala → Indiranagar → MG Road → Vidhana Soudha Public School*).
3. Wait a few ticks for the simulator's built-in **overspeed burst (48–58 km/h)** and **~280 m route deviation** — point out the real-time toast notification and red badge on the **Alerts** tab.
4. Open **Alerts**, demonstrate filtering by type (`Overspeed` / `Deviation`), update the runtime **Overspeed Limit** bar (`PUT /api/admin/config`), and click **Resolve** on an alert.

### Minute 3 — Parent Live ETA, Geofence Alert & Boarding Status
1. In Window 2, log in using the **Parent** Quick-Fill button (`parent1@saferide.com` — Priya Nair).
2. Point out the child profile card (Aarav Nair, `SR2026-001`, status `Waiting at Stop`), driver phone contact, live bus speed, and the **Live ETA** card updating in real time (`etaMinutes` and `distanceMeters` to Jayanagar 4th Block).
3. As `BUS-101` enters the geofence (`<= 5 min` / `<= 1500 m` of a stop or `<= 200 m` of school), show the **Notifications & Safety Alerts** feed updating automatically via Socket.IO.

### Minute 4 — QR Boarding, SOS Emergency & Missed-Child Check
1. **Printable ID Card:** In Admin (`Manage Fleet` → `Students`), click **View QR** on *Aarav Nair*, download the PNG QR code (or click **Print ID Card** to show the printable card layout).
2. **Driver QR Scan:** In Window 3, log in with **Driver** Quick-Fill (`driver1@saferide.com`). Click **Scan Student QR**, switch to **Upload QR Image** (or use **Camera** / **Quick Tap**), and scan Aarav's QR PNG. Immediately switch to the Parent window to show Aarav's badge flip to **Boarded Bus** with the exact timestamp!
3. **SOS Emergency:** On the Driver dashboard, click **SOS Emergency**, enter `"Flat tire near Koramangala"`, and send. Show the flashing red **SOS EMERGENCY** banner with the clickable OpenStreetMap coordinate link appearing immediately on both Admin and Parent dashboards.
4. **Missed-Child Check:** On the Driver dashboard, click **End Trip**, tick the mandatory *"I confirm I have checked the entire bus..."* checkbox, and confirm **while Aarav is still marked `Boarded`**. Show the **critical `MISSED CHILD ALERT`** triggered for Driver, Admin, and Parent!

### Minute 5 — Historical Trip Replay & Recharts Analytics
1. On Admin, open the **Trip Replay** tab. Select one of the seeded trips (or the trip just completed), click **Play**, switch playback speed (`1x` → `4x` → `8x`), drag the timeline scrubber, and click an alert in **Trip Alerts** to jump directly to that incident point on the map.
2. Open the **Analytics** tab to showcase the 4 Recharts visualizations (*Average Delay per Route*, *Overspeed Incidents per Driver*, *Trips per Day*, and *Safety Alerts by Type*).
3. *(Bonus)* On the Parent dashboard's **Recent Trip History** table, click **Replay** on any completed trip to demonstrate parent-facing route playback.

---

## 8. Viva Quick-Reference Q&A

### 1. How do Haversine distance and polyline route deviation work?
- **Haversine (`haversineDistanceMeters` in `server/utils/geo.js`):** Computes great-circle surface distance between two `(lat, lng)` coordinates using Earth radius `R = 6,371,000 m`. Used for stop distances, ETAs (`25 km/h` urban fallback when speed `<= 5 km/h`), and school-arrival geofencing (`<= 200 m`).
- **Route Deviation (`pointToRouteDistanceMeters`):** Treats each consecutive pair of ordered stops `[stop[i], stop[i + 1]]` as a line segment, converts coordinates into a local Cartesian meter frame centered at the bus using `111,320 m/deg` for latitude and `111,320 * cos(lat)` for longitude, projects the bus position onto each segment with parameter `t` clamped to `[0, 1]`, and takes the minimum perpendicular distance. If that minimum exceeds `DEVIATION_RADIUS_M` (`200 m`), a `deviation` alert is raised (with a `45 s` cooldown).

### 2. How is Socket.IO authenticated and authorized with JWT?
- On connection, `server/socket/tracking.js` registers an `io.use(...)` middleware that extracts `socket.handshake.auth.token`, validates it via `verifyToken(token)`, rejects unauthenticated sockets, and attaches `socket.user = { id, role, name, email }`.
- Upon connection, the server automatically joins `user:<id>`, `admin` (for admins), and role-relevant `bus:<busId>` rooms. Explicit `join:bus` requests pass through `canJoinBusRoom()`, and `driver:location` updates verify that a driver can only broadcast for their own assigned bus.

### 3. How does the Missed-Child Check logic prevent leaving a child on the bus?
- When a trip starts (`POST /api/driver/trip/start`), all students on that bus are reset to `boardingStatus: 'waiting'`.
- Each boarding scan (`POST /api/driver/boarding`) sets `boardingStatus = 'boarded'` and adds the student to `Trip.studentsBoarded` via `$addToSet`. Deboarding sets `boardingStatus = 'deboarded'`.
- When ending a trip, the Driver UI requires a `busEmptyConfirmed` physical-check confirmation, and `POST /api/driver/trip/end` filters `trip.studentsBoarded` for anyone whose `boardingStatus !== 'deboarded'`. If any remain, their IDs are saved to `Trip.studentsNotDeboarded`, a `critical` `missed_child` `Alert` is created, and `missed_child:alert` + `alert:new` events are pushed to Admins, the Driver, and the affected Parents (plus Telegram if configured).

### 4. How does the PWA offline shell work without breaking live GPS tracking?
- `client/public/manifest.webmanifest` defines the installable app metadata, and `client/src/main.jsx` registers `client/public/sw.js` in production builds (`import.meta.env.PROD`).
- `sw.js` precaches core shell assets (`/`, `/index.html`, `/manifest.webmanifest`, `/bus-icon.svg`) in `saferide-shell-v1`, serves navigation requests network-first with an offline `/index.html` fallback, and **explicitly skips** `/api/*`, `/socket.io/*`, and cross-origin requests (such as OpenStreetMap tiles) so live GPS telemetry and API mutations never return stale cached data.

### 5. Why did we choose OpenStreetMap + Leaflet instead of Google Maps?
- **Zero API key or billing card requirement:** Any evaluator or college lab machine can clone and run SafeRide immediately without configuring Google Cloud billing or hitting API quota walls.
- **Lightweight & customizable:** Leaflet + `react-leaflet` renders smoothly on mobile browsers, supports custom HTML `L.divIcon` markers (e.g., pulsing yellow bus pills and numbered stop pins), and works seamlessly with Vite bundling.
