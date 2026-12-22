# Backend APIs

## Admin dashboard

The endpoints in this section require an administrator access token. Customer
responses never include password hashes; customer updates cannot change roles
or passwords. Customer accounts are deactivated rather than deleted so booking
and payment history remains intact.

| Method | Path | Purpose |
| --- | --- | --- |
| `GET` | `/api/admin/customers` | Search and filter customers with pagination |
| `GET` | `/api/admin/customers/{customer_id}` | View a customer's safe profile |
| `PATCH` | `/api/admin/customers/{customer_id}` | Update name/email or activate/deactivate |
| `GET` | `/api/admin/tours` | Search and filter all tours, including inactive tours |
| `GET` | `/api/admin/dashboard/summary` | Customer, tour, destination, booking, revenue, payment, and recent-booking totals |
| `GET` | `/api/admin/dashboard/statistics` | Daily booking and revenue statistics for a date range |

Customer listing supports `page`, `page_size` (maximum 100), `search`, and
`is_active`. The tour listing supports the marketplace's search, destination,
price, and duration filters, plus `is_active`.

Destinations are derived from tours rather than stored as separate records.
Administrators manage destination names when creating, updating, or deleting
tours; the existing public `/api/destinations` endpoints list destination
details. Existing admin APIs continue to manage tour mutations, departures,
bookings, payment verification, and refunds; these operations are not duplicated
by the dashboard.

Statistics default to the last 30 UTC calendar days and accept `start_date` and
`end_date` in ISO date format. The requested range is limited to 366 days.
Revenue is reported in PKR, with net revenue calculated as paid amounts less
refunds.

No database schema changes or migration are required for these APIs.

## AI travel planner

The planner endpoints require a customer access token. Generated plans are
saved automatically and every read or update is scoped to the signed-in
customer. Destinations are selected from the supported Pakistan destination
list in the request schema. Each plan uses PKR estimates for the full travel
group; generated estimates and dates are checked against the request.

| Method | Path | Purpose |
| --- | --- | --- |
| `POST` | `/api/travel-planner/itineraries` | Generate and save an itinerary |
| `GET` | `/api/travel-planner/itineraries` | Paginated itinerary history |
| `GET` | `/api/travel-planner/itineraries/{itinerary_id}` | Retrieve a saved itinerary |
| `PATCH` | `/api/travel-planner/itineraries/{itinerary_id}` | Customize and regenerate a saved itinerary |
| `POST` | `/api/travel-planner/itineraries/{itinerary_id}/regenerate` | Generate a fresh version using its saved constraints |

Set `LLM_API_KEY` in the backend environment. The planner uses an
OpenAI-compatible Chat Completions API; `LLM_BASE_URL` defaults to
`https://api.openai.com/v1`, `LLM_MODEL` defaults to `gpt-4o-mini`, and
`LLM_TIMEOUT_SECONDS` defaults to 45. The API key is stored as a secret setting
and is never returned in API responses. Provider rate limits return a
retryable `503` with `Retry-After`; network failures are also reported as
`503`, while malformed or constraint-breaking model output returns `502`.

Apply the itinerary table migration from the `backend` directory:

```powershell
python -m alembic upgrade head
```

## Customer dashboard

The customer dashboard endpoints require a customer access token. Profile
responses omit roles, account flags, and password hashes. Profile updates only
accept a name and/or email; change-password requests verify the current
password and revoke the customer's stored refresh tokens.

| Method | Path | Purpose |
| --- | --- | --- |
| `GET` | `/api/customers/me` | Read the signed-in customer's profile |
| `PATCH` | `/api/customers/me` | Update profile name and/or email |
| `POST` | `/api/customers/me/change-password` | Change password |
| `GET` | `/api/customers/me/bookings` | Paginated booking history with tour, departure, and payment statuses |
| `GET` | `/api/customers/me/bookings/{booking_id}` | Owned booking details with tour, departure, and payment details |

The existing `/api/payments/me` and `/api/payments/{payment_id}` endpoints
provide paginated payment history and individual payment details. The existing
`/api/bookings/me` and `/api/bookings/{booking_id}` endpoints remain available.

## Safepay setup

