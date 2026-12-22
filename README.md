# RoamWise AI

A tour marketplace for Pakistan. Customers browse and book guided tours, pay
by Safepay, bank transfer (with an uploaded receipt) or cash, and plan custom
trips with an AI travel planner. Administrators manage tours, departures,
bookings, payments and customers.

| Part | Stack | Folder |
| --- | --- | --- |
| API | FastAPI, SQLAlchemy 2, Alembic, PostgreSQL, PyJWT, argon2 | `backend/` |
| Web app | Next.js 16 (App Router), React 19, Tailwind CSS 4, pnpm | `frontend/` |
| Local database | PostgreSQL 16 in Docker | `docker-compose.yml` |

## Prerequisites

- Python 3.12+
- Node.js 20+ and pnpm (`corepack enable` or `npm i -g pnpm`)
- Docker Desktop, for the local database. Any PostgreSQL works; set `DATABASE_URL` to it.

## Run locally

### 1. Database

```bash
docker compose up -d          # Postgres on localhost:5434 (override with ROAMWISE_DB_PORT)
```

### 2. Backend (http://localhost:8000, docs at /docs)

```bash
cd backend
python -m venv .venv
# Windows: .venv\Scripts\activate    macOS/Linux: source .venv/bin/activate
pip install -r requirements.txt
cp .env.example .env
```

Edit `backend/.env`:

- Set `JWT_SECRET_KEY` to a long random value, for example from
  `python -c "import secrets; print(secrets.token_urlsafe(48))"`.
- `DATABASE_URL` already points at the Docker database.

Then run:

```bash
python -m alembic upgrade head
python -m app.scripts.seed_catalog                  # optional sample tours, safe to re-run
python -m app.scripts.create_admin --email admin@example.com --name "RoamWise Admin"
#   asks for the password, or reads ROAMWISE_ADMIN_PASSWORD
uvicorn app.main:app --reload --port 8000
```

### 3. Frontend (http://localhost:3000)

```bash
cd frontend
pnpm install
cp .env.example .env.local    # NEXT_PUBLIC_API_URL=http://localhost:8000
pnpm dev
```

Customers sign up in the app. Administrators sign in with the account made by
`create_admin` and land on `/admin`.

### Quick start on Windows (PowerShell)

Run each block in its own terminal, starting from the repository root.

**Terminal 1: database and API**

```powershell
docker compose up -d
cd backend
python -m venv .venv
.\.venv\Scripts\Activate.ps1
pip install -r requirements.txt
Copy-Item .env.example .env
# Open backend\.env and set JWT_SECRET_KEY. To generate a value:
python -c "import secrets; print(secrets.token_urlsafe(48))"
python -m alembic upgrade head
python -m app.scripts.seed_catalog
python -m app.scripts.create_admin --email admin@example.com --name "RoamWise Admin"
uvicorn app.main:app --reload --port 8000
```

**Terminal 2: web app**

```powershell
cd frontend
pnpm install
Copy-Item .env.example .env.local
pnpm dev
```

Open http://localhost:3000. The API docs are at http://localhost:8000/docs.

On later runs, only these steps are needed:

1. Run `docker compose up -d`.
2. In `backend`, run `.\.venv\Scripts\Activate.ps1`, then `uvicorn app.main:app --reload --port 8000`.
3. In `frontend`, run `pnpm dev`.

### Troubleshooting

- **The footer shows "API unreachable"**: the backend is not running, or
  `NEXT_PUBLIC_API_URL` in `frontend/.env.local` is wrong. Restart `pnpm dev`
  after changing that file.
- **Port 5434 is already in use**: set `ROAMWISE_DB_PORT` to a free port
  before running `docker compose up -d`, and change the port in `DATABASE_URL`
  to match.
- **`Activate.ps1` is blocked**: run
  `Set-ExecutionPolicy -Scope CurrentUser RemoteSigned` once.
- **A browser request fails with a CORS error**: `FRONTEND_URL` in
  `backend/.env` must include the address the app is opened from, for example
  `http://localhost:3000`.
- **Card payments or the AI planner say "not configured"**: this is expected
  until their keys are set (see below).

## Optional integrations

The features below stay switched off until their keys are set. Until then the
API answers with a clear 503 "not configured" error, and nothing is faked.

| Feature | Settings in `backend/.env` |
| --- | --- |
| Safepay card payments | `SAFEPAY_SECRET_KEY`, `SAFEPAY_API_KEY`, `SAFEPAY_WEBHOOK_SECRET`, `SAFEPAY_ENVIRONMENT`, `SAFEPAY_REDIRECT_URL` (`<frontend>/payments/return`), `SAFEPAY_CANCEL_URL` (`<frontend>/payments/cancel`) |
| AI travel planner | `LLM_API_KEY`, `LLM_BASE_URL` (any OpenAI-compatible API), `LLM_MODEL`, `LLM_TIMEOUT_SECONDS` |
| Payment-proof storage in the cloud | `STORAGE_BACKEND=supabase`, `SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY`, `SUPABASE_STORAGE_BUCKET` (a **private** bucket) |

