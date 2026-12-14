# VyapaarAI – Smart Business Assistant

**Tagline:** *VyapaarAI – Smarter Business, Simpler Growth.*

VyapaarAI is a full-stack AI-powered business management platform built for small shop owners and local businesses in India. It replaces paper notebooks and scattered spreadsheets with one unified workspace for inventory, daily sales billing, expense tracking, low-stock alerts, multilingual UI (English, Kannada, Hindi), CSV/printable reports, and grounded Google Gemini AI insights.

---

## Architecture Overview

- **Frontend:** React 19, TypeScript, Tailwind CSS v4, Recharts, Lucide React
- **Backend:** Express + TypeScript REST API (`server.ts` + modular `/server/` routes, services, middleware, database store)
- **Database:** Built-in **SQLite** database (`./data/vyapaarai.db`, WAL mode, foreign keys enabled, atomic `BEGIN IMMEDIATE` transactions) across 7 relational tables (`users`, `user_preferences`, `products`, `sales`, `expenses`, `alerts`, `chat_history`)
- **AI Engine:** Google Gemini API (`@google/genai`, `gemini-4-hydrogen`) strictly server-side
- **Authentication:** Strong email-and-password authentication with `bcryptjs` password hashing (cost 12), password complexity enforcement, JWT signed sessions (`HttpOnly` cookie + `Remember Me` option + Bearer support), and strict per-user data isolation

---

## Environment Variables (`.env.example`)

| Variable | Required | Description |
| --- | --- | --- |
| `GEMINI_API_KEY` | Yes (for AI features) | Server-side Google Gemini API key |
| `APP_URL` | Optional | Public URL of the deployed application |

No database URL, username, or password environment variables are required.

---

## Database & Deployment Storage Requirements

VyapaarAI automatically creates `./data/vyapaarai.db` and all required tables, indexes, and foreign-key constraints on startup using Node's built-in SQLite engine (`node:sqlite`) with WAL mode (`PRAGMA journal_mode = WAL;`) and transactional writes (`BEGIN IMMEDIATE` / `COMMIT` / `ROLLBACK`).

**Production Deployment Storage:**
- On platforms with ephemeral container filesystems (such as Cloud Run or Docker), mount a **persistent volume/disk** to the application's `./data` directory so `./data/vyapaarai.db` (and `./data/.session-secret`) persists across container restarts and redeployments.
- Run with a single writer instance (max instances = 1) when using local SQLite file storage so concurrent writes stay serialized without file-locking conflicts across multiple containers.

---

## API Documentation

### Authentication (`/api/auth`)
- `POST /api/auth/register` – Register a business account (`Full Name`, `Business Name`, `Email`, strong `Password`, `Confirm Password`, `Business Category`), enforce unique email & bcrypt hashing
- `POST /api/auth/login` – Authenticate registered email and password with optional `rememberMe` persistent session
- `POST /api/auth/logout` – Clear session cookie and terminate authenticated session
- `GET /api/auth/me` – Fetch authenticated user profile & preferences

### Products & Alerts (`/api/products`, `/api/alerts`)
- `GET /api/products` – Search, category filter, sort, and compute inventory cost/retail valuation
- `POST /api/products` – Add new product (auto-generates low-stock alert if below minimum)
- `PUT /api/products/:id` – Update product details & sync alerts
- `PATCH /api/products/:id/stock` – Adjust stock quantity (`add`, `subtract`, `set`)
- `DELETE /api/products/:id` – Delete product and associated alerts
- `GET /api/alerts` – List low-stock alerts with suggested restock quantities
- `PATCH /api/alerts/:id` & `PATCH /api/alerts/read-all` – Mark alerts read/unread

### Sales & Expenses (`/api/sales`, `/api/expenses`)
- `GET /api/sales` – Search & filter sales history
- `POST /api/sales` – Record sale atomically: validates stock, rejects insufficient stock, deducts inventory, computes gross profit, triggers low-stock alerts
- `GET /api/expenses` – Filter expenses by date, category, and search query
- `POST /api/expenses`, `PUT /api/expenses/:id`, `DELETE /api/expenses/:id` – Manage operating & stock purchasing expenses

### Analytics, Reports & AI (`/api/analytics`, `/api/ai`, `/api/settings`)
- `GET /api/analytics/summary` – Live KPIs, daily/weekly/monthly series, category sales, product performance, expense breakdown, recent activity
- `GET /api/analytics/reports/:type` – Live JSON preview or `format=csv` export (`daily_sales`, `weekly_sales`, `monthly_sales`, `expenses`, `profit`, `inventory`)
- `POST /api/ai/chat`, `GET /api/ai/chat/history`, `DELETE /api/ai/chat/history` – Grounded Gemini AI Business Assistant
- `GET /api/ai/insights` – Structured Gemini AI business insights (with honest insufficient-data detection)
- `PUT /api/settings/profile`, `PUT /api/settings/preferences`, `POST /api/settings/change-password`
- `POST /api/settings/demo/load`, `DELETE /api/settings/demo/clear` – Manage clearly tagged sample shop data

---

## Development & Deployment

```bash
npm install
npm run dev     # Starts Express + Vite on port 3000
npm run build   # Builds frontend bundle into dist/
npm run start   # Serves production app on port 3000
```
