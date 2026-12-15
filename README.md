# Railway Landline Directory & Complaint Management Portal

The public can search railway office landline numbers and register and track landline complaints. Authorised administrators manage the directory and handle complaints from a secure dashboard.

```
railway-landline-portal/
├── frontend/        Next.js 15 (App Router) · TypeScript · Tailwind CSS v4 · lucide-react
├── backend/         Node.js · Express 5 REST gateway · Prisma ORM · JWT + RBAC
│   └── prisma/      schema.prisma · migrations · seed.js
├── search-engine/   Python · FastAPI landline search service (internal only)
├── docs/API.md      Full API reference
└── .env.example     Every environment variable, by service
```

## Features

**Public site**
- Landline search by number (exact / partial) or by office, department, location or division name, with suggestions
- Browse the full directory by division and department, on a **map** (OpenStreetMap) or as a list, and download it as a **PDF**
- Register a complaint (no account), print or save the acknowledgement slip
- Track a complaint with landline number + registered mobile: progress tracker, office location map, timeline, and **star rating feedback** once resolved
- Notices & news page and scrolling announcements ticker, managed by admins
- About Us (overview, SCoRWWO, vision & milestones, divisions, network map, FAQ), Contact Us, live directory numbers on the home page

**Real-time**
- **Known-outage board**: admins post a fault once (by number prefix or whole division); it appears on every public page within a minute and on matching search results
- **Duplicate check while filing**: the complaint form warns if the line is under a known outage or already reported, before the citizen submits
- **Live admin console**: new complaints, status changes, escalations and outages arrive instantly (Server-Sent Events) with a toast and auto-refresh — no page reload
- **SMS to the citizen on every status change**
- **Nearest office finder** on the directory, using the browser's location

**Admin console**
- Dashboard with overdue, unassigned and "assigned to me" counts and notifications
- Landlines: add / edit / activate / delete, map-pin picker for the office location, Excel/CSV import, CSV export
- Complaints: assign to admins or field **staff**, resolution targets (**SLA**) per category, automatic escalation of overdue complaints, status workflow with internal and public remarks, citizen feedback, CSV export
- Notices manager (draft / publish, pin, ticker, expiry date, link)
- **Reports**: monthly volumes, by category / division / status, average & median time to resolve, SLA compliance, top problem lines, ratings, CSV export
- **Users & roles**: create accounts with temporary passwords, change roles (Super Admin, Admin, Staff, Viewer), deactivate, reset password or two-step login
- **Two-step login** with an authenticator app; audit log of every action
- **Bulk actions**: select many complaints and change status or assign them in one go
- **Saved replies**: standard citizen messages inserted into remarks with one click
- **Team workload**: open, overdue and resolved-per-person, live
- **Change history** per landline (who changed what, before → after) and **your own sign-in history**
- **Ctrl+K quick search** across complaints, landlines and pages

> The map uses OpenStreetMap's public tile server, which is fine for light use. For heavy production traffic, use your own tile server or a commercial tile provider (see the OpenStreetMap tile usage policy) and change the URL in `frontend/components/map/LeafletMap.tsx`.

### Added in the December 14 update
- **Complaint chat** — citizens and staff message each other on a complaint (with photos); internal notes stay private; SMS on every railway reply.
- **My saved numbers** — star any number; kept on the device, with call, share and "add to contacts" (vCard).
- **Installable app + offline** — web app manifest, service worker caching the directory and saved numbers, offline notice.
- **Auto-assign by division** — new complaints go to the least-busy lineman of that division.
- **Field staff quick actions** — "On the way → Reached → Fixed (photo/note)" on a phone-friendly *My field jobs* page.
- **Repeat-fault alerts** — lines with 3+ complaints in 30 days, flagged on the dashboard.
- **Data checks** — missing map points, inactive lines with open complaints, duplicate entries, divisions without staff.

## Architecture

```
 Browser ──► Next.js :3000 ──(/api/* rewrite)──► Express :4000 ──► PostgreSQL
                                                     │                 ▲
                                                     └─ X-Internal-Api-Key ─► FastAPI :8000 (read-only)
```

- The browser only talks to the Next.js origin. `/api/*` is proxied to Express, so auth cookies are first-party and `SameSite=Strict`.
- Express is the only gateway. It handles validation, auth, RBAC, rate limits, CSRF and audit logs, and forwards public searches to the Python service.
- The Python service binds to `127.0.0.1`, needs a shared API key, and uses a **read-only** DB session with a statement timeout.

## Prerequisites

