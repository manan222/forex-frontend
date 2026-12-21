# Delta Forex frontend

React and Vite workspace for the dealer desk, client accounts, bank transfers, TT approvals and USD reporting. This is a browser demo with simulated posting and permissions. Use fictional data only.

## Start locally

Use Node.js 24 and npm. Run these commands from the repository root.

```sh
npm ci
npm run dev
```

The backend base URL is `VITE_API_BASE_URL` in `.env` (see `.env.example`). Axios calls `https://demo1.hateemtech.com/api/` for login, users, banks and registered forms. The Users list uses `UsersController/GetAll` with `pageNumber` and `pageSize` from the pager. Add user posts `UsersController/Create`. Edit user puts `UsersController/UpdateById/${id}`. Sign in with a server account, or use the demo test account `mustafa@example.org` (or username `mustafa`) with password `Delta@2026` when the API rejects the credentials. It holds the Workspace, Management and Administration Sysadmin roles, so it can add users, roles and accounts. This account exists only in the local demo data. To reuse records from an earlier session, use the same browser, hostname and port. For example, use `npm run dev -- --port 5174 --strictPort` for a workspace created at `http://localhost:5174`.

## Checks

| Command | What it runs |
| --- | --- |
| `npm test` | USD, ledger, transfers, TT and document tests |
| `npm run build` | Production build in `dist/` |
| `npm run test:browser` | Build and run desktop and phone flows on an isolated preview server |
| `npm run check` | Unit tests, build and browser checks |

Install Chromium once with `npx playwright install chromium` before browser checks. The live beneficiary test needs network access to bicswiftcode.com. The browser suites write temporary screenshots and exports to `/tmp` on macOS or Linux. Each suite uses an independent browser context.

## Find the code

| Location | Responsibility |
| --- | --- |
| `src/main.jsx`, `src/App.jsx` | React entry point, navigation, session and workspace changes |
| `src/features/` | Dashboard, trading, transfers, payments, companies, beneficiaries, administration and reports |
| `src/components/`, `src/style.css` | Shared form controls, dialogs and design system |
| `src/domain/` | Posting rules, USD conversions, journal, TT stages, ageing, role access (`access.js`) and chart codes (`chart.js`) |
| `src/services/` | Axios API client, browser storage, company attachments and bank directory lookup |
| `src/demo/` | Sample records, currency lists, permissions and legacy demo upgrades |
| `src/documents/` | Letterhead, customer PDFs and report exports |
| `tests/unit/`, `tests/browser/` | Accounting tests and end-to-end workflows |
| `public/`, `output/pdf/` | Brand assets, BIC snapshot and sample documents used by tests |

See [backend handoff](docs/backend-handoff.md) for integration points and [project instructions](AGENTS.md) for conventions. The shared branch is `develop`. Create a working branch from it and target it when opening pull requests.
