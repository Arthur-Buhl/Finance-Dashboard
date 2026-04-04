# Personal Finance Dashboard

Full-stack personal finance application. Import your bank transactions (CSV / Excel), visualize spending by category, and track your budget through an interactive dashboard.

---

## Features

- **Sign up / Sign in** with password (bcrypt hash, JWT sessions)
- **CSV / Excel import** from any French bank (Boursorama, BNP, Credit Agricole, SG, La Banque Postale, Revolut, N26...)
- **Automatic format detection** (separator, columns, French date formats)
- **Auto-categorization** of transactions by keyword (food, transport, housing, health...)
- **Manual recategorization** in one click, without modifying the original data
- **Interactive dashboard**: spending pie chart, monthly trend bar chart, period filters
- **Plaid integration** (sandbox) to link a bank account via API
- **Dark theme** with responsive UI

---

## Tech Stack

| Layer | Technology |
|---|---|
| Framework | Next.js 14 (App Router) |
| Language | TypeScript (strict mode) |
| Styling | Tailwind CSS |
| Charts | Recharts |
| Database | PostgreSQL + Prisma ORM |
| Auth | NextAuth.js (JWT + bcrypt) |
| Banking API | Plaid (Sandbox) |
| File parsing | SheetJS (xlsx) |
| Validation | Zod |

---

## Quick Start

### Prerequisites

- Node.js 18+
- PostgreSQL

### Installation

```bash
git clone https://github.com/your-username/finance-dashboard.git
cd finance-dashboard
npm install
```

### Configuration

```bash
cp .env.example .env.local
```

Edit `.env.local`:

```env
DATABASE_URL=postgresql://user:password@localhost:5432/finance_db

NEXTAUTH_SECRET=a_long_random_secret_key
NEXTAUTH_URL=http://localhost:3000

# Optional (only needed for Plaid integration)
PLAID_CLIENT_ID=
PLAID_SECRET=
PLAID_ENV=sandbox
```

### Database

```bash
# Create the PostgreSQL database
sudo -u postgres createdb finance_db
sudo -u postgres psql -c "CREATE USER finance WITH PASSWORD 'finance';"
sudo -u postgres psql -d finance_db -c "GRANT ALL ON SCHEMA public TO finance; ALTER DATABASE finance_db OWNER TO finance;"

# Apply the schema
npm run db:push
```

### Run

```bash
npm run dev
```

Open **http://localhost:3000**

---

## Usage

### 1. Create an account

Go to http://localhost:3000 and click **Inscription** (Sign up). Enter your name, email, and password.

### 2. Import your transactions

1. Log in to your online banking
2. Export your transactions as **CSV** or **Excel** (.xlsx)
3. In the dashboard, click **Importer CSV** in the navigation bar
4. Enter your bank name and account label
5. Select your file
6. Review the preview of detected transactions
7. Click **Importer**

> The system automatically detects the format (separator, date/label/amount columns, debit/credit). Duplicates are skipped if you re-import the same file.

### 3. Explore the dashboard

- **Pie chart**: spending breakdown by category
- **Bar chart**: monthly trend — spending vs income
- **Transaction list**: sorted by date, click a category to recategorize
- **Period filters**: this month / 3 months / 12 months

### Demo account (optional)

```bash
npm run db:seed
```

Creates a `demo@finance.local` / `demo123` account with 100 test transactions.

---

## Project Structure

```
app/
  page.tsx                  # Login / registration page
  layout.tsx                # Root layout (dark theme)
  dashboard/page.tsx        # Dashboard (Server Component)
  import/page.tsx           # CSV / Excel import
  link/page.tsx             # Plaid Link (sandbox)
  api/
    auth/[...nextauth]/     # NextAuth endpoints
    auth/register/          # User registration
    plaid/link-token/       # Plaid link token creation
    plaid/exchange/         # public_token -> access_token exchange
    plaid/sync/             # Transaction sync (cursor-based)
    plaid/webhook/          # Plaid webhook handler
    transactions/           # GET transactions + PATCH recategorization
    import/csv/             # CSV/Excel import endpoint
    demo/seed/              # Test data generation
components/
  dashboard-shell.tsx       # Dashboard layout + navbar
  spending-chart.tsx        # Recharts pie chart
  monthly-trend-chart.tsx   # Monthly trend bar chart
  transaction-list.tsx      # Transaction list + inline recategorization
  period-filter.tsx         # Period filter buttons
  empty-state.tsx           # Empty state + seed demo button
  providers.tsx             # NextAuth SessionProvider
lib/
  auth.ts                   # NextAuth config (credentials + bcrypt)
  db.ts                     # Prisma singleton
  plaid.ts                  # Plaid client singleton
  encrypt.ts                # AES-256-GCM encryption (access_token)
  categories.ts             # Category mapping + colors
  session.ts                # Server-side session helper
prisma/
  schema.prisma             # User, Session, Account, Transaction
  seed.ts                   # Demo data seed
middleware.ts               # Route protection (/dashboard, /link, /import)
```

---

## Commands

```bash
npm run dev          # Development server (port 3000)
npm run build        # Production build
npm run lint         # ESLint check
npm run typecheck    # TypeScript check
npm run db:push      # Apply Prisma schema to database
npm run db:studio    # Open Prisma Studio GUI
npm run db:seed      # Seed demo data
```

---

## Supported Categories

| Category | Detected keywords |
|---|---|
| Food & Drink | Carrefour, Monoprix, Uber Eats, McDonald's... |
| Transportation | RATP, SNCF, Uber, Total, BlaBlaCar... |
| Housing & Utilities | Rent, EDF, Free, Bouygues, Engie... |
| Entertainment | Netflix, Spotify, Steam, UGC, Canal+... |
| Shopping | Amazon, Zara, IKEA, Decathlon, Darty... |
| Health | Doctor, Pharmacy, Doctolib... |
| Travel | Airbnb, Booking, Air France... |
| Subscriptions | Memberships, subscriptions... |
| Income | Salary, Freelance, Reimbursements... |
| Government & Taxes | Tax office, DGFIP... |

Categorization is automatic via keyword matching. Every transaction can be manually recategorized.

---

## Security

- Passwords hashed with bcrypt (12 rounds)
- JWT sessions (no tokens stored in database)
- Plaid access tokens encrypted with AES-256-GCM
- Routes protected by NextAuth middleware
- Zod validation on all API endpoints
- Soft-delete on transactions (no permanent deletion)
