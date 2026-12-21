# Backend handoff

## Current persistence

`src/App.jsx` owns the workspace. Its `update` function merges changes, calls `saveWorkspace`, then updates the displayed state. `src/services/workspace.js` loads and saves the demo under `delta-v1` in localStorage. It reconstructs the journal before saving. `src/services/companyFiles.js` stores PDF attachments separately in the `pdf` object store of the `delta-company-files` IndexedDB database.

These operations run on one browser origin. There is no shared database, authenticated session, server API or background payment execution. The data in `src/demo/data.js` describes the existing record shapes. The sample permissions, ID generation, rates and balances are for demonstrations.

## Sign-in and validation

`src/features/Login.jsx` calls `signIn` in `src/services/auth.js`. Sign-in posts to `POST https://demo1.hateemtech.com/api/Login/SignIn` through the Axios client in `src/services/api.js`, then reads `GET https://demo1.hateemtech.com/api/Login/CurrentUser`. The session cookie is sent with `withCredentials`. Sign-out calls `POST /api/Login/SignOut`. If the API rejects the credentials, the local demo account still works for this browser workspace. Users, banks and registered forms then load from `UsersController`, `BankMaster` and `RegisterForm`. The Users table requests `GET UsersController/GetAll?pageNumber=&pageSize=` and passes those query values from the pager. Add user posts `UsersController/Create` with the AppUser body: identity, password, DateOnly dates, TimeOnly login hours, status and `appUserLine`. Edit user puts `UsersController/UpdateById/${id}` with the same fields. DateOnly and TimeOnly travel as ISO date and time strings. Password is included when the editor sets a new one. `GET UsersController/GetById/${id}` currently omits `appUserLine`, so the client keeps the roles already shown on the listing. The live UpdateById uniqueness check currently returns 409 `Username already exists.` when the username is unchanged. The demo still checks local roles, dates and login hours. A user can hold several roles. The client grants the union of their permissions, and the server must do the same.

### Roles, users and the form register

Rules live in `src/domain/access.js`. Each role belongs to one application (Workspace, Management or Administration) and has dated validity (From/Until). Its Forms rows grant rights per screen: View, Create, Edit, Print, Export, Post, Cancel and Approve. Its Reports rows list the reports its users see, with an optional display name. A row's status turns it off but keeps it. Only forms and reports in the Registered forms list, under the role's application, can be added. Users keep role assignments as rows with Active or Revoked status and assignment and revocation dates, so the history is preserved. Users can also have a Dashboard flag and optional login hours (Restrict login with start and end times). The demo checks these when the user signs in. The server must enforce role dates, revocations, registered forms and login hours on every request. `upgradeAccess` converts workspaces saved with the older per-module permission map. The form register (Administration) records each form or report with its prompt, form name, transaction type, form type, application, a Linked flag and status. The prompt is the label shown in the menu. Linked is stored but has no effect yet. Location and organisational unit (OU) access is planned for when Delta runs the app in more than one city or country. Roles would then also be scoped by location or OU. Neither is modelled yet.

### Expenses and loan receipts

Expenses and Loan receipts are separate Workspace screens, each with its own registered form and role rights. Their Amount is read-only and is always the sum of the account breakdown lines, so there is no separate expense or receipt account field. Older records that kept one account in `account` still post through it. Their drafts open with that account as the first line. Roles saved before the split gained Loan receipts with the same rights they had on Expenses.

### Lists of values

`src/domain/lists.js` and the Lists of values screen (Management) hold dropdown options as rows of list, code, description (value), order and status. Codes are unique within a list, use up to 10 letters, numbers, - or _, and are suggested from the description when left blank. Seeded countries use ISO codes and cities use airport-style codes. Account type, Bank type, Payment mode, Status (users, banks and the form register) and Country (company accounts) read from it through `lov()`. City is seeded but not used by a form yet. Their seeded values are marked `system`, because posting and display rules read them (for example, payment mode Credit debits the client, and bank type Bank is used for interbank transfers). Users can reorder them but cannot rename or switch them off. A switched-off value stays on existing records and remains selectable when such a record is edited. New lists can be created for future dropdowns. A list does nothing until a form reads it.

