# Sai Teja Gents PG — Accommodation, Direct Booking & AI Concierge

Full-stack **MERN** (MongoDB, Express, React, Node.js) Paying Guest (PG) management, direct room booking with advance payments, resident self-service portal, and RAG-powered AI Concierge platform built for **Sai Teja Gents PG** (`4th Cross Road, AECS Layout A Block, Brookefield / Kundalahalli, Bengaluru 560037` · [Google Maps](https://maps.app.goo.gl/ktCURhiqvwGhwMvz8)).

---

## Tech Stack (MERN)

| Layer | Technology |
| --- | --- |
| **Database (M)** | MongoDB Atlas + Mongoose (`9.x`), optional Atlas Vector Search (`vector_index`) with in-process cosine + lexical fallback |
| **Backend (E & N)** | Node.js + Express (`4.x`), TypeScript (`tsx`), JWT `HttpOnly` cookie auth, Zod validation, `bcryptjs`, Multer + `unpdf` |
| **Frontend (R)** | React `19`, React Router `7`, TanStack React Query `5`, Tailwind CSS `4` (with persistent Light/Dark mode), Vite `8` |
| **AI & RAG** | `@google/genai` (`gemini-4-hydrogen` chat + `gemini-embedding-2` 768-d embeddings), SSE streaming, LangChain text splitters |

---

## Key Features

### 1. Public PG Discovery, Cost Estimator & Direct Advance Booking
- **Overview & Location**: Highlights **Sai Teja Gents PG** (male-only), key amenities, house rules, starting rent, live vacant beds, and direct Google Maps directions.
- **Rooms & Live Bed Availability (`/rooms`)**: Filter rooms by sharing tier (`Single`, `Double`, `Triple`) and vacant beds only; inspect per-room rent, deposit, lock-in, and notice period.
- **Transparent Cost & Deposit Estimator**: Interactive calculator for monthly rent + sub-meter electricity (`₹9/unit`) + move-in total (`1st Month Rent + Security Deposit`).
- **Direct Room Booking & Advance Payment (`RoomBookingModal`)**:
  - Select an exact vacant bed (`101-A`, `102-B`, etc.) and preferred move-in date.
  - Choose an upfront advance tier of **20% (Token Lock)**, **50% (Advance)**, or **100% (Full Move-In)** via UPI, Razorpay, or Stripe.
  - Generates an instant transaction reference and downloadable HTML **Advance Booking Receipt** (`HS-ADV-...`).
- **Transparent Advance & Return % Policy**:
  - **100% Adjustment**: Full advance paid is deducted directly from the check-in invoice (zero brokerage).
  - **Pre-Check-In Cancellation Return %**:
    - **7+ days before move-in**: **100% return**
    - **3–6 days before move-in**: **75% return** (25% bed-hold deduction)
    - **0–2 days before move-in**: **50% return** (50% bed-hold deduction)
  - **Post-Check-In Security Deposit Return**: **100% return** after completing the room lock-in period with 30-day notice (within 7 working days), or **50% return** on early exit during lock-in.
- **1-Click Tour Scheduling (`TourBookingModal`)**: Book physical visits or virtual video walkthroughs.
- **Weekly Dining Menu (`/dining`)**: Monday–Sunday breakfast, lunch, and dinner menu with Veg / Non-Veg / Jain dietary filters.
- **Dark Mode Toggle**: Persistent light/dark theme switcher (`pg_theme` in `localStorage`) in the navigation bar.

### 2. Resident & Guest Self-Service Portal (`/resident`)
- **My Room Reservations & Advance Payments**: View confirmed/cancelled bookings, download advance receipts, preview live cancellation Return %, and cancel reservations (automatically releasing the bed back to `available`).
- **Rent & Utility Invoices**: View monthly rent + sub-meter electricity + meal credits and pay unpaid invoices with downloadable **HRA Rent Receipts**.
- **Daily Meal Opt-Out Toggle**: Opt out of upcoming breakfast/lunch/dinner slots to earn sustainability credits.
- **Maintenance Requests**: Raise and track maintenance tickets (`Wi-Fi`, `Plumbing`, `Housekeeping`, `Electrical`, `Other`).

### 3. Admin & Owner Console (`/admin`)
- **Bed Matrix & Rooms**: Create/edit/delete rooms, allocate beds (`available`, `occupied`, `notice_period`, `reserved`, `maintenance`), and onboard residents directly.
- **Operations (`Room Reservations`, `Tour Leads`, `Tickets`)**: Check in paid advance reservations (automatically crediting the advance on the initial invoice), cancel & refund reservations, convert tour leads to residents, and resolve maintenance tickets.
- **Property & JSON Import**: Update property metadata, house rules, or import structured PG JSON + Markdown rules.
- **Weekly Menu Editor**: Edit daily Veg/Non-Veg/Jain meals and dining timings.
- **Knowledge Base Manager**: Upload `.pdf` / `.md` / `.txt` documents or ingest text and trigger re-indexing for the AI Concierge.

### 4. Streaming AI PG Concierge (`ConciergeDrawer`)
- Grounded in live MongoDB room/bed inventory (`checkLiveBedAvailability` tool) and chunked property knowledge (`KnowledgeChunk`) with source citations.
- Supports 1-click tour modal triggering (`openTourBookingModal` tool) via Server-Sent Events (`/api/ai/chat`).

---

## Project Structure

```text
miniprj/
├── index.html                      # App shell & pre-paint dark mode script
├── server.ts                       # Express + Vite middleware / static dist entry point
├── package.json                    # Scripts and MERN dependencies
├── server/
│   ├── config/
│   │   ├── db.ts                   # Cached Mongoose connection & URI validation
│   │   └── atlas-vector-index.json # MongoDB Atlas Vector Search index definition
│   ├── controllers/                # Route handlers (auth, property, room, booking, resident, ticket, ai, admin)
│   ├── middleware/
│   │   └── authMiddleware.ts       # JWT cookie/bearer auth, CSRF origin check, role guards
│   ├── models/                     # Mongoose schemas (Property, Room, Bed, User, Booking, Ticket, KnowledgeChunk)
│   ├── routes/                     # Modular /api/* Express routers
│   ├── scripts/importRealData.ts   # CLI importer for real PG JSON + Markdown rules
│   ├── seeds/
│   │   ├── seed.ts                 # CLI seed runner
│   │   └── seedService.ts          # Idempotent Sai Teja Gents PG dataset & RAG chunk seeder
│   ├── services/                   # RAG ingestion, retrieval, streaming chat, knowledge sync, import
│   └── utils/                      # advancePolicy.ts, geminiClient.ts, asyncHandler.ts
└── src/
    ├── App.tsx                     # Router & global modals/drawers
    ├── index.css                   # Tailwind CSS v4 base + dark mode tokens
    ├── context/                    # AuthContext.tsx, ThemeContext.tsx
    ├── lib/                        # api.ts, receipts.ts, images.ts, utils.ts
    ├── types/pg.ts                 # Shared TypeScript interfaces
    ├── components/
    │   ├── admin/                  # Bed matrix, operations, menu editor, KB manager, onboarding modal
    │   ├── ai/                     # ConciergeDrawer.tsx
    │   ├── layout/                 # Navbar.tsx, Footer.tsx
    │   ├── public/                 # RoomCard, RoomBookingModal, TourBookingModal, PricingCalculator, WeeklyMenuTabs
    │   └── ui/                     # primitives.tsx (Button, Card, Input, Textarea, Select)
    └── pages/                      # HomePage, RoomsPage, DiningPage, ResidentPortalPage, AdminDashboardPage, AuthPage
```

---

## Environment Variables (`.env`)

See [.env.example](file:///c:/Users/Likhith%20kumar/Downloads/miniprj/.env.example) for template values:

- `MONGODB_URI` — MongoDB Atlas (or local MongoDB) connection string (without `<` `>` brackets around credentials).
- `GEMINI_API_KEY` — Google Gemini API key for AI Concierge responses and `gemini-embedding-2` embeddings.
- `SEED_SAMPLE_DATA` — Set `"true"` to auto-populate Sai Teja Gents PG data when the database is empty.
- `SEED_DEFAULT_PASSWORD` *(optional)* — Password assigned to seeded demo accounts when running `npm run seed` (if omitted, a random one-time password is generated and printed).
- `JWT_SECRET` *(optional)* — Signing secret for JWT session cookies (defaults to an ephemeral CSPRNG secret in dev).
- `PORT` *(optional)* — HTTP server port (defaults to `3000`).
- `APP_URL` — Base URL (e.g., `http://localhost:3000`).

---

## Getting Started

1. **Install dependencies**:
   ```bash
   npm install
   ```
2. **Configure `.env`**:
   Set `MONGODB_URI`, `GEMINI_API_KEY`, and `SEED_SAMPLE_DATA="true"`.
3. **Seed the database**:
   ```bash
   npm run seed
   ```
   Demo accounts created by the seed script:
   - **Admin**: `admin@saitejagentspg.in`
   - **Residents**: `rohit.sharma@saitejagentspg.in`, `arjun.mehta@saitejagentspg.in`, `karthik.reddy@saitejagentspg.in`
   - **Guest**: `rahul.verma@saitejagentspg.in`
4. **Start the development server**:
   ```bash
   npm run dev
   ```
   Open `http://localhost:3000` in your browser.
5. **Type-check & production build**:
   ```bash
   npm run lint
   npm run build
   ```

---

## API Overview (`/api`)

| Prefix | Key Endpoints |
| --- | --- |
| `/api/health` | `GET /` — Server, MongoDB connection state, and Gemini configuration status |
| `/api/auth` | `GET /setup-status`, `POST /bootstrap`, `POST /register`, `POST /login`, `POST /logout`, `GET /me` |
| `/api/properties` | `GET /`, `GET /primary`, `POST /` *(admin)*, `PUT /:id` *(admin)*, `PUT /:id/menu` *(admin)*, `PUT /:id/rules` *(admin)* |
| `/api/rooms` | `GET /`, `GET /:id`, `POST /` *(admin)*, `PATCH /:id` *(admin)*, `DELETE /:id` *(admin)*, `GET /beds/matrix` *(admin)*, `PATCH /beds/:id/allocate` *(admin)* |
| `/api/bookings` | `GET /advance-policy`, `POST /reserve`, `GET /my`, `GET /reservations` *(admin)*, `POST /reservations/:id/cancel`, `POST /tours`, `GET /tours` *(admin)*, `PATCH /tours/:id` *(admin)*, `GET /invoices`, `POST /invoices` *(admin)*, `POST /invoices/:id/pay` |
| `/api/residents` | `GET /` *(admin)*, `POST /onboard` *(admin)*, `GET /me/meal-opt-outs`, `PUT /me/meal-opt-outs` |
| `/api/tickets` | `GET /`, `POST /`, `PATCH /:id` *(admin)* |
| `/api/ai` | `POST /chat` (SSE), `GET /knowledge` *(admin)*, `GET /knowledge/content` *(admin)*, `POST /knowledge/text` *(admin)*, `POST /knowledge/upload` *(admin)*, `POST /knowledge/reindex` *(admin)*, `DELETE /knowledge` *(admin)* |
| `/api/admin` | `POST /import` *(admin)*, `DELETE /sample-data` *(admin)* |
