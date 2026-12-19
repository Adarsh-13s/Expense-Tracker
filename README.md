# SpendWise — Expense Tracker Dashboard

## Internship submission

- **Name:** Adarsh Sharma
- **Intern ID:** CIS931
- **Project:** Expense Tracker Dashboard
- **Domain:** Full-Stack Web Development
- 
## **Live Link**
https://expense-tracker-tizg.onrender.com

SpendWise is a responsive full-stack personal finance tracking application. It helps users record income and expenses, view cash-flow and spending charts, manage monthly budgets, and export their records. It includes user authentication, a SQLite database, and an optional isolated interactive demo.

## Quick start

**Requirements:** Node.js 22.13 or newer (Node 24 recommended), npm, an internet connection for installing the packages.

1. Extract the ZIP into a folder, for example `ExpenseTracker`.
2. Open that folder in VS Code. Make sure `package.json` and `package-lock.json` are visible in the folder.
3. Open the integrated terminal and run:

   ```powershell
   npm ci
   npm start
   ```

4. Open **http://localhost:4000** in a browser.

The prebuilt React website is included. SQLite creates the database automatically on first launch. No MySQL server or separate database installation is required.

### Explore the demo or create your account

- Click **Try interactive demo** to explore sample income, transactions, charts and budgets immediately. Each demo account is separate; demo data is deleted when you sign out or cleaned up after 24 hours when a new demo session is created.
- Click **Create an account** to start with a clean, persistent ledger. Each signed-in user can only access their own records.
- The app tracks manually entered amounts in Indian rupees (INR). It does not connect to bank accounts.

### Development mode

Use hot reload while editing source code:

```powershell
npm run dev
```

Open http://localhost:5173. Both the React/Vite server and Express API start together. Alternatively, open two terminals in the project root and run `npm run server` and `npm run client` separately.

After editing the frontend, create a new production build:

```powershell
npm run build
npm start
```

## Features

- Register, sign in, sign out and manage account-specific records.
- Add, edit and delete income or expense transactions with a date, description, amount and category.
- Dashboard with monthly net balance, total income, expenses and savings rate.
- Six-month cash flow comparison and spending breakdown by category.
- Month selection, all-month transaction view, search, type and category filters.
- Download filtered transaction records as a CSV file.
- Set, edit or remove monthly budgets and track spending against the limit.
- Interactive demo with six months of sample data.
- Responsive, mobile-friendly UI and documented REST API.
- Backend input validation, password hashing and JWT cookie authentication.

## Technology stack

| Layer | Technology |
|---|---|
| Frontend | React, Vite, React Router, Lucide icons, CSS charts |
| Backend | Node.js, Express |
| Database | SQLite via Node's built-in node:sqlite module |
| Auth | bcryptjs password hashes, JWT and HttpOnly SameSite cookies |
| Testing | Node.js test runner |

Amounts are stored as integer paise (1 rupee = 100 paise), avoiding decimal rounding during ordinary sums. Dashboard totals are calculated on the server and transaction queries are scoped to the authenticated user.

## Project structure

```text
ExpenseTracker/
├── backend/
│   ├── app.js           # API routes and validation
│   ├── auth.js          # Session and authentication
│   ├── categories.js    # Income and expense categories
│   ├── db.js            # SQLite schema
│   ├── demo.js          # Isolated demo data
│   └── server.js        # Server startup
├── frontend/
│   ├── src/
│   │   ├── main.jsx     # React screens and UI components
│   │   ├── api.js       # API client
│   │   └── styles.css   # Responsive styles
│   ├── dist/            # Prebuilt frontend included in ZIP
│   ├── index.html
│   └── vite.config.js
├── tests/
│   └── api.test.js
├── .env.example
├── .gitignore
├── package-lock.json
├── package.json
└── README.md
```

## Database

The local database is created in `data/expense-tracker.sqlite`. Three tables hold user accounts, transactions, and per-month budgets, with foreign keys linking records to their owners. A generated local JWT secret is stored in `data/.jwt-secret`. Do not commit the `data/` directory or real `.env` files to GitHub.

## REST API

Requests that change data require a JSON body, including DELETE and logout (send an empty object if there is no other payload). Financial endpoints require an authenticated session.

| Method | Path | Description |
|---|---|---|
| GET | /api/health | Health check |
| POST | /api/auth/register | Create account |
| POST | /api/auth/login | Sign in |
| POST | /api/auth/demo | Create isolated demo session |
| GET | /api/auth/me | Current account |
| POST | /api/auth/logout | Sign out |
| GET | /api/categories | Categories |
| GET | /api/dashboard?month=YYYY-MM | Monthly summary and charts |
| GET | /api/transactions?month=YYYY-MM | List records for month (or month=all) |
| POST | /api/transactions | Add transaction |
| PUT | /api/transactions/:id | Edit transaction |
| DELETE | /api/transactions/:id | Delete transaction |
| PUT | /api/budget/:month | Set/update budget |
| DELETE | /api/budget/:month | Remove budget |

A transaction payload contains `type` (income/expense), `description`, `category`, `amountPaise` (positive integer) and `date` (YYYY-MM-DD).

## Tests

```powershell
npm test
```

The API integration test uses an in-memory database and checks account registration/login, validation, transaction CRUD, totals, month filtering, budget CRUD, cross-account access denial, and isolated demo logout. It does not modify your own data.

## GitHub and live deployment

Open a new empty GitHub repository (for example, ExpenseTracker) and push the project from the folder containing package.json:

```powershell
git init
git add .
git status
git commit -m "Initial commit - Expense Tracker CIS931"
git branch -M main
git remote add origin https://github.com/YOUR_USERNAME/ExpenseTracker.git
git push -u origin main
```

Make sure Git does not stage node_modules, data, .env or other secrets. The dist directory is also ignored, so on a clean Git clone run npm run build before npm start.

### Deploy as a single web service on Render

The backend serves the built frontend, so both run on a single web service. Connect your GitHub repository and configure these commands:

- Build command: `npm ci --include=dev && npm run build`
- Start command: `npm start`
- Health check path: `/api/health`
- Root directory: leave empty if package.json is in the repository root.

Add these environment variables:
- NODE_VERSION=24.24.0 (or a supported Node 24 release)
- NODE_ENV=production
- HOST=0.0.0.0
- SECURE_COOKIES=true (HTTPS)
- TRUST_PROXY=true (only when the service is behind exactly one trusted reverse proxy)
- JWT_SECRET=A unique random secret of at least 32 characters (do not commit it).

Generate a secret with:

```powershell
node -e "console.log(require('crypto').randomBytes(48).toString('hex'))"
```

Local SQLite is suitable for development and demos. On free/ephemeral hosting, the database can disappear during redeploys or restarts. To preserve records, attach persistent storage and configure SQLITE_FILE to an absolute path on that storage. For an internship demo, the isolated demo session can always generate sample records again. Hosting was not tested as part of this ZIP.

## Important scope and limitations

This is an educational application for manual expense tracking. It provides no investment advice, bank integrations, email verification, password reset, or production-grade session revocation. Do not use it for sensitive financial records on public demo hosting. Before public production use, configure persistent encrypted storage, backups, HTTPS, appropriate rate limiting and session revocation.

## Troubleshooting

- If npm cannot find package.json, use cd or open the correct extracted folder.
- If port 4000 is occupied, stop the other app or set PORT=4001 in a local .env file, then open http://localhost:4001. Vite uses the same setting on restart.
- If you see a Node SQLite experimental warning on older Node versions, use Node 24.
- To reset your local data, stop the app and delete the data directory only if you are comfortable losing the database and accounts.
