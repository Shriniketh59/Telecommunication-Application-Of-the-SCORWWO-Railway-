# API Reference

All browser traffic goes to the **Next.js origin** (`http://localhost:3000`), which proxies `/api/*` to the Express gateway (`http://127.0.0.1:4000`). The Python search service is internal only.

Errors always look like:

```json
{ "error": "Human readable message", "details": [{ "field": "mobileNumber", "message": "..." }] }
```

| Status | Meaning |
|---|---|
| 400 | Validation failed / invalid input |
| 401 | Not signed in, session expired, or tracking not verified |
| 403 | Signed in but role not allowed, or missing CSRF token |
| 404 | Not found |
| 409 | Duplicate landline number / record in use |
| 423 | Admin account temporarily locked (5 failed logins → 15 min) |
| 429 | Rate limit / OTP attempt limit reached |
| 502/503 | Search service or SMS gateway unavailable |

---

## Public endpoints (no authentication)

### `GET /api/search?q=&page=&pageSize=`
Landline search (proxied to the Python service). `pageSize` ≤ 50.
- **Number search:** `q` with digits, spaces, dashes, brackets, `+`; minimum 3 digits.
- **Name search:** any `q` containing a letter searches office name, department, location, division and section (3–60 characters; letters, digits, spaces and `& . , ' ( ) / -`). Results have `matchType: "name"`.

```json
{
  "query": "0442536", "normalizedQuery": "0442536", "exactMatch": false,
  "total": 3, "page": 1, "pageSize": 10, "totalPages": 1, "tookMs": 1.4,
  "results": [{
    "landlineNumber": "04425361234", "department": "Signal & Telecom",
    "officeName": "Divisional Office", "railwayDivision": "Chennai",
    "location": "Park Town, Chennai", "section": "Block B, Room 12",
    "operationalStatus": "ACTIVE", "matchType": "prefix"
  }]
}
```
`matchType` is `exact`, `prefix`, `partial` (number search) or `name` (name search). Only records with `isPublic = true` are returned.

### `GET /api/search/suggest?q=`
Type-ahead (≥ 2 digits, or ≥ 2 characters for a name). Returns `{ query, suggestions: [{ landlineNumber, officeName, railwayDivision }] }` (max 8). Invalid input returns an empty list.

### `GET /api/stats`
Aggregate numbers for the home page (public landlines only, cached 60 s):
`{ landlines, activeLandlines, divisions, departments, complaintsRegistered, complaintsResolved, generatedAt }`.

### `GET /api/notices?page&pageSize&category` · `GET /api/notices/:id` · `GET /api/notices/ticker`
Published, non-expired notices (pinned first). `category`: `NOTICE` · `NEWS` · `CIRCULAR` · `EVENT`. The ticker returns up to 10 items marked "show in ticker".

### `GET /api/directory?division&department`
All public landlines (≤ 5000) with `latitude`/`longitude` for the map, plus the list of divisions and departments.

### `GET /api/directory/pdf?division&department`
The same list as a printable A4 PDF, grouped by division. Rate limited (10 / hour / IP).

### `GET /api/outages`
Active known outages (cable cuts, exchange faults). Each has `numberPrefixes` (lines starting with these digits) or a `railwayDivision`.

### `GET /api/complaints/check?landline=`
Pre-check while a citizen types a number: `{ found, officeName, openReports, latest: { status, statusLabel, reportedAt }, outages: [...] }`. Never returns complaint IDs or personal data.

### `GET /api/complaints/meta`
Complaint categories and attachment settings.

### `POST /api/complaints`
`application/json` or `multipart/form-data` (when attaching a file).

| Field | Rules |
|---|---|
| `landlineNumber` | 6–15 digits after removing separators; must exist in the directory |
| `mobileNumber` | Indian mobile, 10 digits (`+91` / `0` prefix accepted) |
| `complaintCategory` | `LANDLINE_NOT_WORKING` · `INCOMING_NOT_WORKING` · `OUTGOING_NOT_WORKING` · `VOICE_QUALITY` · `FREQUENT_DISCONNECTION` · `OTHER` |
| `description` | 10–2000 characters |
| `attachment` | optional; JPG/PNG/PDF; ≤ `MAX_UPLOAD_MB`; content is magic-byte checked |