| Tool | Version |
|---|---|
| Node.js | 20 or newer |
| Python | 3.11 or newer |
| PostgreSQL | 14 or newer, with the `pg_trgm` extension (included in standard builds) |

## 1. Database

```sql
-- as a PostgreSQL superuser
CREATE DATABASE railway_portal;
CREATE USER railway_app WITH PASSWORD 'change-me';
GRANT ALL PRIVILEGES ON DATABASE railway_portal TO railway_app;
\c railway_portal
GRANT ALL ON SCHEMA public TO railway_app;
CREATE EXTENSION IF NOT EXISTS pg_trgm;   -- the migration also does this if allowed

-- optional but recommended: a read-only role for the search service
CREATE USER railway_search_ro WITH PASSWORD 'change-me-too';
GRANT CONNECT ON DATABASE railway_portal TO railway_search_ro;
GRANT USAGE ON SCHEMA public TO railway_search_ro;
ALTER DEFAULT PRIVILEGES FOR ROLE railway_app IN SCHEMA public GRANT SELECT ON TABLES TO railway_search_ro;
```

(After running migrations, also run `GRANT SELECT ON landlines TO railway_search_ro;`.)

## 2. Backend (Express + Prisma)

```bash
cd backend
cp .env.example .env            # fill in every CHANGE_ME (see "Generating secrets")
npm install
npx prisma migrate deploy       # creates all tables, indexes, constraints
npm run seed                    # creates the first SUPER_ADMIN from SEED_ADMIN_* (+ optional sample data)
npm run dev                     # http://127.0.0.1:4000
```

Create more admins (there is no public sign-up):

```bash
npm run create-admin -- --username ops1 --email ops1@example.org --role ADMIN
# password is prompted for (hidden), or read from ADMIN_PASSWORD
```

Roles: `SUPER_ADMIN` (everything plus audit logs), `ADMIN` (manage landlines and complaints), `VIEWER` (read-only, mobile numbers masked).

## 3. Search engine (FastAPI)

```bash
cd search-engine
cp .env.example .env            # same DATABASE + same SEARCH_SERVICE_API_KEY as the backend
python -m venv .venv
.venv\Scripts\activate          # Windows   (macOS/Linux: source .venv/bin/activate)
pip install -r requirements.txt
python main.py                  # http://127.0.0.1:8000  (docs at /docs outside production)
```

> **Windows with Smart App Control:** if `import psycopg` fails with *"An Application Control policy has blocked this file"*, use psycopg's pure-Python mode with PostgreSQL's own (signed) `libpq.dll`:
> ```powershell
> $env:PSYCOPG_IMPL = "python"
> $env:PATH = "C:\Program Files\PostgreSQL\17\bin;$env:PATH"
> python main.py
> ```

## 4. Frontend (Next.js)

```bash
cd frontend
cp .env.example .env.local      # BACKEND_URL=http://127.0.0.1:4000
npm install
npm run dev                     # http://localhost:3000
```

Open http://localhost:3000. The **Admin** button leads to `/admin/login`, and **Complaint** leads to `/complaint`.

## Generating secrets

```bash
node -e "console.log(require('crypto').randomBytes(48).toString('hex'))"  # JWT_SECRET
node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"  # DATA_ENCRYPTION_KEY (must be 64 hex)
node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"  # HASH_PEPPER
node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"  # SEARCH_SERVICE_API_KEY
```

The backend refuses to start if a secret is missing or too short. **Do not change `DATA_ENCRYPTION_KEY` or `HASH_PEPPER` once there is data.** Stored mobile numbers, and OTP matching, depend on them.

## OTP delivery

- `OTP_DELIVERY=console` (development): the OTP is printed in the backend log, e.g. `[otp] (console delivery) to ******3210 for RLY-CMP-2026-0001: 123456`.
- `OTP_DELIVERY=webhook` (production): the backend POSTs `{ "to": "+919876543210", "message": "..." }` with `Authorization: Bearer $SMS_WEBHOOK_TOKEN` to `SMS_WEBHOOK_URL`. Point it at your approved SMS gateway or relay.

New-complaint notifications always appear in the dashboard (bell icon and recent list). Set `ADMIN_NOTIFY_WEBHOOK_URL` to also POST them to an approved channel. The mobile number is never included.

## Testing

Each test needs a migrated database. The backend e2e and search API tests also need the services described.

