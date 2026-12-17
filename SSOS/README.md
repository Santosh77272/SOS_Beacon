# 🚨 SOS Beacon

**Smart Emergency Alert & GPS Location Tracking System**

SOS Beacon is a full-stack web application that lets a guest session send an emergency alert with current GPS coordinates to saved emergency contacts over SMS. It includes a React frontend, Express REST API, Supabase Auth and PostgreSQL with row-level security, a role-based admin area, Twilio / TextBee SMS integration, shake detection, and a mock SMS provider for safe local development.

> ⚠️ **IMPORTANT DISCLAIMER**
> This is a **student project prototype** for educational purposes. It is **not a replacement for official emergency services**. In a real emergency, always call your local emergency number first. The app does not provide background GPS tracking, does not contact emergency services, and cannot guarantee SMS delivery.

---

## 📋 Table of contents

1. [Features](#-features)
2. [Technology stack](#-technology-stack)
3. [Project structure](#-project-structure)
4. [Prerequisites](#-prerequisites)
5. [Quick start](#-quick-start)
6. [Supabase configuration](#-supabase-configuration)
7. [Twilio configuration](#-twilio-configuration)
8. [TextBee configuration](#-textbee-configuration)
9. [Indian mobile numbers & DLT](#-indian-mobile-numbers--dlt-requirements)
10. [Environment variables](#-environment-variables)
11. [Running frontend and backend separately](#-running-frontend-and-backend-separately)
12. [API reference](#-api-reference)
13. [SMS delivery states](#-sms-delivery-states)
14. [GPS, live tracking & shake detection](#-gps-live-tracking--shake-detection)
15. [Testing](#-testing)
16. [Security notes](#-security-notes)
17. [Troubleshooting](#-troubleshooting)
18. [Production notes](#-production-notes)

---

## ✨ Features

- **Landing page** with hero, how-it-works, feature sections and footer.
- **Guest sessions** — the dashboard starts a private Supabase anonymous session automatically. No login or registration screen is required; saved data is tied to that browser session.
- **Dashboard** — large animated SOS button, welcome message, GPS status, live map, contact count, alert counts, recent history, SMS health and profile summary.
- **SOS workflow** — fresh high-accuracy GPS capture → server-side validation & Google Maps link generation → saved-consent-contact lookup → SMS dispatch → PostgreSQL record → honest status display. Includes duplicate prevention, an 8-second confirmation countdown, pre-activation cancellation, error handling and post-activation cancellation with a follow-up message.
- **Shake detection** — device motion support detection, iOS motion permission, adjustable sensitivity, cooldown to avoid repeated activation, countdown and cancel, with graceful fallback when unsupported.
- **Live map & real-time tracking** — interactive OpenStreetMap map on Leaflet (pulsing live marker), passive dashboard tracking via `watchPosition`, and Socket.IO push updates for the owner's devices.
- **Tracking share links** — when a contact clicks a SOS alert's public `/tracking/:id?token=...` link, they see the user's live coordinates (and recent history) on the same Leaflet map, updated in real time while the alert is active.
- **Live location sharing** — optional, explicit-consent position updates **only while an alert is active and the tab is open**.
- **Emergency contacts** — add/edit/delete, max five, primary contact, relationships, E.164 phone validation and recorded consent. Saved instantly — no OTP, no verification SMS, no routine messages.
- **SOS history** — alert ID, timestamp, coordinates, Google Maps link, per-contact SMS status, delivery status and cancellation status.
- **Admin dashboard** — platform stats, alert chart, recent alerts, searchable/filterable alert management, user management, alert details with map and SMS logs. Protected by role-based access control.
- **SMS system** — Twilio integration, multiple recipients, message SID recording, queued/sent/delivered/failed tracking via status callbacks, per-contact failure handling. Mock provider by default.
- **UI/UX** — dark navy / emergency red / white theme, glassmorphism cards, rounded components, smooth animations, loading states, toast notifications, light + dark mode, responsive sidebar, mobile-first layouts.

---

## 🧱 Technology stack

**Frontend:** React 19 + Vite, JavaScript, Tailwind CSS v4, React Router DOM v7, Lucide React, Axios, React Toastify, Leaflet + OpenStreetMap (tiles), Socket.IO client.

**Backend:** Node.js, Express 5, Supabase JS, express-rate-limit, helmet, CORS allow-list, Socket.IO (real-time location push).

**Database:** Supabase PostgreSQL via Supabase JS with row-level security. `pg` and Mongoose are retained only for the one-time MongoDB import script.

**SMS:** Twilio REST API or TextBee (Android phone as gateway), with a built-in mock provider for local development.

**Location:** Browser Geolocation API, server-validated coordinates, Google Maps links and embeddable map.

---

## 📁 Project structure

```
sos-beacon/                       (this repository root)
├── frontend/
│   ├── public/
│   ├── src/
│   │   ├── assets/
│   │   ├── components/
│   │   │   ├── common/           Spinner, Modal, StatusBadge, MapEmbed, ...
│   │   │   ├── sos/              SOSButton, SOSModal, LocationPanel, ShakePanel
│   │   │   └── RouteGuards.jsx
│   │   ├── layouts/              DashboardLayout, Sidebar, Topbar, AuthLayout
│   │   ├── context/              AuthContext, ThemeContext, SOSContext
│   │   ├── hooks/                useGeolocation, useShakeDetection
│   │   ├── pages/                Landing, Auth, Dashboard, Emergency, Contacts,
│   │   │                         History, Profile, Settings, Admin, 404
│   │   ├── services/             api, authService, contactService,
│   │   │                         sosService, adminService
│   │   ├── App.jsx
│   │   ├── main.jsx
│   │   └── index.css             Tailwind theme + design system
│   ├── .env.example
│   └── package.json
├── backend/
│   ├── config/                   env, database connection
│   ├── db/                       Supabase JS model adapter and request auth context
│   ├── supabase/schema.sql       tables, auth hooks, RPC functions and RLS policies
│   ├── controllers/              auth, contacts, sos, sms, admin
│   ├── middleware/               auth, rateLimiter, errorHandler
│   ├── models/                   User, EmergencyContact, SOSAlert, SMSLog
│   ├── routes/                   auth, contacts, sos, sms, admin
│   ├── services/                 smsService (mock + Twilio)
│   ├── utils/                    ApiError, asyncHandler, validation
│   ├── scripts/                  MongoDB migration, smoke test
│   ├── server.js
│   ├── .env.example
│   └── package.json
└── README.md
```

---

## ✅ Prerequisites

- **Node.js 18+** (Node 20 LTS recommended) and npm.
- **Supabase** — a PostgreSQL project; run `backend/supabase/schema.sql` in its SQL Editor.
- **MongoDB** — only needed if importing existing data.
- **Twilio account** — optional for local development; required to send real SMS.
- A modern browser with Geolocation support (HTTPS or localhost required for GPS).

---

## 🚀 Quick start

```bash
# 1. Backend
cd backend
npm install
cp .env.example .env        # Windows: copy .env.example .env
# Set SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY and callback settings in .env
# Run backend/supabase/schema.sql in Supabase before starting
npm run migrate:mongo       # optional: preserve existing MongoDB data; see below
npm run dev                 # http://localhost:5000

# 2. Frontend (in a second terminal)
cd frontend
npm install
cp .env.example .env
npm run dev                 # http://localhost:5173
```

Open **http://localhost:5173**. The dashboard starts a private anonymous session automatically; add an emergency contact before using SOS. The guest profile is tied to this browser, so clearing site data or switching devices will not restore its contacts.

> The default `SMS_PROVIDER=mock` **never sends a real message**. Mock messages are printed in the backend terminal with a generated fake message SID.

### Testing from a phone / another device on the same Wi-Fi

Vite prints a **Network** URL such as `https://10.29.57.245:5173`. Open the HTTPS URL on your phone or tablet and accept the development certificate warning. Leave `VITE_API_URL` unset so API and socket requests use Vite's same-origin proxy to the backend. The backend's development CORS policy accepts local and private-network origins (localhost, `10.x`, `192.168.x`, `172.16–31.x`, any port). Production still uses the strict `ALLOWED_ORIGINS` list. Make sure your computer's firewall allows inbound TCP port **5173**, and that the phone is on the same network.

> Note: Browsers only grant GPS permission on **HTTPS or localhost**. A plain-HTTP LAN address can still load the app, but geolocation prompts may be refused. The VS Code embedded browser may return only a coarse location; use Chrome/Edge on a GPS-enabled phone for accurate live location.

---

## 🗄️ Supabase configuration

1. Copy `backend/.env.example` to `backend/.env` and `frontend/.env.example` to `frontend/.env`.
2. In **Project Settings → API**, set `SUPABASE_URL` and `SUPABASE_PUBLISHABLE_KEY` in the backend file, and the matching `VITE_SUPABASE_URL` and `VITE_SUPABASE_PUBLISHABLE_KEY` in the frontend file. Publishable keys are intended for clients; never use a Supabase secret/service-role key in the browser.
3. Enable **Allow anonymous sign-ins** in Supabase Auth settings. Email confirmation can remain enabled for any legacy email accounts. Add your local and deployed frontend URLs to **Authentication → URL Configuration → Redirect URLs**.
4. Run `backend/supabase/schema.sql` in the Supabase **SQL Editor**. It creates the tables, auth-user link trigger, RPC functions, and row-level security policies; it also provisions private guest profiles for anonymous users. Rerun it when upgrading an existing deployment to guest sessions.
5. Generate a random `STATUS_CALLBACK_TOKEN` and put it in `backend/.env`. Add the same value to the private callback-secret table from the SQL Editor:

   ```sql
   INSERT INTO private.callback_secrets (singleton, status_callback_token)
   VALUES (true, 'use-the-same-random-value-as-backend-env')
   ON CONFLICT (singleton) DO UPDATE
   SET status_callback_token = EXCLUDED.status_callback_token;
   ```

6. Start the backend; it checks the Supabase schema before listening. The app uses the publishable key plus each guest's Supabase access token, so RLS continues to enforce ownership for API and database access.

### Import existing MongoDB records

To preserve existing data, run this before users sign up. Set `MONGO_URI` and `MONGO_DB_NAME` and a Supabase PostgreSQL connection string in `SUPABASE_DB_URL` in `backend/.env`. The database URL is only used by this one-time import; the application itself uses Supabase JS and does not need it. Keep the connection string/password private. Ensure the Supabase tables are empty, then run:

```bash
cd backend
npm run migrate:mongo
```

The import preserves MongoDB document IDs and relationships, runs in a PostgreSQL transaction, and stops if any target table already contains rows. Back up both databases first. Password hashes are intentionally not imported. After the import, users must create a Supabase Auth account using the same email address and confirm it; the database links that verified account to its old records. Existing admin roles are preserved. Keep email confirmation enabled so an unverified signup cannot claim imported records. After validating the import, remove MongoDB credentials if they are no longer needed.

To grant administrator access, create and confirm the account first, then run this in the SQL Editor with the account's email:

```sql
UPDATE public.users SET role = 'admin' WHERE email = lower('admin@example.com');
```

The PostgreSQL schema stores profiles, contacts, SOS alerts, locations, notifications, and SMS/activity logs in separate relational tables. RLS policies scope user data to the verified Supabase Auth account; admin access is based on the app user's role.

---

## 📱 Twilio configuration

1. Create a Twilio account and buy/verify a sender number (or create a Messaging Service).
2. For local development, keep `SMS_PROVIDER=mock` — no credentials needed.
3. To send real SMS, set in `backend/.env`:

```env
SMS_PROVIDER=twilio
TWILIO_ACCOUNT_SID=ACxxxxxxxxxxxxxxxxxxxxxxxxxxxx
TWILIO_AUTH_TOKEN=your_auth_token
TWILIO_PHONE_NUMBER=+15551234567
# or, preferably for scale/compliance:
TWILIO_MESSAGING_SERVICE_SID=MGxxxxxxxxxxxxxxxxxxxxxxxxxxxx
STATUS_CALLBACK_TOKEN=a-long-random-shared-secret
APP_URL=https://your-public-backend-url
```

4. **Status callbacks** — Twilio must be able to reach your backend. Expose it publicly (e.g. `ngrok http 5000`) and configure the Messaging Service status callback URL to:

```
https://your-public-backend-url/api/sms/status-callback?token=a-long-random-shared-secret
```

The same secret must be in `STATUS_CALLBACK_TOKEN` and in `private.callback_secrets`. Callbacks are public (Twilio cannot send a Supabase access token) and are authenticated with this shared secret via query string or `x-callback-token` header.

5. **No verification SMS** — contacts are saved directly with recorded consent. No OTP or verification SMS is ever sent. Supabase Auth handles email confirmation and password reset; the SMS provider is used for SOS alerts and alert cancellations.

6. **Never** put Twilio credentials in `frontend/.env` or any client-side file. The frontend only calls `/api/sos`.

7. Only saved contacts with `consent: true` receive alert SMS. No OTP verification is performed.

**Alert message sent:**

```
SOS EMERGENCY ALERT!

Emergency assistance is required.

User: [USER NAME]

Current Location:
Latitude: [CURRENT LATITUDE]
Longitude: [CURRENT LONGITUDE]

GPS Accuracy: [ACCURACY] metres

Track Location on Google Maps:
https://www.google.com/maps?q=LATITUDE,LONGITUDE

Please contact the user immediately.
```

---

## 📲 TextBee configuration

[TextBee](https://textbee.dev) turns an Android phone into an SMS gateway. It is a good zero-cost option for local/demo use (free tier: 300 messages/month).

1. Install the TextBee Android app on a phone and register the device.
2. Create an API key at [app.textbee.dev/dashboard](https://app.textbee.dev/dashboard) (starts with `txb_`).
3. Set in `backend/.env`:

   ```env
   SMS_PROVIDER=textbee
   TEXTBEE_API_KEY=txb_your_key_here
   # Optional — leave empty to use the account's default device.
   TEXTBEE_DEVICE_ID=
   TEXTBEE_API_BASE_URL=https://api.textbee.dev/api/v1
   ```

4. Restart the backend. Confirm with `GET /` — it should report `"smsProvider":"textbee","smsConfigured":true`.

Notes:

- The API key is a **secret** — backend only, never in `frontend/.env`.
- Each outgoing message is a separate TextBee request (one recipient per SMS log). A `200` response means TextBee **accepted and queued** it; the message is recorded as `queued`, never as `delivered`.
- Delivery confirmation via TextBee webhooks is not wired in yet; the UI will honestly show messages as submitted, not delivered.
- Find your `TEXTBEE_DEVICE_ID` in the dashboard Devices panel or with `GET https://api.textbee.dev/api/v1/gateway/devices` using the `x-api-key` header.
- For self-hosted TextBee, set `TEXTBEE_API_BASE_URL` to your instance URL.

---

## 🇮🇳 Indian mobile numbers & DLT requirements

If you send SMS to Indian mobile numbers using an Indian route, Twilio (and every Indian operator) requires **DLT (Distributed Ledger Technology)** compliance. Registering for DLT is a separate, mandatory process that is **not** handled by this app.

You must:

1. Register your entity on a DLT platform (e.g. Jio, Airtel or BSNL DLT portal) with your organisation/individual details and obtain a **DLT Entity ID**.
2. Register the **sender ID** (e.g. a 6-character alphabetic header) and map it to the correct template and campaign.
3. Register an **SMS template** whose text exactly matches the message you send. Use a DLT-approved template such as:

   ```
   SOS EMERGENCY ALERT! I need help. Please contact me immediately. My current location: {link}
   ```

   The exact placeholder/variable syntax and wording must match what is approved. Adjust `buildAlertMessage()` in `backend/services/smsService.js` so the outgoing body matches your approved template exactly.
4. Complete **consent/recipient registration** where required by the operator and DLT rules — which aligns with this app's per-contact `consent` flag.
5. Pick a provider/route that supports your registered template and sender ID (Twilio with an Indian DLT-compliant route, or your Indian SMS provider integrated into `smsService.js`).

Without DLT registration, Indian operators may block transactional messages even though Twilio returns "sent". This is why the app only reports **delivered** after a real delivery callback. For classroom/demo use, keep `SMS_PROVIDER=mock`.

---

## ⚙️ Environment variables

### Backend (`backend/.env`)

| Variable | Default | Description |
| --- | --- | --- |
| `NODE_ENV` | `development` | `development` or `production` |
| `PORT` | `5000` | API port |
| `APP_URL` | `http://localhost:5000` | Public backend URL used in callbacks |
| `CLIENT_URL` | `http://localhost:5173` | Frontend URL |
| `ALLOWED_ORIGINS` | `CLIENT_URL` | Comma-separated CORS allow-list |
| `SUPABASE_URL` | empty | Supabase project URL |
| `SUPABASE_PUBLISHABLE_KEY` | empty | Supabase publishable key used with the user's access token and RLS |
| `SUPABASE_DB_URL` | empty | PostgreSQL connection string used only by the one-time MongoDB import |
| `MONGO_URI` | `mongodb://127.0.0.1:27017/sos_beacon` | Source MongoDB URL used only by `npm run migrate:mongo` |
| `MONGO_DB_NAME` | `sos_beacon` | Source MongoDB database name for the one-time import |
| `STATUS_CALLBACK_TOKEN` | empty | Shared secret for Twilio callbacks; must also be set in `private.callback_secrets` |
| `TEST_USER_EMAIL` / `TEST_USER_PASSWORD` | empty | Optional confirmed user for the smoke test |
| `TEST_ADMIN_EMAIL` / `TEST_ADMIN_PASSWORD` | empty | Optional confirmed admin for the smoke test |
| `SMS_PROVIDER` | `mock` | `mock`, `twilio` or `textbee` |
| `TWILIO_ACCOUNT_SID` | empty | Twilio SID |
| `TWILIO_AUTH_TOKEN` | empty | Twilio auth token |
| `TWILIO_PHONE_NUMBER` | empty | Twilio sender number |
| `TWILIO_MESSAGING_SERVICE_SID` | empty | Alternative sender (preferred) |
| `TEXTBEE_API_KEY` | empty | TextBee API key (starts with `txb_`) |
| `TEXTBEE_DEVICE_ID` | empty | TextBee device id; empty = account default device |
| `TEXTBEE_API_BASE_URL` | `https://api.textbee.dev/api/v1` | TextBee API base URL (override for self-hosting) |
| `RATE_LIMIT_WINDOW_MS` | `900000` | Rate-limit window |
| `RATE_LIMIT_API_MAX` | `300` | General API requests per window |
| `RATE_LIMIT_SOS_MAX` | `10` | SOS alerts per minute |
| `SOS_DUPLICATE_WINDOW_SECONDS` | `45` | Blocks duplicate active alerts |
| `SOS_COUNTDOWN_SECONDS` | `8` | Confirmation countdown (frontend default) |
| `LOCATION_UPDATE_INTERVAL_MS` | `20000` | Live location update interval |

Generate the callback secret with:

```bash
node -e "console.log(require('crypto').randomBytes(48).toString('hex'))"
```

### Frontend (`frontend/.env`)

```env
# Optional. Leave unset locally to use Vite's same-origin API proxy.
# VITE_API_URL=https://api.example.com/api
VITE_SUPABASE_URL=https://your-project-id.supabase.co
VITE_SUPABASE_PUBLISHABLE_KEY=your-supabase-publishable-key
```

For a deployed backend, point `VITE_API_URL` at the public API URL. Only `VITE_*` variables are exposed to the browser. The Supabase publishable key is public by design; never put a Supabase secret/service-role key or database password here.

---

## ▶️ Running frontend and backend separately

**Terminal 1 — API**

```bash
cd backend
npm run dev        # nodemon, hot restart
# or: npm start
```

**Terminal 2 — Web app**

```bash
cd frontend
npm run dev        # Vite dev server (HTTPS) with HMR
# production build: npm run build && npm run preview
```

**Phone / LAN testing (needed for GPS):** the dev server runs over **HTTPS** (self-signed certificate generated by `@vitejs/plugin-basic-ssl`). Geolocation is only available in a secure context, so opening `http://<lan-ip>:5173` on a phone will make the browser deny location. Use the **Network** URL printed by Vite instead, e.g. `https://10.29.57.245:5173`, and accept the self-signed certificate warning once. API calls go through Vite's same-origin `/api` proxy, so there is no mixed-content problem with the HTTP backend.

Useful scripts:

```bash
npm run migrate:mongo # backend: one-time import of existing MongoDB records
npm run test:smoke    # backend: end-to-end API assertions (requires test accounts)
npm run lint         # frontend: oxlint
npm run build        # frontend: production bundle
```

---

## 🔌 API reference

All routes are prefixed with `/api`. Protected routes require `Authorization: Bearer <Supabase access token>`. The frontend starts a Supabase anonymous session automatically; API routes and RLS still enforce per-session ownership.

### Authentication

| Method | Endpoint | Auth | Description |
| --- | --- | --- | --- |
| GET | `/auth/me` | Yes | Current profile + counts |
| PUT | `/auth/profile` | Yes | Update name/phone |

### User profile (PostgreSQL `user_profiles`)

| Method | Endpoint | Auth | Description |
| --- | --- | --- | --- |
| GET | `/users/profile` | Yes | Own account + profile document |
| PUT | `/users/profile` | Yes | Update name, phone and profile fields |

### Contacts

| Method | Endpoint | Auth | Description |
| --- | --- | --- | --- |
| GET | `/contacts` | Yes | List own contacts (max 5) |
| POST | `/contacts` | Yes | Save a contact directly (no SMS, no OTP) |
| PUT | `/contacts/:id` | Yes | Edit contact |
| DELETE | `/contacts/:id` | Yes | Delete contact |

### SOS

| Method | Endpoint | Auth | Description |
| --- | --- | --- | --- |
| POST | `/sos` / `/sos/send` | Yes | Validate GPS, notify all consented saved contacts, persist alert |
| GET | `/sos/history` | Yes | Own paginated alert history |
| GET | `/sos/:id` | Yes | Own alert detail + SMS logs |
| POST | `/sos/:id/cancel` | Yes | Cancel active alert + follow-up SMS |
| POST | `/sos/location-update` | Yes | Record a live position during an active alert |
| POST | `/sos/live-sharing` | Yes | Enable/disable live sharing |
| GET | `/sos/:id/live-link` | Yes | Owner-only: issue the public tracking-share URL for an alert |
| GET | `/sos/:id/live-location` | **Public (share token)** | Live position + history for trusted contacts following the share link; returns the SOS detail with `smsLogs` for the alert's owner |

### Stored history

| Method | Endpoint | Auth | Description |
| --- | --- | --- | --- |
| GET | `/locations/history` | Yes | Own GPS positions from `soslocations` |
| GET | `/notifications` | Yes | Own notification records |

### SMS

| Method | Endpoint | Auth | Description |
| --- | --- | --- | --- |
| POST | `/sms/status-callback` | Shared secret | Twilio delivery callback |

### Admin (`role: admin` only)

| Method | Endpoint | Description |
| --- | --- | --- |
| GET | `/admin/dashboard` | Stats + alert chart + recent alerts |
| GET | `/admin/alerts` | Searchable/filterable alert list |
| GET | `/admin/alerts/:id` | Alert detail + SMS logs |
| GET | `/admin/users` | Searchable user list (no private fields) |

Example SOS request:

```json
POST /api/sos
{
  "latitude": 13.0827,
  "longitude": 80.2707,
  "accuracy": 15,
  "trigger": "manual"
}
```

The server **ignores any client-supplied map link** and derives `https://www.google.com/maps?q=13.082700,80.270700` from the validated numbers.

---

## 📬 SMS delivery states

| Status | Meaning |
| --- | --- |
| `queued` | Accepted by the provider, not yet sent |
| `sent` | Handed to the carrier — **not** confirmed delivery |
| `delivered` | Confirmed by a provider status callback |
| `failed` / `undelivered` | Provider reported a problem |

The UI shows **submitted**, **failed** and **delivered** separately. It never labels a message "delivered" just because Twilio accepted the API request. `delivered` is set only when a valid callback arrives. Even in mock mode the UI reports "submitted to the mock provider", not "delivered".

---

## 📍 GPS, live tracking & shake detection

- **Accuracy target is 10 m** ("target accuracy of 10 meters or better whenever the device and environment support it"). The capture flow uses `watchPosition()` with `enableHighAccuracy: true` and `maximumAge: 0` — never a cached fix. It collects multiple fresh fixes, keeps the one with the lowest accuracy, and settles early once a fix is ≤ 10 m. If the best fix is worse than 30 m (the "Low Accuracy" band), the confirmation screen shows a warning + the accuracy value + a **Retry GPS** button and nothing is sent automatically until you confirm. A 0/missing accuracy is reported as **"Unknown"**, never as "0 m". Accuracy bands are: `0–10 m` High Accuracy, `11–30 m` Good Accuracy, `>30 m` Low Accuracy; the dashboard shows the band live next to the map marker.
- **Fresh coordinates only** — cached, saved, fixed, IP-based or previously captured positions are never reused. The capture timestamp (`capturedAt`) is sent with the alert and rejected by the server if older than 2 minutes.
- **Coordinates are user-supplied data** and are validated server-side (`-90..90`, `-180..180`, accuracy range, timestamp). The canonical Google Maps URL is generated on the server and included in the SMS along with latitude, longitude and accuracy.
- **Fresh GPS capture** — SOS uses `navigator.geolocation.watchPosition()` with `enableHighAccuracy: true`, `maximumAge: 0`, and a 30-second timeout/window. It keeps the best fresh fix and targets 10 m when the device supports it. Missing accuracy cannot be submitted; fixes over 30 m require explicit confirmation and are never sent automatically.
- **Validated coordinates** — latitude, longitude, positive accuracy, and a fresh capture timestamp are checked by the API. Google Maps links and SMS coordinates are generated from the same captured fix; the fix and timestamp are stored in PostgreSQL.
- **Real-time updates, Socket.IO** — during an active alert the backend pushes `alert:updated` snapshots to the owner's open browser via Socket.IO rooms (owner room + public share room). The REST endpoint `POST /sos/location-update` validates and records each fresh fix.
- **Dashboard passive tracking** — while logged in on the dashboard, `watchPosition()` keeps the Leaflet marker moving and the accuracy band updated. Nothing is uploaded unless the user opens an SOS or enables live sharing.
- **Live sharing** starts automatically when an SOS is activated and uploads fresh `watchPosition()` fixes at the configured interval (default 20 s). It can be paused or stopped by cancelling the alert. Browsers do **not** allow reliable background GPS tracking from a normal web page — the app does not claim otherwise.
- **Trusted-contact live tracking** — every alert mints an unguessable `liveShareToken` plus a `liveShareUrl` (`{CLIENT_URL}/tracking/{alertId}?token=...`). The public page at `/tracking/:alertId` (no auth, the token is the credential) shows the user's live coordinates on the interactive Leaflet/OSM map with auto-refresh, updated in real time via Socket.IO (`share:updated`) and with a REST fallback poll. Production alert SMS includes this link. Links stop updating when sharing is paused and become unavailable when the alert is cancelled or resolved.
- **Shake detection** uses the `devicemotion` event. On iOS 13+ it requests motion permission from a user gesture. Sensitivity ranges 1–10, triggers are cooldown-limited to 3 s, and every trigger opens the same countdown+cancel flow. If `DeviceMotionEvent` is unavailable, the panel explains this and the manual SOS button keeps working.
- **Map display** uses a Google Maps embed URL that requires no API key, plus an "Open in Google Maps" link.

---

## 🧪 Testing

### Automated API test

With the server connected to Supabase PostgreSQL:

```bash
cd backend
npm run test:smoke
```

It requires pre-created, confirmed Supabase Auth user and admin accounts configured in `backend/.env`. Use a disposable user with room for test contacts; the smoke test removes the contacts it creates but leaves its SOS history. It checks sign-in, protected routes, contact CRUD, consent filtering, coordinate validation, SOS creation, live location and sharing, status callbacks, cancellation, and admin authorization.

### Manual checklist

1. **Guest session** — open the dashboard in a fresh browser, confirm it creates a guest session, then refresh and verify saved contacts remain.
2. **GPS permission** — press Refresh on the dashboard; allow and then deny permission in the browser to see both paths.
3. **Location capture** — confirm coordinates, accuracy and timestamp appear; verify the map marker and Google Maps link.
4. **SOS flow** — with no contacts, press SOS and verify the contact form opens. Save a consented number, press SOS again, then verify the fresh coordinates and per-contact status.
5. **Mock SMS** — read the backend console to see the exact generated message and fake SID; confirm nothing was sent to a real phone.
6. **Contacts** — add five contacts, attempt a sixth, confirm no SMS or OTP is sent, toggle consent, set a primary, edit and delete.
7. **History** — open an alert, confirm SMS logs, cancellation status and (if used) live updates.
8. **Status callbacks** — send a callback manually (see below) and watch the delivered count change.
9. **Shake detection** — test on a real phone; on desktops confirm the unsupported message appears.
10. **Admin authorization** — with a pre-existing admin session, verify admin screens; a guest session must be redirected to the dashboard.
11. **Responsiveness** — check phone, tablet and desktop widths, sidebar drawer, theme toggle and modals.
12. **API errors** — stop the database service or use invalid tokens to verify error handling.

Manual callback example (replace SID and token):

```bash
curl -X POST http://localhost:5000/api/sms/status-callback \
  -H "Content-Type: application/json" \
  -H "x-callback-token: YOUR_STATUS_CALLBACK_TOKEN" \
  -d '{"MessageSid":"MOCK...","MessageStatus":"delivered"}'
```

---

## 🔐 Security notes

- Supabase Auth manages passwords and refreshable access tokens. The API verifies bearer tokens with Supabase Auth.
- Role checks (`authorize('admin')`) guard all admin endpoints; the admin UI has a matching route guard.
- RLS policies enforce ownership in the database, including requests made outside the Express API. Admin access is determined by the app user's role.
- Input validation covers emails, E.164 phones, passwords, coordinates, alert ids and enums. A client-supplied map link is never trusted.
- Rate limiting is applied to the Express API and SOS creation; Supabase Auth has its own configurable rate limits.
- CORS allows only configured origins; helmet sets security headers; JSON bodies are size-limited.
- Twilio credentials and the status callback token exist only in the backend environment. The callback token is also stored in the non-API-exposed `private` schema for its restricted RPC.
- No hardcoded emergency contact numbers. Public tracking is limited to the specific active alert and valid unguessable share token.
- The publishable key is public by design; RLS and the caller's Supabase access token protect data. Never use a secret/service-role key in the frontend.
- Contact consent is recorded at save time (`consentRecordedAt`). No OTP or verification codes exist in the app.

---

## 🛠️ Troubleshooting

| Problem | Fix |
| --- | --- |
| "SUPABASE_URL and SUPABASE_PUBLISHABLE_KEY must be configured" | Set both backend Supabase values in `backend/.env` and the matching `VITE_` values in `frontend/.env`. |
| "Could not verify the Supabase schema" | Run `backend/supabase/schema.sql` in the Supabase SQL Editor and verify the project URL/key. |
| `time zone "GMT+..." not recognized` when sending an SOS | Restart the backend so date filters use ISO 8601 timestamps. |
| MongoDB import fails to connect to Supabase | For the one-time import only, set `SUPABASE_DB_URL` to a PostgreSQL connection string (not the project URL). |
| Guest profile is unavailable | Enable anonymous sign-ins in Supabase Auth, rerun `backend/supabase/schema.sql`, and retry the dashboard. |
| Imported account cannot see old data | Sign up with the exact same email address used in MongoDB, then confirm that email; the auth trigger links its records. |
| Invalid status callback token | Match `STATUS_CALLBACK_TOKEN` to the row in `private.callback_secrets`; rerun the documented SQL upsert after changing it. |
| GPS prompt never appears / "Location permission was denied" on phone | Use the **HTTPS** Network URL from Vite (`https://<lan-ip>:5173`) and accept the self-signed cert. Plain HTTP LAN addresses are not secure contexts, so browsers silently deny geolocation. On desktop, reset site permissions via the address-bar lock icon. |
| GPS reports kilometre-level accuracy | Allow precise location in browser and OS settings, enable device GPS, and retry outdoors. Desktop, Wi-Fi-only, or emulated locations may only provide a coarse network estimate; a web app cannot force the device to provide a better fix. |
| "No emergency contacts available" | Add a contact first. Contacts are saved instantly with no OTP; ensure consent is enabled to receive alerts. |
| Mock SMS not visible | Watch the backend terminal; the code/SID is printed there. |
| Twilio "sent" but not "delivered" | Delivery confirmation requires a reachable status callback (use ngrok locally) and carrier acceptance; check DLT rules for India. |
| CORS error in browser | In development, local/LAN origins are allowed automatically. In production, add custom frontend origins to `ALLOWED_ORIGINS` and restart the backend. Vercel preview URLs for this frontend project are allowed automatically. |
| Phone can load the UI but API calls fail | Check `VITE_API_URL` (or let the app auto-detect the LAN host), firewall ports 5173/5000, and that the phone is on the same Wi-Fi. GPS needs HTTPS or localhost. |
| 429 errors | Rate limits were hit; wait for the window or raise the limits in `.env`. |
| Vite build warning about chunk size | Expected for a single-page prototype; code splitting can be added later. |

---

## 🚀 Production notes

- Set `NODE_ENV=production`, a restrictive `ALLOWED_ORIGINS`, real `APP_URL`, and configure the production Supabase URL/publishable key.
- Enable Supabase anonymous sign-ins and run the current schema so guest accounts are provisioned with RLS ownership.
- Set `SMS_PROVIDER` to `textbee` or `twilio` and add its credentials as private backend environment variables. `mock` logs messages only and never sends SMS.
- Use HTTPS everywhere (required for geolocation and webhooks).
- Keep RLS enabled, restrict allowed redirect URLs, and take regular backups. Email confirmation can remain enabled for legacy email accounts.
- Terminate TLS at a reverse proxy and restrict inbound access to the API.
- Configure production email delivery and add account lockout/backoff if needed.
- Review Indian DLT/template compliance before sending to Indian numbers.
- Add monitoring/alerting for failed SMS logs and callback failures.
- Keep the disclaimer visible: this prototype is not an official emergency service.

---

**Built as a complete student prototype: reliable, privacy-conscious, secure by default and honest about what it cannot do.**
