# 💧 JalSetu: Water-Tanker Scheduler for Bengaluru Apartments

**Forecast when your sump will run dry, book tankers at fair prices, and verify every delivery with a gate OTP.**

JalSetu is a full-stack web app for apartment **resident welfare associations (RWAs)**, **residents** and **water-tanker suppliers** in Bengaluru. It turns ad-hoc WhatsApp tanker ordering into a transparent workflow: sump readings drive a *days-of-water-left* forecast, every supplier quote is checked against the government **BWSSB Sanchari Cauvery** tariff, and a tanker is only marked delivered when the driver enters the OTP the facility manager hands over at the gate.

![Manager dashboard](docs/screenshots/02-manager-dashboard.png)

---

## The problem

Large parts of Bengaluru, especially the newer areas such as Mahadevapura, Varthur, Whitefield and Sarjapur Road, still aren't on piped Cauvery water and depend on borewells plus **private water tankers**:

| Evidence | Source |
|---|---|
| In the 2024 crisis, apartments paid **₹1,500–₹6,000 per tanker** and had to ration water. The city has ~3,000 private tankers and a "tanker mafia" charging up to ₹3,000 per load. | [The Week, May 2025](https://www.theweek.in/news/india/2025/05/10/sanchari-cauvery-launched-to-curb-private-water-tanker-mafia-in-bengaluru.html) |
| BWSSB launched **Sanchari Cauvery** with fixed rates (4 kL ₹660 · 5 kL ₹700 · 6 kL ₹740 · 12 kL ₹1,290 within 2 km, +₹50/₹70 per km beyond), GPS tracking and **OTP-verified delivery**. | [Moneycontrol](https://www.moneycontrol.com/news/india/now-bengaluru-water-board-launches-app-based-door-to-door-tanker-service-13019455.html), [The Hindu](https://www.thehindu.com/news/cities/bangalore/amidst-rising-water-tanker-prices-bwssb-launches-sanchari-cauvery-initiative/article69557670.ece) |
| Apartments can bulk-book BWSSB water, but only with at least one month's advance and on a first-come, first-served basis. | [The Hindu, May 2025](https://www.thehindu.com/news/cities/bangalore/bwssb-opens-bulk-booking-for-bis-certified-sanchari-cauvery-water-for-bengaluru-apartments/article69625593.ece) |
| **July 2026:** with a weak monsoon, private 12 kL tankers cost ₹1,600–₹2,500 against ₹1,300 from BWSSB. Suppliers are pushing apartments into 2-year contracts, and BWSSB says it will digitise bulk MoUs with RWAs. | [The Hindu, Jul 2026](https://www.thehindu.com/news/national/karnataka/long-term-mous-between-sanchari-cauvery-apartments-to-counter-skyrocketing-water-tanker-prices/article71278092.ece) |
| Tanker-dependent gated communities add **₹3,500–₹4,500 per flat per month** to maintenance for water, up to ₹54,000 a year. | [acre&key, 2026](https://acrenkey.com/blogs/bengaluru-rainfall-deficit-tanker-bills-peripheral-flats-2026/) |
| Borewells are drying up early (Apr 2026). Many localities still rely on tankers. | [Bangalore Mirror, Apr 2026](https://bangaloremirror.indiatimes.com/bangalore/civic/thirsty-city-turns-to-tankers/articleshow/130449643.cms) |

**What goes wrong in practice:**

1. **Panic booking.** Facility managers only notice the sump is low when the pumps run dry, so they end up paying peak or "emergency" prices.
2. **No price reference.** RWAs rarely compare quotes against the BWSSB tariff, and 30–90% markups go unnoticed.
3. **Phantom or short deliveries.** Paper chits and WhatsApp messages mean the society can pay for tankers that never arrived.
4. **Opaque costs for residents.** Owners and tenants see a lump "water charge" in maintenance with no breakdown, and complaints get lost in group chats.

## What JalSetu does

| | Feature | Who |
|---|---|---|
| 📉 | **Sump forecast:** average daily consumption from readings (delivery-adjusted), *days of water left*, urgency level (Critical / Book now / Plan ahead / Healthy) and a suggested tanker mix (e.g. `7 × 12 kL + 1 × 4 kL`) | Manager, Resident |
| ⚖️ | **Fair-price check:** every quote is ranked and compared with the BWSSB Sanchari Cauvery tariff, including the per-km rule, and flagged *Fair*, *Above benchmark* or *Overpriced* | Manager |
| 🚚 | **Booking workflow:** a single state machine `REQUESTED → ACCEPTED → DISPATCHED → DELIVERED`, with reject/cancel, slot clash detection and optimistic concurrency | Manager, Vendor |
| 🔐 | **Gate-OTP delivery verification:** the 6-digit OTP is shown only to the manager and never to the vendor API. Delivery can't be closed without it, and the comparison is timing-safe | Manager, Vendor |
| 🧾 | **Spend transparency:** month-to-date spend, per-flat share, money paid above the government tariff, and BWSSB share of litres | Manager, Resident |
| 🛠️ | **Complaint desk:** residents raise *No water / Low pressure / Dirty water / Tanker delay* tickets, and managers move them to in-progress or resolved with a note | Resident, Manager |
| 👥 | **Role-based access:** JWT auth with three roles. Residents self-register with a society join code, and every query is scoped to the user's society or vendor | All |

### Screenshots

| Login with demo accounts | Compare quotes vs BWSSB tariff |
|---|---|
| ![Login](docs/screenshots/01-login.png) | ![Quotes](docs/screenshots/03-book-tanker-quotes.png) |
| **Bookings with gate OTP (manager only)** | **Vendor job board** |
| ![Bookings](docs/screenshots/04-manager-bookings-otp.png) | ![Vendor](docs/screenshots/06-vendor-jobs.png) |
| **Complaint desk** | **Resident view on mobile** |
| ![Complaints](docs/screenshots/05-manager-complaints.png) | <img src="docs/screenshots/07-resident-mobile.png" width="260" alt="Resident mobile" /> |

## Architecture

```mermaid
flowchart LR
  subgraph Client["React + TypeScript (Vite)"]
    UI[Role-based pages<br/>Dashboard · Book · Bookings · Jobs · Complaints]
    AuthCtx[Auth context<br/>JWT in localStorage]
  end

  subgraph API["Node.js + Express (TypeScript)"]
    MW[helmet · cors · JSON limit<br/>JWT authenticate · requireRole]
    Routes[/auth · /societies · /vendors · /bookings · /complaints/]
    Svc[Services<br/>forecast.ts · pricing.ts · societyData.ts]
    Zod[zod validation]
  end

  subgraph DB["Knex query builder"]
    MySQL[(MySQL 8<br/>docker-compose)]
    SQLite[(SQLite<br/>zero-setup fallback)]
  end

  UI -->|fetch /api/*| MW --> Zod --> Routes --> Svc --> DB
  DB --- MySQL
  DB --- SQLite
```

```mermaid
stateDiagram-v2
  [*] --> REQUESTED: Manager books (OTP generated)
  REQUESTED --> ACCEPTED: Vendor assigns driver + KA plate
  REQUESTED --> REJECTED: Vendor declines
  REQUESTED --> CANCELLED: Manager cancels
  ACCEPTED --> CANCELLED: Manager cancels
  ACCEPTED --> DISPATCHED: Vendor dispatches
  DISPATCHED --> DELIVERED: Vendor enters gate OTP ✔
  DELIVERED --> [*]
```

### Data model

```mermaid
erDiagram
  SOCIETIES ||--o{ USERS : has
  SOCIETIES ||--o{ SUMP_READINGS : logs
  SOCIETIES ||--o{ BOOKINGS : places
  SOCIETIES ||--o{ COMPLAINTS : receives
  VENDORS ||--o{ VENDOR_RATES : publishes
  VENDORS ||--o{ BOOKINGS : fulfils
  VENDORS ||--o{ USERS : "staffed by"
  USERS ||--o{ COMPLAINTS : raises
```

Full DDL: [`db/mysql-schema.sql`](db/mysql-schema.sql). The same tables are created programmatically by [`server/src/db/schema.ts`](server/src/db/schema.ts) for both MySQL and SQLite.

## Tech stack

- **Frontend:** React 18, TypeScript, Vite, React Router, Framer Motion and Lenis. Candy-water design system in hand-written CSS: colour-block bento tiles, pill toggles, sticker tags, an animated sump gauge, an SVG water-drop mascot, an interactive canvas water hero, View Transitions between screens, and full `prefers-reduced-motion` support
- **Backend:** Node.js, Express 4, TypeScript, zod validation, JWT (`jsonwebtoken`), `bcryptjs`, helmet
- **Database:** MySQL 8 (docker-compose) or SQLite (`better-sqlite3`), through Knex
- **Testing:** Vitest + Supertest, 32 tests: unit tests for pricing and forecasting, and API tests for auth, RBAC, validation and the booking state machine
- **DevOps:** GitHub Actions workflow (typecheck → test → build) in [`docs/ci/ci.yml`](docs/ci/ci.yml) (copy it to `.github/workflows/` to turn it on), multi-stage Dockerfile, Playwright screenshot script

## Getting started

### Option A: one command, no database setup (SQLite)

```bash
npm install
npm run dev
```

- Web app: http://localhost:5173 (Vite, proxies `/api` to the API)
- API: http://localhost:4000/api/health

`npm run dev` creates `server/data/jalsetu.sqlite` and loads demo data. To reset it, run `npm run db:setup -w server -- --reset`.

### Option B: MySQL with Docker

```bash
docker compose up --build
# → http://localhost:4000 (API + built React app)
```

### Option C: production build locally

```bash
npm run build:server && npm run build
npm start            # serves API + client/dist on http://localhost:4000
```

### Demo accounts (password `Jalsetu@2026`)

| Role | Email | What to try |
|---|---|---|
| Facility manager | `manager@varthurgreens.in` | Dashboard forecast, log a sump reading, compare quotes, book, view gate OTPs, resolve complaints |
| Resident | `resident@varthurgreens.in` | Water status, upcoming deliveries, raise a complaint |
| BWSSB supplier | `dispatch@sancharicauvery.in` | Accept → dispatch → deliver with the OTP from the manager's Bookings page |
| Private supplier | `ops@reddyaqua.in` | See how an overpriced quote is flagged |

Residents can also sign up at `/register` with join code `VGR2026`.

### Tests

```bash
npm test          # vitest + supertest against an in-memory SQLite DB
npm run lint      # strict TypeScript typecheck for server and client
```

## Deploying on Vercel

`vercel.json` deploys the repo as one ordinary Vercel project (no services):

| Piece | Source | Public path | What it is |
| --- | --- | --- | --- |
| Static site | `client/` → `client/dist` | `/*` (SPA fallback to `index.html`) | Vite + React build (`npm run build` builds only the client) |
| Function | `api/index.ts` | `/api/*` (rewritten to `/api`) | Re-exports the Express app from `server/src/app.ts`; routes keep their full `/api/...` paths |

Import settings: project name = repo name, Framework Preset = Other (vercel.json sets `framework: null`), Root Directory = `./` (never `client` or `server`), no build/output/install overrides. The client calls the API with relative `/api/...` URLs on the same domain.

Environment variables (Project Settings → Environment Variables):

- `JWT_SECRET` (**required**): any long random string. The API refuses to start in production without it.
- Database, pick one:
  - Default, nothing to set: SQLite in `/tmp`, re-seeded with demo data on every cold start. Good for a portfolio demo; data does not persist.
  - Persistent: `DB_CLIENT=mysql` plus `DATABASE_URL=mysql://user:pass@host:3306/jalsetu` (or the `MYSQL_*` variables) pointing at a hosted MySQL 8 database. Tables and demo data are created on first request.

## API reference

All endpoints are under `/api`. Authenticated routes need `Authorization: Bearer <jwt>`. Validation errors return `400 { error, details: [{ field, message }] }`.

| Method | Endpoint | Role | Description |
|---|---|---|---|
| GET | `/health` | public | Liveness + active DB client |
| GET | `/benchmark` | public | BWSSB Sanchari Cauvery tariff used for price checks |
| POST | `/auth/login` | public | `{ email, password }` → `{ token, user }` |
| POST | `/auth/register` | public | Resident sign-up `{ name, email, password, flatNo, joinCode }` |
| GET | `/auth/me` | any | Current user profile |
| GET | `/societies/:id/dashboard` | manager, resident (own society) | Forecast, readings, spend, upcoming deliveries, open complaints |
| POST | `/societies/:id/readings` | manager | `{ levelL, recordedAt? }` → new forecast |
| GET | `/vendors` | any | Suppliers with rate cards |
| GET | `/vendors/quotes?capacityL=12000&distanceKm=4.5` | manager | Ranked quotes with `benchmarkPrice`, `overchargePct`, `flag` |
| GET | `/bookings?status=ACTIVE` | any | Scoped list (society for manager/resident, own jobs for vendor) |
| GET | `/bookings/:id` | any (scoped) | One booking (OTP only for manager) |
| POST | `/bookings` | manager | `{ vendorId, capacityL, slotDate, slotWindow, notes? }` |
| PATCH | `/bookings/:id/status` | vendor / manager | `{ action: ACCEPT \| REJECT \| DISPATCH \| DELIVER \| CANCEL, ... }` |
| GET | `/complaints` | resident (own), manager (all) | Complaint tickets |
| POST | `/complaints` | resident | `{ category, description }` |
| PATCH | `/complaints/:id` | manager | `{ status: IN_PROGRESS \| RESOLVED, managerNote? }` |

<details>
<summary>Example: quote check</summary>

```http
GET /api/vendors/quotes?capacityL=12000
Authorization: Bearer eyJ...
```
```json
{
  "capacityL": 12000,
  "distanceKm": 4.5,
  "quotes": [
    { "vendorName": "BWSSB Sanchari Cauvery – Whitefield Connect Centre", "quotedPrice": 1500, "benchmarkPrice": 1500, "overchargePct": 0, "flag": "FAIR" },
    { "vendorName": "Sri Lakshmi Water Suppliers", "quotedPrice": 1940, "benchmarkPrice": 1500, "overchargePct": 29.3, "flag": "HIGH" },
    { "vendorName": "Reddy Aqua Tankers", "quotedPrice": 2640, "benchmarkPrice": 1500, "overchargePct": 76, "flag": "GOUGING" }
  ]
}
```
</details>

## How the forecast works

1. **Consumption:** for each pair of consecutive sump readings, `used = previous level + tanker litres delivered in between − current level`, averaged per day over the last 7 days.
2. **Effective level:** last reading + tankers delivered since that reading + tankers accepted or dispatched (incoming).
3. **Days left:** effective level ÷ daily consumption. Under 1 day is *Critical*, under 2 days is *Book now* (BWSSB promises delivery within 24 h), and under 3.5 days is *Plan ahead*.
4. **Suggested order:** the gap to 90% of sump capacity is split greedily into standard 12/6/5/4 kL loads.

## Impact (demo society, 240 flats)

With the seeded data (captured 7 Dec 2026), the dashboard shows **₹20,000 paid above the BWSSB tariff** on 32 loads, about ₹83 per flat for that period alone. It also shows that only 38% of litres came from Sanchari Cauvery. That's the kind of number an RWA committee can act on: move more of the load to BWSSB bulk booking and renegotiate private contracts.

## Project structure

```
├── client/                 React + TS (Vite)
│   └── src/{pages,components,api}
├── server/                 Express + TS API
│   ├── src/{routes,services,middleware,db}
│   └── tests/              vitest + supertest
├── db/mysql-schema.sql     MySQL 8 DDL
├── docker-compose.yml      MySQL + app
├── scripts/screenshots.mjs Playwright screenshot capture
└── docs/{screenshots,ci}/
```

## Roadmap

- SMS/WhatsApp alerts when urgency hits *Book now* (e.g. Twilio / Gupshup)
- IoT ultrasonic sump sensor ingestion instead of manual readings
- Monthly PDF statement per flat, plus occupancy-weighted cost split
- Import of the BWSSB bulk-booking MoU schedule

## Disclaimer

Society and supplier names in the seed data are fictional. BWSSB tariffs come from public news reports (May 2025) and may have changed, so check them with BWSSB before relying on them. This project is not affiliated with BWSSB.

---

Built by **Payaswini N** · [GitHub](https://github.com/payaswini126) · MIT License