```bash
# Python search service: normalizer unit tests + API tests (DB tests auto-skip if DB is down)
cd search-engine && pytest -q

# Backend unit tests
cd backend && npm test

# Backend end-to-end workflow (needs DB + running search-engine on SEARCH_SERVICE_URL)
cd backend && npm run test:e2e

# Frontend type check + production build
cd frontend && npm run typecheck && npm run build
```

The e2e suite runs the Express app in-process. It points OTP delivery at a fake local SMS gateway so it can read the code. It checks:
- auth: wrong password, HTTP-only and SameSite cookies, CSRF rejection, RBAC, logout invalidation
- landline CRUD: normalization, duplicate detection, the hidden-from-public flag
- public search through the Python service: exact, partial and suggest
- complaint registration: validation, an unknown landline, attachment magic-byte check
- admin view: notification, decrypted vs masked mobile number
- OTP: identical responses for wrong details (anti-enumeration), wrong-OTP attempts, single use
- complaint status: transitions, history with responsible admin, internal remarks hidden from the citizen
- bulk CSV import results, and audit logging

All data it creates is removed afterwards.

### Manual walkthrough
1. Search `0442536` on the home page. Suggestions appear while typing, then results.
2. Click **Report a problem with this line**, submit, and note the complaint ID.
3. Go to **Track complaint**, enter the landline number and mobile number, and press **Track**.
4. Sign in at **Admin**, open **Complaints**, move the complaint to *Under Review*, then *Resolved* with remarks.
5. Track again. The citizen sees the new status, public remarks and timeline, but no internal notes.

## Security summary

| Area | Implementation |
|---|---|
| Passwords | bcrypt (12 rounds); lockout after 5 failures for 15 min; timing-safe for unknown users |
| Sessions | HS256 JWT in HTTP-only, SameSite=Strict, Secure (prod) cookie; issuer/audience checked; `tokenVersion` revocation on logout/password change |
| CSRF | Double-submit token (`rly_csrf` cookie ↔ `X-CSRF-Token` header) on every state-changing admin request |
| Authorization | `authenticate` + `authorize(roles)` on every `/api/admin` route; role re-read from DB per request |
| Input validation | Zod schemas server-side (plus client-side checks); DB CHECK constraints; Pydantic and normalizer in Python |
| SQL injection | Prisma (parameterised) and psycopg bound parameters only. No string-built SQL from user input |
| Rate limiting | Global, search, login, complaint, OTP request and OTP verify limiters, plus per-complaint OTP quota in the DB |
| OTP | 6-digit CSPRNG, HMAC-hashed with pepper, 5 min TTL, 5 attempts, single-use, older OTPs revoked on resend |
| Enumeration | Identical response for valid and invalid complaint/mobile pairs; constant-time hash compare; the website needs landline + mobile (20 tries / 15 min / IP), the mobile app needs an OTP |
| PII | Mobile numbers AES-256-GCM encrypted at rest. A separate HMAC is kept for matching. Masked for VIEWER and citizens |
| Uploads | Memory buffer, size limit, MIME allow-list, magic-byte verification, random server filenames, admin-only download with `nosniff` |
| CORS / headers | Strict origin allow-list; Helmet; Next.js security headers (X-Frame-Options DENY etc.) |
| Audit | Login (success/fail), logout, every landline/complaint change, bulk imports, complaint views and attachment downloads |
| Internal service | Python service bound to localhost, shared-key auth, read-only DB session, docs disabled in production |

## Deployment notes

1. Set `NODE_ENV=production` and `ENVIRONMENT=production`, and serve everything over **HTTPS** (cookies become `Secure`).
2. Put Next.js (`npm run build && npm start`) behind a reverse proxy such as nginx or a load balancer. Set `TRUST_PROXY` to the number of proxies in front of Express. `npm start` runs `frontend/server.js`, which tells the API each visitor's real IP so rate limits count per person; set `BEHIND_PROXY=true` for the website when the proxy in front already sets `X-Forwarded-For`.
3. Run Express (`npm start`) and FastAPI (`uvicorn main:app --host 127.0.0.1 --port 8000 --workers 2`) under a process manager such as systemd, PM2 or Docker. **Do not expose ports 4000 or 8000 publicly.**
4. Run `npx prisma migrate deploy` on every release.
5. On a Linux server, set `PDF_INDIC_FONT` to a `.ttf` font that has Hindi, Telugu and Latin letters, so PDFs can print them. Windows needs nothing.
6. Configure `OTP_DELIVERY=webhook` with your SMS gateway.
7. Back up PostgreSQL and the `backend/uploads` directory. Keep secrets in a secret manager.

See [docs/API.md](docs/API.md) for every endpoint.