### Chart of accounts

`src/domain/chart.js` holds the five-level codes: 1 / 1-10 / 1-10-01 / 1-10-01-01 / 1-10-01-01-0001. Level 1 is fixed to Equity, Liabilities, Assets, Revenue and Expenses. Level 2 codes step by ten, levels 3 and 4 by one with two digits, and level 5 by one with four digits. Only active level 5 accounts take postings. Codes are generated and never edited. `upgradeChart` recodes workspaces saved with the older 1 / 11 / 111 format and rewrites the account references in postings, vouchers and opening balances. A backend should own code generation, so two users cannot be given the same code.

`src/components/validation.js` turns native constraints (`required`, `min`, `type="email"`) into inline messages and marks required labels with an asterisk. It only helps the person filling in the form. The server must repeat every check before it saves, posts or approves anything.

## Integration map

| Workflow | Start here | Data to preserve |
| --- | --- | --- |
| Company and beneficiary setup | `features/Companies.jsx`, `features/Beneficiary.jsx` | One profile with separate currency accounts, beneficiary ownership and optional PDF metadata |
| Bank and account setup | `features/Directory.jsx` | Account identity, currency, GL code, opening date, opening rate and balance |
| Dealer desk and vouchers | `features/ForexDesk.jsx`, `features/Trade.jsx`, `features/Reports.jsx` | Original units, dated rates, allocations, narration and accounting period |
| Transfers | `domain/transfer.js` | Single or split debit and credit lines, USD equivalence and bank expenses |
| TT payments | `features/Payments.jsx`, `domain/tt.js` | Sender snapshot, customer pricing, beneficiary snapshot, approval actors and funding costs |
| Reports | `domain/ledger.js`, `domain/ageing.js` | Journal references, original units, signed USD cents and dated movements |

Paths in the table are relative to `src/`.

## Posting contract

- Preserve the transaction currency and original units. Journal entries use signed integer hundredths for `units` and signed cents for `usd`. Debits are positive and credits negative. The journal rate is currency units per USD. A customer quote can have a different direction.
- Validate each posting stage independently in USD. Require a rate when no direct USD leg exists. Use the executable examples in `tests/unit/` for rounding, bank expenses and cross-currency reconciliation.
- For TTs, submission creates a pending instruction. First authorisation debits the client and creates clearing and fee entries. Second authorisation settles clearing and credits the selected USD bank. Use `customerCopy` in `src/domain/tt.js` for the customer-facing field list. Keep internal valuation, costs, funding bank and staff fields private.
- The current journal is derived from workspace records. When integrating a backend, assign stable IDs on the server, validate permissions and open periods there, and commit the approval, journal lines and audit record atomically. Deduplicate retries and reject stale approvals. Avoid accepting a client-supplied workspace snapshot as a posting request.
- Keep the UI update pending until the server acknowledges a write. Handle errors before displaying a success message or downloading a customer confirmation. Serve attachments with account-scoped access.

## External data

The only live bank directory integration is in `src/services/banks.js`. It looks up candidate BICs and does not verify account ownership. The bundled search data and license are in `public/bic/`. To rebuild from the documented SQLite release, run `python3 scripts/build-bic.py /path/to/swift-bic-codes.db` at the repository root. Keep credentials out of the browser bundle.


### Split transfer vouchers

Use `voucherLines(record)` to read both single-pair records (`debit`, `credit`) and split records (`debits[]`, `credits[]`). Each side must have at least one line. Recompute each line in USD cents using its own units-per-USD rate. Sum the rounded lines by side and require equal positive totals. The voucher amount is the debit total in USD. Validate all accounts and currencies, preserve each original line, and post the entire voucher atomically under one reference. Interbank transfers retain one receiving bank, one sending bank and optional charges.