`201` → `{ "message": "...", "complaint": { "complaintNumber": "RLY-CMP-2026-0001", "status": "SUBMITTED", "createdAt": "...", "landlineNumber": "..." } }`

Rate limit: 10 / hour / IP.

### `POST /api/track` (website)
`{ landlineNumber, mobileNumber, complaintNumber? }` → `200 { complaint, complaints }` and sets the same `rly_track` cookie as the OTP route. Opens the newest complaint for the pair; pass `complaintNumber` to open another from `complaints`. Any mismatch returns the same `404`. Limit: 20 / 15 min / IP.

### `GET /api/track/complaint/pdf`
The tracked complaint as an A4 PDF on the railway letterhead. Needs the `rly_track` cookie. Admins use `GET /api/admin/complaints/:id/pdf` (STAFF: own complaints only). Both have the mobile number masked and no internal remarks.

### `POST /api/track/request-otp` (mobile app)
`{ "complaintNumber": "RLY-CMP-2026-0001", "mobileNumber": "9876543210" }`

Always returns the same `200` message whether or not the pair matches (prevents complaint enumeration). An OTP is sent only when it matches. Limits: 5 requests / 15 min / IP, and 3 OTPs / 15 min / complaint.

### `POST /api/track/verify`
`{ complaintNumber, mobileNumber, otp }` → `200 { complaint }` and sets an HTTP-only `rly_track` cookie (15 min, path `/api/track`).
OTPs are 6 digits, expire after `OTP_TTL_SECONDS`, are single-use, and are invalidated after `OTP_MAX_ATTEMPTS` wrong tries.

Citizen view (no internal remarks, no admin names, mobile masked):
```json
{
  "complaintNumber": "RLY-CMP-2026-0001", "landlineNumber": "04425361234",
  "officeName": "...", "railwayDivision": "...",
  "complaintCategory": "LANDLINE_NOT_WORKING", "complaintCategoryLabel": "Landline not working",
  "description": "...", "status": "RESOLVED", "rejectionReason": null,
  "latestRemarks": "Cable replaced.", "mobileMasked": "******3210",
  "submittedAt": "...", "updatedAt": "...",
  "timeline": [{ "status": "SUBMITTED", "remarks": "Complaint registered.", "at": "..." }]
}
```

### `GET /api/track/complaint`
Returns the verified complaint again while the `rly_track` cookie is valid (`401` otherwise).

### `POST /api/track/feedback`
`{ "rating": 1-5, "comment"?: string }` — needs the `rly_track` cookie from OTP verification. Allowed once, only when the complaint is RESOLVED or CLOSED.

### `GET /api/track/messages` · `POST /api/track/messages`
Two-way chat for the verified complaint (tracking cookie required). POST is multipart: `body` (1–1000 chars) and optional `attachment` (JPG/PNG/PDF). Internal staff notes and staff names are never returned. Closed/rejected complaints refuse new messages; max 20 citizen messages a day.

### `POST /api/track/end`
Clears the tracking cookie.

### `GET /api/health`
`{ "status": "ok", "checks": { "api": "ok", "database": "ok", "search": "ok" } }` (503 when degraded).

---

## Authentication

There is **no sign-up endpoint**. Admins are created with `npm run seed` or `npm run create-admin`.

### `POST /api/auth/login`
`{ "identifier": "username or email", "password": "..." }` → `{ admin, expiresInMinutes }`.
Sets `rly_admin` (JWT, HTTP-only, SameSite=Strict, Secure in production) and `rly_csrf` (readable). Rate limit 10 / 15 min / IP.

### `GET /api/auth/me` → `{ admin }`
### `POST /api/auth/login/2fa`
When `login` answers `{ requires2fa: true, challenge }`, send `{ challenge, code }` (6-digit authenticator code, challenge valid 5 min) to finish signing in.

### `POST /api/auth/2fa/setup` · `/2fa/enable` `{code}` · `/2fa/disable` `{password, code}`
Turn on authenticator-app two-step login (setup returns a QR code `qrDataUrl` and the key).

### `GET /api/auth/activity`
Your own last 15 sign-ins and security changes (time, IP, browser).

### `POST /api/auth/logout` — invalidates **all** sessions of that admin (token version bump).
### `POST /api/auth/change-password` — `{ currentPassword, newPassword }` (≥ 10 chars, upper/lower/digit).

