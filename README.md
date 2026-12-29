# Delta Forex frontend

React and Vite workspace for the dealer desk, client accounts, bank transfers, TT approvals and USD reporting. This is a browser demo with simulated posting and permissions. Use fictional data only.

## Start locally

Use Node.js 24 and npm. Run these commands from the repository root.

```sh
npm ci
npm run dev
```

The backend base URL is `VITE_API_BASE_URL` in `.env` (see `.env.example`). Restart the dev server after changing it. Axios calls `https://api.deltafxbureau.com/api/` for login, users, banks and registered forms. Every table pages on the client with the shared pager. The default page size is 10. Users, roles, registered forms and TT payments load from `GetAll` and then slice locally. Add user posts `UsersController/Create`. Edit user puts `UsersController/UpdateById/${id}`. Registered forms use `RegisterForm/GetById/${id}`, `RegisterForm/Create` and `RegisterForm/UpdateById/${id}`. Roles use `Roles/GetAll`, `Roles/GetById/${id}`, `Roles/Create` and `Roles/UpdateById/${id}`. TT payments use `TTPayments/GetById/${id}`, `TTPayments/Create` and `TTPayments/UpdateById/${id}`. Banks use `BankMaster/GetAll`, `BankMaster/GetById/${id}`, `BankMaster/Create` and `BankMaster/UpdateById/${id}`. Forex desk tickets use `ForexDesk/GetAll`, `ForexDesk/GetById/${id}`, `ForexDesk/Create` and `ForexDesk/UpdateById/${id}`. Journals use `Journals/GetAll`, `Journals/GetById/${id}`, `Journals/Create`, `Journals/UpdateById/${id}` and `Journals/UpdateLineById/${lineId}`. Transfers use `Transfers/GetAll`, `Transfers/Create`, `Transfers/UpdateById/${id}` and `Transfers/UpdateLineById/${lineId}`. Edit and View then read `Transfers/GetById/${id}` and `Transfers/GetLines/${headerId}`. Lookups use `Lookup/GetAll`, `Lookup/GetById/${id}`, `GenericList/GetByCode/${code}`, `Lookup/Create`, `Lookup/UpdateById/${id}` and `Lookup/UpdateLineById/${lineId}`. Companies use `Companies/GetAll`, `Companies/GetById/${id}`, `Companies/Create` and `Companies/UpdateById/${id}`, then the currency, file and beneficiary routes under the same controller. The Beneficiaries listing reads `Companies/GetAll` and `Companies/GetBeneficiaries/${companyId}`. `Companies/GetBeneficiaryById/${id}` runs only when Edit is clicked. Calendars use `Calendar/GetAll`, `Calendar/GetById/${id}`, `Calendar/GetLines/${headerId}`, `Calendar/Create`, `Calendar/UpdateById/${id}` and `Calendar/UpdateLineById/${lineId}`. Chart of accounts uses `ChartOfAccounts/GetAll`, `ChartOfAccounts/GetByLevel/${level}`, `ChartOfAccounts/GetById/${id}`, `ChartOfAccounts/Create` and `ChartOfAccounts/UpdateById/${id}`. Sign in with a server account. The login token is stored in local storage and sent on later API calls. An expired token returns the app to the login page. Or use the demo test account `mustafa@example.org` (or username `mustafa`) with password `Delta@2026` when the API rejects the credentials. It holds the Workspace, Management and Administration Sysadmin roles, so it can add users, roles and accounts. This account exists only in the local demo data. To reuse records from an earlier session, use the same browser, hostname and port. For example, use `npm run dev -- --port 5174 --strictPort` for a workspace created at `http://localhost:5174`.

## Checks

| Command | What it runs |
| --- | --- |
| `npm run build` | Production build in `dist/` |

## Find the code

| Location | Responsibility |
| --- | --- |
| `src/main.jsx`, `src/App.jsx` | React entry point and application shell |
| `src/app/` | Shared state (`AppContext.js`), session, routing, data loading and transaction hooks and shell dialogs |
| `src/layout/sidebar/`, `src/layout/header/` | Navigation sidebar and the bar above every page |
| `src/routes/` | `authRoutes.js` lists the signed-out pages, `dashboardRoutes.js` the signed-in pages with path, icon and container, and `index.js` finds the route of an address |
| `src/pages/<page>/` | One folder per page. `<Page>Container.jsx` loads and saves data, `components/` holds its small components, and plain `.js` files hold its rules. Containers open and save records with `useRecordForm` |
| `src/components/`, `src/style.css` | Shared form controls, dialogs and design system. Forms use `fieldsOf` for their controls and `useAttempt` for saving |
| `src/commonFunctions/` | Posting rules, USD conversions, journal, TT stages, ageing, role access (`access.js`) and chart codes (`chart.js`) |
| `src/services/` | `api.js` is the Axios client. `endpoints/` holds the API calls and `mappers/` the translation of API records, one file per module; `deltaApi.js` and `mappers.js` export them all. Also browser storage, company attachments and bank directory lookup |
| `src/staticData/` | Sample records, currency lists, permissions and legacy demo upgrades |
| `src/documents/` | Letterhead, customer PDFs and report exports |
| `public/` | Brand assets and BIC snapshot |

See [backend handoff](docs/backend-handoff.md) for integration points and [project instructions](AGENTS.md) for conventions. The shared branch is `develop`. Create a working branch from it and target it when opening pull requests.