By default, proof files are saved under `backend/uploads/`, which git ignores.
`FRONTEND_URL` accepts a comma-separated list of allowed CORS origins.

The frontend can also show checkout text through `NEXT_PUBLIC_BANK_TRANSFER_INSTRUCTIONS`
and `NEXT_PUBLIC_CASH_PAYMENT_INSTRUCTIONS`. These values are public, so never
put secrets in any `NEXT_PUBLIC_*` variable.

## Tests and checks

```bash
cd backend && python -m unittest discover -s tests -t . -v   # in-memory SQLite, no .env needed
cd backend && python -m alembic check                          # models match migrations
cd frontend && pnpm lint && pnpm exec tsc --noEmit && pnpm build
```

## How payments work

1. A customer books a departure. The booking is `pending` and holds the seats.
2. The customer pays in one of three ways:
   - **Safepay:** redirect to Safepay, then back to `/payments/return`. That
     page calls `POST /api/payments/{id}/safepay/verify`. The payment is marked
     paid only when Safepay itself reports the tracker as ended with the
     matching amount. The signed webhook does the same in production.
   - **Bank transfer:** upload the receipt, then submit the bank reference.
     The payment stays `pending` until an admin checks the proof and approves
     or rejects it.
   - **Cash:** the payment stays `pending` until an admin records it.
3. A verified payment confirms the booking and produces a receipt. Admins can
   refund it.

## API endpoints

All paths start with `/api`. "Owner" means the signed-in customer who owns the
record. Admin routes require the `admin` role.

| Method | Path | Access |
| --- | --- | --- |
| GET | `/health`, `/db-check` | Public |
| POST | `/auth/register`, `/auth/login`, `/auth/refresh`, `/auth/logout` | Public |
| GET | `/auth/me`, `/auth/customer/me`, `/auth/admin/me` | Signed in |
| GET | `/tours`, `/tours/{tour_id}`, `/tours/{tour_id}/departures` | Public |
| GET | `/destinations`, `/destinations/{destination}` | Public |
| POST | `/tours` | Admin |
| PATCH / DELETE | `/tours/{tour_id}` | Admin |
| GET | `/admin/tours`, `/admin/tours/{tour_id}` | Admin |
| POST | `/tours/{tour_id}/departures` | Admin |
| GET | `/admin/departures` | Admin |
| PATCH / DELETE | `/admin/departures/{departure_id}` | Admin |
| POST | `/bookings` | Customer |
| GET | `/bookings/me`, `/bookings/{booking_id}` | Owner |
| POST | `/bookings/{booking_id}/cancel` | Owner |
| GET | `/admin/bookings`, `/admin/bookings/{booking_id}` | Admin |
| POST | `/admin/bookings/{booking_id}/confirm`, `/cancel`, `/complete` | Admin |
| POST | `/bookings/{booking_id}/payments/safepay-checkout` | Owner |
| POST | `/bookings/{booking_id}/payments/bank-transfer/proof` | Owner (multipart upload) |
| POST | `/bookings/{booking_id}/payments/bank-transfer` | Owner |
| POST | `/bookings/{booking_id}/payments/cash` | Owner |
| GET | `/payments/me`, `/payments/{payment_id}` | Owner |
| GET | `/payments/{payment_id}/receipt`, `/payments/{payment_id}/proof` | Owner |
| POST | `/payments/{payment_id}/safepay/verify` | Owner |
| GET | `/admin/payments`, `/admin/payments/{payment_id}`, `/admin/payments/{payment_id}/proof` | Admin |
| POST | `/admin/payments/{payment_id}/verify-bank-transfer`, `/verify-cash`, `/refund` | Admin |
| POST | `/webhooks/safepay` | Safepay HMAC signature |
| GET / PATCH | `/customers/me` | Customer |
| POST | `/customers/me/change-password` | Customer |
| GET | `/customers/me/bookings`, `/customers/me/bookings/{booking_id}` | Customer |
| GET | `/admin/customers`, `/admin/customers/{customer_id}` | Admin |
| PATCH | `/admin/customers/{customer_id}` | Admin |
| GET | `/admin/dashboard/summary`, `/admin/dashboard/statistics` | Admin |
| POST / GET | `/travel-planner/itineraries` | Customer |
| GET / PATCH | `/travel-planner/itineraries/{itinerary_id}` | Owner |
| POST | `/travel-planner/itineraries/{itinerary_id}/regenerate` | Owner |

There is interactive documentation at `http://localhost:8000/docs`. More
backend detail is in [backend/README.md](backend/README.md).

## Known limitations

- Pending bookings hold seats until they are cancelled. There is no automatic expiry.
- Login has no rate limiting.
- There is no password-reset email. Users change their password from Profile,
  or an admin updates their account.
- The browser keeps auth tokens in `localStorage`.
- Destinations come from the tours' `destination` field. There is no separate
  destinations table.