**CSRF:** every non-GET request to `/api/auth/*` (except login) and `/api/admin/*` must send header `X-CSRF-Token` equal to the `rly_csrf` cookie.

---

## Admin endpoints (`/api/admin`, authenticated)

Roles: `SUPER_ADMIN` (everything), `ADMIN` (landlines, notices, all complaints, assigning), `STAFF` (field staff — sees and updates only complaints assigned to them), `VIEWER` (read-only; mobile numbers masked).

Accounts created or reset by a super admin get `mustChangePassword`; every `/api/admin/*` call returns 403 until they change it via `/api/auth/change-password`.

| Method & path | Roles | Description |
|---|---|---|
| `GET /dashboard` | all | Counts: landlines total/active/inactive; complaints total/pending/resolved, by status & category; 6 recent |
| `GET /notifications` | all | Latest 20 in-app notifications + `unreadCount` |
| `POST /notifications/read-all` | all | Mark all read |
| `GET /landlines?page&pageSize&q&status&division&department&sortBy&sortDir` | all | Paginated list (`q` matches number, office, department, division, location) |
| `GET /landlines/filters` | all | Distinct divisions & departments |
| `GET /landlines/check-duplicate?number=&excludeId=` | all | `{ duplicate: boolean }` |
| `GET /landlines/:id` | all | One record with complaint count |
| `POST /landlines` | SUPER_ADMIN, ADMIN | Create (409 on duplicate) |
| `PUT /landlines/:id` | SUPER_ADMIN, ADMIN | Partial update |
| `PATCH /landlines/:id/status` | SUPER_ADMIN, ADMIN | `{ operationalStatus: "ACTIVE" \| "INACTIVE" }` |
| `DELETE /landlines/:id` | SUPER_ADMIN, ADMIN | Delete (409 if complaints reference it — deactivate instead) |
| `POST /landlines/import?mode=skip\|upsert` | SUPER_ADMIN, ADMIN | multipart `file` (.csv/.xlsx ≤ 5 MB, ≤ 5000 rows) → `{ totalRows, created, updated, skipped, failed, errors[] }` |
| `GET /landlines/import/template` | SUPER_ADMIN, ADMIN | CSV template |
| `GET /landlines/export?q&status&division` | all | CSV download of matching records (≤ 10,000 rows), audited |
| `GET /complaints?page&pageSize&q&status&category&sortDir` | all | `q` = complaint ID or landline number |
| `GET /complaints/export?q&status&category` | all | CSV download (mobile masked for VIEWER; cells starting with `= + - @` are neutralised), audited |
| `GET /complaints/:id` | all | Full detail incl. history with responsible admin |
| `PATCH /complaints/:id` | SUPER_ADMIN, ADMIN | `{ status?, internalRemarks?, resolutionRemarks?, rejectionReason? }` |
| `GET /complaints/:id/attachment` | SUPER_ADMIN, ADMIN | Download attachment |
| `GET /complaints/assignable` | all | Active admins / staff complaints can be assigned to |
| `GET /complaints?assigned=me\|unassigned&overdue=true` | all | Extra filters (STAFF are always limited to their own) |
| `PATCH /complaints/:id` `{ assignedToId?, dueAt? }` | SUPER_ADMIN, ADMIN | Assign / re-assign and change the resolution target |
| `GET /notices` · `POST /notices` · `PUT /notices/:id` · `DELETE /notices/:id` | SUPER_ADMIN, ADMIN | Manage notices (draft / published, pinned, ticker, expiry, link) |
| `GET /reports?from&to` · `GET /reports/export` | SUPER_ADMIN, ADMIN, VIEWER | Monthly volumes, by category / division / status, avg & median resolution time, SLA compliance, top landlines, ratings |
| `GET /users` · `POST /users` · `PATCH /users/:id` | SUPER_ADMIN | List / create (temporary password returned once) / change role or deactivate |
| `POST /users/:id/reset-password` · `POST /users/:id/reset-2fa` | SUPER_ADMIN | Issue a new temporary password / turn off two-step login |
| `GET /events` | all | **Live updates** (Server-Sent Events): `complaint.created`, `complaint.updated`, `complaint.escalated`, `outage.changed`. No personal data. STAFF only receive events for their own complaints. |
| `GET /outages?status` · `POST /outages` · `PATCH /outages/:id` | view: all · change: SUPER_ADMIN, ADMIN | Post / edit / resolve known outages; list shows how many open complaints each covers |
| `POST /complaints/bulk` | SUPER_ADMIN, ADMIN | `{ ids[≤100], status?, assignedToId?, resolutionRemarks?, internalRemarks?, rejectionReason? }` — each complaint keeps its own rules, history, live event and SMS; returns per-complaint results |
| `GET /reply-templates` · `POST` · `PUT /:id` · `DELETE /:id` | read: all · change: SUPER_ADMIN, ADMIN | Saved replies for complaint remarks |
| `GET /workload` | SUPER_ADMIN, ADMIN, VIEWER | Per person: open, overdue, resolved in last 30 days, average hours to resolve; plus unassigned count |
| `GET /landlines/:id/history` | all | Who changed the record, when, and field-by-field before → after |
| `GET /quick-search?q=` | all | Ctrl+K search across complaints (scoped for STAFF) and landlines |
| `GET /audit-logs?page&pageSize&action&entityType&adminId` | SUPER_ADMIN | Audit trail |