Copy the Safepay settings from `.env.example` into `.env` and set the sandbox
secret key, API key, webhook secret, redirect URL, and cancel URL. The default
environment is `sandbox`. Use `production` only with live credentials and
HTTPS redirect/cancel URLs.

Configure Safepay to send `payment.succeeded`, `payment.failed`, and
`payment.refunded` events to `https://<api-host>/api/webhooks/safepay`. The
webhook uses the raw request body and the `X-SFPY-SIGNATURE` HMAC-SHA512
header. Payment success is recorded only after the signed event, tracker
state, amount, and currency are checked.

Bank-transfer proof is either uploaded to the API (`POST
/bookings/{booking_id}/payments/bank-transfer/proof`, JPEG/PNG/WebP/PDF checked
by file signature, at most `MAX_PROOF_UPLOAD_BYTES`) and referenced by the
returned `proof_key`, or submitted as an HTTPS URL to a file hosted elsewhere.
Exactly one of `proof_key` or `proof_url` is required. Uploaded files are
private: only the payment owner and administrators can download them, through
access-checked endpoints. They are stored on local disk (`STORAGE_BACKEND=local`,
`UPLOAD_DIR`) or in a private Supabase Storage bucket (`STORAGE_BACKEND=supabase`).
The API never fetches a submitted `proof_url`.

Safepay cannot reach a webhook on `localhost`, so the frontend's return page
calls `POST /payments/{payment_id}/safepay/verify`. That endpoint asks Safepay
for the tracker and marks the payment paid only if Safepay reports
`TRACKER_ENDED` with a matching tracker, amount and currency. It never trusts
the browser redirect alone. Bank transfers
and cash stay pending until an administrator verifies them. Safepay refunds
are initiated through Safepay and stay pending verification until Safepay
confirms the refunded tracker state; bank and cash refunds require an
administrator-provided refund reference.

## Payment endpoints

All paths below are under `/api`.

| Method | Path | Access |
| --- | --- | --- |
| `POST` | `/bookings/{booking_id}/payments/safepay-checkout` | Customer |
| `POST` | `/bookings/{booking_id}/payments/bank-transfer/proof` | Booking owner (multipart `file`) |
| `POST` | `/bookings/{booking_id}/payments/bank-transfer` | Customer |
| `POST` | `/bookings/{booking_id}/payments/cash` | Customer |
| `GET` | `/payments/me` | Customer |
| `GET` | `/payments/{payment_id}` | Payment owner |
| `GET` | `/payments/{payment_id}/receipt` | Payment owner, verified payment |
| `GET` | `/payments/{payment_id}/proof` | Payment owner |
| `POST` | `/payments/{payment_id}/safepay/verify` | Payment owner |
| `GET` | `/admin/payments` | Admin |
| `GET` | `/admin/payments/{payment_id}` | Admin |
| `GET` | `/admin/payments/{payment_id}/proof` | Admin |
| `POST` | `/admin/payments/{payment_id}/verify-bank-transfer` | Admin |
| `POST` | `/admin/payments/{payment_id}/verify-cash` | Admin |
| `POST` | `/admin/payments/{payment_id}/refund` | Admin |
| `POST` | `/webhooks/safepay` | Safepay signature |

Payment amounts are derived from the booking total and charged in PKR. Customers
cannot submit payment amounts or statuses.

## Migration and checks

From the `backend` directory, apply the payment schema and event-idempotency
migration (and any earlier pending migrations) with:

```powershell
python -m alembic upgrade head
```

Check the current revision with `python -m alembic current`. Run all backend
tests (they use in-memory SQLite and need no `.env`) with
`python -m unittest discover -s tests -t . -v`.

## Tours, itineraries and bookings

- Tours have an `itinerary` list of `{day, title, description}` (days numbered
  1..n in order, no more days than `duration_days`).
- `GET /admin/tours/{tour_id}` returns a tour to an admin even when it is hidden.
- `POST /admin/bookings/{booking_id}/complete` marks a confirmed booking
  completed once its departure date has passed.

## Admin account and sample catalog

```powershell
$env:ROAMWISE_ADMIN_PASSWORD = "<a strong password>"   # or omit to be prompted
python -m app.scripts.create_admin --email admin@example.com --name "RoamWise Admin"
python -m app.scripts.seed_catalog   # idempotent: 8 Pakistan tours + departures
```