**Status SMS:** whenever a complaint's status changes, the citizen gets an SMS through the same channel as OTPs (`OTP_DELIVERY`). Remark-only updates do not send SMS.

**SLA:** every new complaint gets `dueAt` = registration time + target hours by category (not working 24 h, incoming/outgoing 48 h, voice quality / disconnection 72 h, other 96 h). Every 10 minutes the API marks open complaints past `dueAt` as escalated and adds an "Overdue" admin notification (once per complaint).

Landline body:
```json
{
  "landlineNumber": "044-2536 1234", "department": "Signal & Telecom",
  "officeName": "Divisional Office", "railwayDivision": "Chennai",
  "location": "Park Town", "section": "Block B", "operationalStatus": "ACTIVE", "isPublic": true
}
```

Complaint status transitions (enforced server-side, row-locked):

```
SUBMITTED    → UNDER_REVIEW | IN_PROGRESS | RESOLVED | REJECTED
UNDER_REVIEW → IN_PROGRESS | RESOLVED | REJECTED
IN_PROGRESS  → UNDER_REVIEW | RESOLVED | REJECTED
RESOLVED     → IN_PROGRESS | CLOSED
REJECTED     → UNDER_REVIEW | CLOSED       (REJECTED requires rejectionReason)
CLOSED       → (terminal; internal remarks only)
```

Every update writes a `complaint_history` row (previous/new status, internal remarks, public remarks, admin, timestamp) and an audit log entry.

---

### Chat, field work and quality checks
| Method & path | Roles | Notes |
|---|---|---|
| `GET /complaints/:id/messages` | all (STAFF: own jobs) | Full thread incl. internal notes |
| `POST /complaints/:id/messages` | SUPER_ADMIN, ADMIN, STAFF | multipart `body`, `internal`, `attachment`; public replies SMS the citizen |
| `GET /complaints/:id/messages/:mid/attachment` | all (scoped) | |
| `GET /my-jobs` | SUPER_ADMIN, ADMIN, STAFF | Caller's open assigned complaints with office location |
| `POST /complaints/:id/field` | assignee | `step` = `EN_ROUTE` \| `ON_SITE` \| `FIXED` (FIXED needs `note` or `photo`; resolves the complaint) |
| `GET /repeat-faults?days=30&min=3` | all | Lines with repeated complaints in the window |
| `GET /data-quality` | SUPER_ADMIN, ADMIN, VIEWER | Missing map location, inactive lines with open complaints, duplicates, team gaps |

New complaints are auto-assigned to the active STAFF member whose `homeDivision` matches the line's division and who has the fewest open jobs (set the division on the Users page).

## Internal search service (Python, not public)

Requires header `X-Internal-Api-Key: <SEARCH_SERVICE_API_KEY>`. Bind to `127.0.0.1` or a private network.

| Endpoint | Params |
|---|---|
| `GET /internal/search` | `q` (1–30 chars), `page` (≥1), `page_size` (1–50) |
| `GET /internal/suggest` | `q`, `limit` (1–20) |
| `GET /internal/health` | — |

Interactive docs at `http://127.0.0.1:8000/docs` when `ENVIRONMENT` is not `production`.
