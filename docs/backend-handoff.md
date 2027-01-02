# Backend handoff

## Current persistence

`src/app/hooks/useWorkspace.js` owns the workspace. Pages reach it through `useApp()`. Its `update` function merges changes, calls `saveWorkspace`, then updates the displayed state. `src/services/workspace.js` loads and saves the demo under `delta-v1` in localStorage. It reconstructs the journal before saving. `src/services/companyFiles.js` stores PDF attachments separately in the `pdf` object store of the `delta-company-files` IndexedDB database.

A server session also reads and writes the Delta Forex API, and the workspace then keeps a copy of what was loaded. A demo session uses only this browser, with no shared database. Payments are never executed in the background. The data in `src/staticData/data.js` describes the existing record shapes. The sample permissions, ID generation, rates and balances are for demonstrations.

## Sign-in and session

`src/pages/login/Login.jsx` calls `signIn` in `src/services/auth.js`, which posts to `Login/SignIn`.

- **Token:** the returned token is kept in local storage under `delta-api-token`, with the signed-in profile beside it. Every later call sends `Authorization: Bearer`.
- **Roles:** the sign-in answer should list the user's roles with their functions and reports. For a role without functions, the client reads `GET Roles/GetById/${id}`, at sign-in and after a page refresh.
- **Reports in the sidebar:** Sign-in returns `reportsCount`. The sidebar shows Reports only when that count is above 0. Sign in again so a stored session picks up the count.
- **Expiry:** a 401 from any call except sign-in and sign-out, or a reply that says the token has expired, clears all local and session storage, shows a message and opens `/login`. This also removes records kept only in the browser. Signing out in one tab signs out the others.
- **Sign-out:** posts to `Login/SignOut` and clears the session, even when the server is down.
- **Demo account:** if sign-in is rejected (400 or 401) or the server cannot answer, the local demo account still works for this browser workspace. Remove it before production.
- **Errors:** `src/services/apiErrors.js` holds the messages for 401, 403, 404, 409, 413, 429, 5xx, CORS, timeouts, server down and no internet. When a request gets no answer, `src/services/connection.js` asks two public addresses (Google and Cloudflare) whether there is internet at all, so a lost connection is not reported as a server fault. `src/components/OfflineBar.jsx` then stays on screen and checks every 5 seconds until the connection is back. Meanwhile listings of server records are empty (`src/components/useListed.js`), and lists that could not be read load again afterwards. A Content-Security-Policy must allow them in `connect-src`.

### Page access

`src/routes/index.js` and `src/App.jsx` decide what an address shows:

| Case | Result |
| --- | --- |
| Signed out, any address | Login page |
| Signed in, address does not exist | Page not found, with a button back to the dashboard |
| Signed in, no active role grants View on the page | Access denied, and no list is requested for that page |
| Signed in, Reports, and sign-in `reportsCount` is above 0 | Reports opens. The page then lists `GenericList/GetUserReports` |
| After sign-in | The dashboard, or the first page the roles allow |

A user can hold several roles. The client grants the union of their rights, and the server must do the same. These checks only control the screen: the server must check the role on every request.

The web host must answer unknown addresses with `index.html`. Otherwise refreshing `/banks`, or opening a wrong address, shows the host's own 404 page.

## API client

The base URL is `VITE_API_BASE_URL` in `.env`, in development and in the build. It is fixed at build time, so rebuild after changing it.

| Location | Contents |
| --- | --- |
| `src/services/api.js` | Axios client, token, expiry handling and paging |
| `src/services/endpoints/` | The API calls, one file per module |
| `src/services/mappers/` | Translation between API records and screen records, one file per module. `map…` reads an answer, `…Payload` builds a request |
| `src/services/deltaApi.js`, `src/services/mappers.js` | Export everything in the two folders |
| `src/app/hooks/pageNeeds.js` | The lists each page loads when it opens |

- **Paging:** `GetAll` is read page by page with `pageNumber` and `pageSize` (10 rows, 100 for the chart of accounts) until `totalPages`. Tables then page, search and sort in the browser.
- **Forms:** what a form needs, such as details and dropdown lists, is read when it opens. A spinner shows in the dialog meanwhile. A read that fails, for example with a 403, shows its message and the form still opens (`src/app/hooks/optional.js`): a dropdown keeps its earlier values and a record shows its listed values. A role, user, company or calendar whose lines could not be read opens but cannot be saved, because saving would remove them. When the calendars cannot be read, closed periods are not checked in the browser, so the server must reject postings to them. Give a role that may open a form the read rights on every endpoint the form uses.
- **Create answers:** return the new id. When it is missing, the client reads the whole list again to find the record.
- **Dates:** date-only and time-only values travel as ISO strings.

## Endpoints by module

`Create` is a POST and `UpdateById/${id}` a PUT.

### Users (`UsersController`)

- The listing reads `GetAll`. Opening a user reads `GetById/${id}`, `Roles/GetAll` and `GenericList/GetByCode/Status`.
- `Create` and `UpdateById/${id}` send identity, dates, login hours, status and `appUserLine`, the assigned roles.
- `password` is `null` on an update when the user did not type a new one. Keep the old password then.

### Roles (`Roles`)

- The listing reads `GetAll` and shows `totalForms`, `totalReports` and `totalUsers` from that answer.
- Opening a role reads `GetById/${id}`, `RegisterForm/GetAll?formType=Form` for the forms and `RegisterForm/GetAll?formType=Report` for the Report dropdown, 100 rows per request. A role that is only viewed reads neither. Add and edit also read `GenericList/GetByCode/Application` when that list exists. The Application dropdown uses those names, else Workspace, Management and Administration. The dropdown offers all active reports, whatever their application, by `reportDisplayName`, else `displayName`, else `prompt`, else `name`. It saves the `id` of the row as `formId` and its `name` as `reportName`. The client also drops rows of another type. When a list fails, the rows read earlier are offered. `GetFunctions/${roleId}` and `GetReports/${roleId}` run only when `GetById` leaves out those lists.
- `Create` and `UpdateById/${id}` send nested `functions` and `reports`. A removed row is sent with `status: false`.
- After a save the client counts only active forms and reports until the list is loaded again. The server totals should count the same way.

### Registered forms (`RegisterForm`)

- The Forms tab reads `GetAll?formType=Form` and the Reports tab `GetAll?formType=Report`, 100 rows per request. Both are read when the page opens, with the lookups YesNo, Status and, when it exists, Application. The Application, Linked and Status filters use those lists. A new record gets its `formType` from the open tab. The Report dialog shows `prompt` as Display name and `rptLinkedFrm` as Linked to form, without `transType`. The Form dialog shows `transType`, without `rptLinkedFrm`. An edit sends back the hidden value unchanged. Opening a form reads YesNo, Status and, when they exist, Application and TransType; `GetById` is not used.
- Saving uses `Create` and `UpdateById/${id}`.

### Banks (`BankMaster`)

- The listing reads `GetAll` with `bankUse` set to `Bank` or `Branch`. A `Branch` is a bank whose `bankUse` is `Desk`; a `Bank` is every other use, so the two tabs together hold every bank. The server filters on that group and counts `totalRecords` within it, and the client applies the same split to rows it already holds. Opening a bank reads `GetById/${id}`, `GetGlAccount` and the lookups Currency, BankType, BankUser, YesNo and Status. Adding one reads the same lists.
- Saving uses `Create` and `UpdateById/${id}`.
- The bank code is read-only on screen. `BankMaster` has no field for it, so the client builds it from the id: bank 5 is `BNK-005`. If the server returns `bankCode`, that value is shown instead.
- GL code is a dropdown filled from `GetGlAccount`. The chosen account's id is saved as `accountId`.
- Settlement account is a Yes/No dropdown filled from the YesNo lookup. It is saved as the boolean `settlement`, which `GetAll` and `GetById` must return. `GenericList/GetSettlementBanks` should return the banks where it is true.
- **Wanted:** `openingDate` on `BankMaster`, stored and returned. The form asks for it but the API has no field, so in a server session a transaction may be dated before its bank opened. Once the server returns the date, the client checks it again.
- Operating unit is not on the form, and `operatingUnit` is not sent in `Create` or `UpdateById`.

### Companies and beneficiaries (`Companies`)

- The Companies listing reads `GetAll`, then `GetCurrencies/${companyId}` and `GetFiles/${companyId}` for each company. Returning those lists in `GetAll` would save two calls per company.
- Opening a company reads `GetById/${id}` and the lookups Account type, Country and Currency. The currency accounts offered on the form come from the Currency list.
- Saving uses `Create` or `UpdateById/${id}`, then `CreateCurrency/${companyId}` for each currency the server does not have yet. A currency that is already saved is fixed on screen and cannot be removed.
- Supporting files use `CreateFile/${companyId}` and `UpdateFileById/${id}`. Only the name and path are sent. The PDF itself stays in the browser.
- The Beneficiaries listing reads `GetAll`, then `GetBeneficiaries/${companyId}` for each company. Edit reads `GetBeneficiaryById/${id}`. Saving uses `CreateBeneficiary/${companyId}` and `UpdateBeneficiaryById/${id}`.

### Calendar (`Calendar`)

- The listing reads `GetAll`. Edit reads `GetById/${id}`, and `GetLines/${headerId}` when the answer has no lines.
- Opening Add reads `getCalendar`, which returns `fiscalYear`, `startDate`, `endDate` and `operatingUnit`. They are shown read-only and sent back in `Create` with the description the user types. The form then shows the code and periods from the answer.
- Saving an existing calendar uses `UpdateById/${id}`, and `UpdateLineById/${lineId}` for each period whose status changed.
- Opening a calendar also reads `GenericList/GetByCode/PeriodStatus` when that list exists. Each period status dropdown uses those names, else Not Opened, Open and Closed.

### Chart of accounts (`ChartOfAccounts`)

- The page reads `GetAll` and `GetByLevel/1`. Selecting an account reads `GetByLevel/${level}` with the parent segments.
- Edit reads `GetById/${id}`. Saving uses `Create` and `UpdateById/${id}`.

### Lists of values (`Lookup`)

- The page reads `GetAll`, then the values of the open list with `GetById/${id}`, which returns `{header, lines}`. Forms read only the lists they use, with `GenericList/GetByCode/${code}`.
- The client never creates lists on its own. An empty table shows an empty page.
- Forms ask `GenericList/GetByCode/${code}` directly, with the codes in `src/app/hooks/loaders.js`. Only when a code has no values do they read the list headers, to find a list that was renamed: Workspace forms from `GenericList/GetLookup` (`pageSize=25`), Management forms from `Lookup/GetAll`. If `GetByCode` still has no values, Management forms read the list with `Lookup/GetById/${id}`. The lists are `Currency`, `Country`, `CountryCurrency`, `Account Type`, `BankType`, `BankUser` (a bank's Use), `YesNo`, `FormType`, `Status`, `PaymentMode`, `Application`, `TransType` and `PeriodStatus`. Case, spaces and symbols do not matter when a dropdown looks for its list, and `Company type` also counts as `Account Type`. Application, TransType and PeriodStatus are optional: a missing list keeps the names the screens already store, and no message is shown.
- Dropdowns show the `lineCode`. Currency saves it. Country dropdowns show `codeDesc` and still save the `lineCode`. The others save the name the posting rules use (for example `Credit`, `Desk` or `Yes`), so `lineCode` or `codeDesc` must match that name. Application, Trans type and Period status save the description, or the code when that code is already the stored name.
- A currency `lineCode` must be a three-letter ISO code. On beneficiaries and TT payments the Country dropdown lists every active Country value by description. A country `lineCode` should be a two-letter ISO code; the name is used when the code is not. Currency dropdowns and currency filters list the Currency values in list order.
- `GenericList` may answer with `{header, lines}` or with the lines alone. A list that is not found either way, or has no lines, leaves the dropdown empty, and a message asks the user to add the values. Built-in choices are used in demo sessions only, and for Application, Trans type and Period status when those lists are absent.
- A new list asks for a name and **Used by**, the page it belongs to. That page name is sent in `application`, for example `Companies`. Lists made before this hold `Management`.
- Saving uses `Create` or `UpdateById/${id}`, `UpdateLineById/${lineId}` for a changed value and `DeleteLineById/${lineId}` for one that is switched off. On CountryCurrency the client allows the same `lineCode` or the same `codeDesc` on more than one line, for example USD with Pakistan and USD with Uganda, or Pakistan with USD and Pakistan with EUR. The server should store those lines the same way.

### Forex desk (`ForexDesk`)

- The listing reads `GetAll` with `status` set to `all`, `draft`, `posted` or `cancelled`, one per tab, and `all` everywhere else. It shows the type (Forex buy or Forex sell), document number, date, currency, `fAmount`, `exRate`, `sAmount`, accounts and status. The currency filter lists the Currency lookup. Add and edit open in a dialog, and edit reads `GetById/${id}`. A draft opens the form; a posted or cancelled ticket opens the details card.
- Saving uses `Create` and `UpdateById/${id}`, then reads `GetById/${id}` to show what the server stored, such as its `docNum`. The client sends `sDefExRate` as UGX per USD, `fDefExRate` as foreign units per USD, both 0 when not entered and always 0 on a USD ticket, the foreign currency account in `fBankID` and the shilling account in `sBankID`. The form fills Foreign account (`fBankID`) from `GenericList/GetForeignBanks` and Settlement account (`sBankID`) from `GenericList/GetSettlementBanks`. The foreign account sets `fCurrency`; `sCurrency` is UGX, so only settlement banks held in UGX are offered and the bank form refuses Settlement account Yes for any other currency. A ticket cannot be saved without a settlement account. The server writes the ledger entry when a ticket is posted, each line to the ledger account of its own bank. The app never sends `Journals/Create` for a ticket.
- There is no delete endpoint. Cancelling sends `UpdateById/${id}` with status `Cancelled` and `isPosted` false.
- `transType` is sent as `Buy` or `Sell`, the only values the API accepts.
- For a currency other than USD the form shows both USD rates, starting at 0. A draft can keep 0; posting needs both, because the ledger is in USD. `exRate`, `sDefExRate` and `fDefExRate` are entered on their own and sent as typed: none is worked out from the others, so `sDefExRate / fDefExRate` can differ from `exRate`. The form shows the USD value as `sAmount / sDefExRate`. The server must keep both sides of the ledger entry equal in USD.
- Only a ticket with status `Draft` can be edited. A posted or cancelled one opens read-only, and a posted one can be cancelled there. `Post` and `Posted` are read as the same status, in any case. The server should also refuse changes to a posted ticket.
- Cancelling a posted ticket does not change its server journal.

### TT payments (`TTPayments`)

- Payments and Approvals read `GetAll`, plus `GenericList/GetCompanies` so company names can be shown. The form takes its companies from there and its banks from `GenericList/GetBank`.
- Company · debit account shows `(CCY) Account name` and carries `accountId`, the `CompanyCurrencies.AccountId` of that company and currency, as its value. `GetCompanies` returns one row per company and currency with `companyId`, `accountId`, `accountName`, `currencyName` and `currencyId`. A row whose `accountId` is 0 is left out, since that currency has no ledger account to debit.
- **`companyId` on a TT payment is that `accountId`, not `Companies.CompanyId`.** The debit account names the client and the currency the payment is taken in at once, which `CompanyId` alone never did, so the currency the client pays in no longer has to be guessed or confirmed. `Create` and `UpdateById/${id}` answer 400 when `companyId` is not one of those accounts, and say so when the value is a company id instead. An operating unit whose companies have no currency accounts is left alone.
- A payment saved before this holds a plain company id. It is still read: a value matching no currency line is looked up as a company, the send currency is guessed from its accounts as before, and saving the record again replaces the value with the account. Companies are never read by id with an `accountId`, so `Companies/GetById/${id}` still receives a company id.
- **Wanted:** `companyId` in each `GetCompanies` row. TT payments and beneficiaries need it, and `currencyId` is not the same id. Until it is there, the listing reads `Companies/GetById/${id}` for each company its payments name and the browser does not know yet. **Required for new payments:** Workspace forms no longer read `Companies/GetAll`, so without `companyId` here a company the browser has not read before shows no beneficiaries and its payment cannot be saved.
- **Wanted:** `id`, `bankName`, `currency` and `accountId` in each row of `GetBank`, `GetForeignBanks` and `GetSettlementBanks`, and `bankUse` in `GetBank`. `GetForeignBanks` and `GetSettlementBanks` now return `bankUse`; the Forex desk checks it, so a bank whose use is not `Desk` is never offered as a foreign or settlement account even if an earlier list held it. `GetBank` returns only `accountId` and `bankName`, so its rows still carry no bank id or use. A TT payment never reads `BankMaster/GetAll`. Only at the second authorisation, where the funding bank is chosen, it reads `BankMaster/GetById/${id}` for each bank whose `currency`, `accountId`, `bankUse` or `bankType` is left out. A bank without an `id` cannot be offered there.
- Opening a payment reads `GetById/${id}`.
- `transNum` is the payment's number and belongs to the server: `Create` generates `DF-TT-000000001` and neither `Create` nor `UpdateById/${id}` takes one from the request. The client sends back the `transNum` it read and never makes one. `docNum` is gone from `TTPayments`; a payment is identified by `transNum` alone. The Payments and Approvals listings both show it as **Transaction #** and the form titles itself `TT payment · DF-TT-000000001`.
- Remitter is `fundingBank`. The remitter shown as the sender on the TT is the same account that funds the payment, so it is chosen once at entry and saved as `TTPayments.FundingBank`. The dropdown shows `bankName` and carries `accountId`, the bank's GL account, so `fundingBank` holds that `accountId`, the same value `GetBank` uses for a bank. The second authorisation shows the account read-only and no longer picks a bank; it still enters the bank rate and bank charges. The TT itself prints the `accountTitle` as Sender, not the bank name.
- `GenericList/GetRemitterBanks` fills that dropdown: active `BankUse = TT` accounts of the operating unit held in `AppSetting.BaseCurrency` that have a GL account, each with `id`, `bankName`, `accountTitle`, `currency`, `bankUse`, `bankType` and `accountId`, ordered by `bankName`. `GetBank` cannot fill it, because it returns neither the currency, the use nor the account title. A TT page reads both lists. An account with `accountId` 0 is left out, since the payment would have no value to save.
- `TTPayments/Create` and `UpdateById/${id}` answer 400 when `fundingBank` is not the `accountId` of one of those accounts. An operating unit with no such account is left alone, since nothing could be chosen; the entry form is what asks for one to be added.
- **Wanted:** fields on `TTPayments` for the currency the client pays in, the internal valuation (UGX or other units per USD), and the first authoriser with date. The API stores none of them. Until it does:
  - This browser keeps them for the payments it saved. On another computer the client's currency, valuation and first authorisation date are read back from the payment's journal.
  - Before the first authorisation there is no journal, so the authoriser is asked for the currency the client pays in. Printing is off until it is known.
  - An approved payment without a valuation is left out of the USD reports, which name it.
- Save draft, submit, authorise and cancel all use `Create` or `UpdateById/${id}` with the new `status`.
- Receiving currency follows Receiving country through the `CountryCurrency` list, read with `GenericList/GetByCode/CountryCurrency`. A line names the currency in `lineCode` and the country in `codeDesc`, so `PKR`/`PK` and `USD`/`PK` offer Pakistan exactly PKR and USD, in list order. The country is matched against the `lineCode` and the `codeDesc` of its Country line as well, so either spelling works and a Country list with its own codes, such as `BNG` for Bangladesh, still matches a `CountryCurrency` line that uses `BD`. Once the list has lines it decides the dropdown on its own: a mapped country offers those currencies only, and a country it does not map offers nothing, so the payment cannot be entered. The screen says so and names the list. Only the currency already on a saved payment stays selectable beyond the mapping, so the record can still be edited. The country must also exist in the Country list, or the dropdown never offers it and its mapping is unreachable.
- Account currency on the beneficiary form follows the country of the chosen bank by the same rule. The Beneficiaries page reads `GenericList/GetByCode/CountryCurrency` when it opens. A server session never offers the whole Currency list here: if the mapping is empty or cannot be read, the field has no choices and the screen says why.
- A `CountryCurrency` list with no lines at all cannot decide anything, so on TT entry the Currency list stands in. Without this a server that has not filled the list in yet could take no TT payment at all. Demo sessions have no such list either.
- `TTPayments/Create` and `UpdateById/${id}` check `receivingCurrency` the same way and answer 400 when the country maps nothing, or maps other currencies. The check reads the lines the way `GetByCode` returns them, so the dropdown and the posting check always agree.

### Journals (`Journals`)

- Reports read `GetAll` and leave out entries with status `Draft` or `Cancelled`. `GetById/${id}` returns one journal with its lines.
- The Reports page reads the reports of the signed-in user from `GenericList/GetUserReports` and shows only that list. They are listed in a table grouped by `application` and named by `reportDisplayName`, else `displayName`, else `reportName`. A row without `application` is listed under Other. View opens `/reports/view?reportName=` with the `reportName` of the row in a new tab. A report the app does not have, or that is not in the list of the user, shows a message there. Companies, banks and the chart on Reports come from `GenericList/GetCompanies`, `GetBank` and `GetChartOfAccounts`, each read once. The ledger also reads `GlOpenBalance/GetAll`, `TTPayments/GetAll` and `ForexDesk/GetAll`. `Journals/GetAll` is read only by the Journal report and New voucher. `GenericList/GetCalendar` and `GetByCode/Currency` are read only when New voucher opens.
- Expenses and Loan receipts are journals. Their pages read `GetAll` with `transType` `Expenses` or `Receipts`. The All tab reads `posted`, `draft` and `cancelled`, because `status=all` can return posted journals only. A status tab reads that one status. The client also drops rows of another type. The listing shows the API status, including Draft.
- They are saved with `Create` or `UpdateById/${id}`, the same `transType` and status `Draft`, `Posted` or `Cancelled`. A draft must not count in the ledger, and the server must reverse a posted one that is cancelled. On an update the existing lines go first, through `UpdateLineById/${lineId}`, then `UpdateById/${id}` with the status and all lines; a new line has `lineId` 0. A record with an account that has no id is not sent. There is no endpoint to delete a line, so a line removed from a draft is sent with zero debit and credit.
- The listing shows `transNum` as Doc. # and the record amount. `GetAll` is mapped for `transNum`, `amount`, `currency` and `status`, and for `lines` when the answer includes them. A row that still has no amount, document number or status is read with `GetById/${id}`.
- Document No. is hidden on a new expense or loan receipt. The server assigns `transNum` on `Create`. The edit form shows that number read-only.
- The expense and loan receipt dialog heading is the type only, on add, edit and view.
- Opening one reads `GetById/${id}`, and `GetLines/${headerId}` when that has no lines. For an expense the credit line is the bank and the debit lines are the accounts; for a loan receipt it is the other way round. Drafts open the edit form. Posted and cancelled records open the details card.
- The expense and loan receipt form, including a new record, fills Bank from `GenericList/GetBank` and Currency from `GenericList/GetByCode/Currency`. A GetBank row that has only an id, or no name or currency, is completed with `GenericList/GetBankMasterById?bankId=`. Choosing a bank sets the currency of that bank.
- Posting a voucher or a TT payment uses `Create` or `UpdateById/${id}`, and `UpdateLineById/${lineId}` for lines that already exist. A double-entry transfer uses the same pattern on `Transfers`.
- TT payment lines for the client, TT clearing, fee income and exchange loss are sent with `accountId` 0, because no account in the chart is mapped to them. The mapping has to be agreed.
- Cancelling a posted Forex desk ticket updates the ticket only. The server must reverse its journal.
- For TT payments, the transaction and its journal are separate calls. If the journal call fails, the transaction stays saved and the user sees a warning.
- Posting a journal voucher, bank transfer or inter-branch transfer calls only `Transfers/Create` or `Transfers/UpdateById/${id}` with `transType` `JV`, `BT` or `BR`. The server writes its journal entry and numbers the transfer `DF-JV-`, `DF-BT-` or `DF-BR-` from that type. The listing filters on the same type with `Transfers/GetAll?transType=`.

### Transactions (`Transactions`)

- The Transactions page reads `Transactions/GetAll` once, with `status` `all`, `draft`, `posted` or `cancelled`. Its tabs are All, Posted, Draft and Cancelled. TT payments that are Pending, Funding or Approved show under All. It no longer reads `ForexDesk`, `TTPayments` and `Transfers` `GetAll`. The Dashboard still does, because its volume chart needs the rates of each record.
- The list is read again after a transaction is saved on this page.
- Opening a row reads the whole record from its own module: `ForexDesk`, `TTPayments`, `Transfers` or `Journals` `GetById/${id}`. If that record has another document number than the row, it is not opened.
- **To confirm:** Swagger does not describe the answer. Each row needs the id of the record in its own module, `transNum` (or `docNum`), `transType`, `transDate`, `currency`, `amount` and `status`. The module id is read from `transId`, `transactionId`, `sourceId`, `refId`, `referenceId`, `recordId` or `headerId`, else from `id`. The type comes from the letters of the number (`DF-FD-`, `DF-TT-`, `DF-JV-`, `DF-BT-`, `DF-BR-`, `DF-EX-`, `DF-LR-`), else from `transType`. A forex row needs `Buy` or `Sell` in its type. A row of another type is listed under the `transType` the server sends, for viewing only, because the app has no module to read it from.

### Opening balances (`GlOpenBalance`)

- Bank reads `GetAll?glType=Bank`, Companies `GetAll?glType=Company` and Others `GetAll?glType=Others`, 25 rows per request until the last page. The Companies page and Reports read the same lists for their balances. When one list fails, the others still show.
- Edit reads `GetById/${id}`. Values missing there are kept from the listing.
- The form's bank dropdown reads `GenericList/GetBank` and its company dropdown `GenericList/GetCompanies`. `GetCompanies` returns `currencyId`, `accountName` and `currencyName`; each row is one option, shown as `accountName - currencyName`, and choosing it sets the currency. When `GetBank` has no rows, the chart of accounts is offered instead. Choosing a bank fills the currency from `currency` in its `GetBank` row, else from a bank already read, else from `GenericList/GetBankMasterById?bankId=`, else from `BankMaster/GetById/${id}`. The currency field is read-only. When none of those has the currency the balance cannot be saved. A `GetBank` row needs an `accountId`: without one the bank is shown but its balance cannot be saved.
- Bank names in the table come from `ChartOfAccounts/GetAll`, matched by `accountId`. Company names come from `companyName` in the answer, else from `GetCompanies`, matching `customerId` to `currencyId`.
- Saving uses `Create` and `UpdateById/${id}`, then reads the lists again. A new record sends `lineType` `Bank`, `Company` or `Others`, today as `glDate` and no `periodName`. An edited one keeps what it had. `exchangeRate` is units per USD.
- The Account dropdown of the Others tab reads the first 25 rows of `GenericList/GetOtherAccounts`, and again with `search` as the user types. Each row needs `accountId`, `accountCode` and `accountDesc`. The currency is the workspace base currency, read-only, and `customerId` is 0.
- For a company, `customerId` is the `currencyId` of the chosen row, the only id `GetCompanies` returns. `accountId` is sent as 0 unless that row holds one.
- Before a company balance is saved for a new company or currency, the client reads `Companies/GetById/${id}` and refuses a second one for the same pair.

### Change password and transactions

Change password (profile dialog) sends `POST GenericList/ChangePassword` with `userId`, `currentPassword`, `newPassword`, `confirmPassword` and `operatingUnit` `DF`. The server must check the current password and take the user from the token, not trust `userId`. A wrong current password should answer 400 with a `message`. A 401 with a body is also read as a wrong password, and the user stays signed in; a 401 without a body means the session expired. A 200 with `success: false` counts as a failure. The client asks for at least 8 characters.

Journal vouchers, bank transfers and inter-branch transfers are read and saved through `Transfers`. A server session lists them with `GetAll` and `transferType` `JV`, `BT` or `BR`. The All tab makes one call with `status=all`, which must return posted, draft and cancelled transfers, each with its `status`. After a transfer is created, edited or cancelled, `GetAll` is read again with the status of the open tab and its `transferType`. Narration is required. Edit and View read `GetById/${id}` and `GetLines/${headerId}` when that has no lines, then the form shows those lines. Create uses `Create`. An edit updates existing lines with `UpdateLineById/${lineId}`, then `UpdateById/${id}`. A line removed from a draft is sent with zero debit and credit, because there is no delete-line route. There is no Delete route: cancelling sets `status` to `Cancelled` through `UpdateById/${id}`. Posted transfers write their journal on the server. The add and edit transfer form reads debit and credit accounts from `Transfers/GetTransGlCodes`, and again with `search` as the user types. A company or bank row keeps the currency of that account, read-only. An income or other ledger account starts in the workspace base currency, and the user can choose any currency on the Currency list of values. Each line shows USD amount as an editable field: amount and units per USD fill the USD amount, and amount and USD amount fill units per USD. Changing the rate or the USD amount never changes an amount that is there; an empty amount is filled from the other two. Transfer amounts have 3 decimals and are sent that way in `debit` and `credit`; ledger lines in the browser stay in cents. The heading shows Transaction # and the base currency.

Opening, adding or editing any transaction reads the banks from `GenericList/GetBank`, the calendars from `GenericList/GetCalendar` with the periods of each from `GenericList/GetCalendar/${headerId}`, and the accounts from `GenericList/GetChartOfAccounts`. A transfer reads its debit and credit accounts from `Transfers/GetTransGlCodes` instead. Expenses and loan receipts read their accounts from `GenericList/GetExpenseReceiptAccounts` instead, and offer every active one it returns. Their Bank and Currency dropdowns read `GenericList/GetBank` and `GenericList/GetByCode/Currency`. A bank row without a name or currency is completed with `GenericList/GetBankMasterById?bankId=`. A new record reads the first 25; typing in the Account field reads it again with `search`, matched to `accountCode` or `accountDesc`. Opening a saved record reads all pages, to name its lines. Beneficiaries come from `GenericList/GetBeneficiaries/${companyId}`. The Calendar, Chart of accounts and Beneficiaries pages keep their own endpoints. Reports reads the same generic lists as the transaction forms. Desk tickets do not read the chart, and on the Forex desk page the banks are already there. The Forex desk listing itself reads only `ForexDesk/GetAll` and the generic lists `GetForeignBanks`, `GetSettlementBanks` and `GetBank`, for the account names. It never reads `BankMaster/GetAll`. `BankMaster/GetById/${id}` runs only for a bank whose currency the lists leave out, and before posting for one whose `accountId` they leave out. Expenses, loan receipts and transfers read it for a bank whose `currency`, `accountId`, `bankUse` or `bankType` `GetBank` leaves out. A bank that still has a name stays in the dropdown even when those details cannot be read. Only the Banks page reads `BankMaster/GetAll`. The TT payments and Approvals listings read `TTPayments/GetAll` and the companies. TT payments and transfers also read the companies, and TT payments the lookups Country and CountryCurrency. Invoice reference is required. Payment mode stays hidden and is saved as Cash. Send currency lists the Currency lookup in list order. Receiving currency lists CountryCurrency for the chosen country, else the Currency lookup. All of them read the Currency lookup. On the Forex desk ticket the foreign account still sets the currency; the listing currency filter uses the Currency lookup.

## Exchange rates

Reference rates come from [Frankfurter](https://frankfurter.dev), a public service that needs no key. `src/services/exchangeRates.js` calls `https://api.frankfurter.dev/v2/` directly from the browser, without the sign-in token, and sends only currency codes and dates. Answers are reused for 30 minutes.

- The Dashboard shows `rates?base=USD`, as units per USD.
- TT entry shows `rate/{send}/{receive}` for the transaction date beside the exchange rate. It is entered only when the user chooses Use this rate, and stays editable.
- They are published reference rates, not live quotes, and the service has no uptime guarantee. If it fails, rates are still entered by hand. The server receives only the rate on the payment, not where it came from.

## To confirm with the backend

1. The meaning of `sDefExRate`, `fDefExRate`, `sBankID` and `fBankID` on `ForexDesk`, as described above.
2. That nothing else relies on `application` in `Lookup`, which now holds the Used by page.
3. Whether `totalForms` and `totalReports` count switched-off rows.
4. Whether `BankMaster` will return its own `bankCode`.
5. A ticket reference on the journal, so the entry of a cancelled ticket can be found and reversed.
6. Whether `UsersController/GetById` returns `appUserLine`. In earlier checks it was missing, so assigned roles could not be read back.
7. Whether `UsersController/UpdateById` accepts an unchanged username. In earlier checks it returned 409 `Username already exists.`
8. An `Access-Control-Max-Age` header. Without it the browser repeats its `OPTIONS` check before calls when the app and API are on different addresses.
9. The field names `BankMaster/GetGlAccount` returns. Swagger does not list them. The client expects `accountId`, `accountCode` and `accountDesc`, as in the chart of accounts, and also accepts a few similar names.
10. A units-per-USD rate and date for each opening balance on `BankMaster` and on company currencies. The API returns balances without a rate, and `BankMasterV` has no field to save an opening balance, date or rate. Without a rate the balance shows in its own currency but is left out of the USD reports, which name the accounts concerned.
11. On `GlOpenBalance`: that `lineType` takes the same values as `glType` (`Bank`, `Company` and `Others`), the field names `GetAll`, `GetById`, `GetBank` and `GetCompanies` return, which `glDate` and `periodName` a new record should have, that `customerId` holds the `currencyId` of `GetCompanies`, and which `accountId` a company balance needs. Swagger does not describe them.

12. Document numbers. The browser gives the next `DF-` number, so two users working at once can produce the same one. The server should assign it on `Create`.
13. The field names of these lists, which Swagger does not describe. `GetChartOfAccounts` and `GetExpenseReceiptAccounts` need `accountId`, `accountCode`, `accountDesc` and `status`. `GetCalendar` needs `calendarId`, `fiscalYear` and `isClosed`, and its lines `periodName` and `status`: without ids closed periods cannot be checked. `GetBeneficiaries` needs `beneficiaryId`, `beneficiaryName`, `beneficiaryCurrency`, `beneficiaryCountry`, `countryCode`, `city`, `bankName`, `swiftCode`, `branch`, `bankAddress`, `accountNumber` and `iban`, as a TT payment filters by country and currency and prints the rest.

## Local rules

### Roles, users and the form register

Rules live in `src/commonFunctions/access.js`. Each role belongs to one application (Workspace, Management or Administration) and has dated validity (From/Until). Its Forms rows grant rights per screen: View, Create, Edit, Print (which also allows CSV exports), Post, Cancel and Approve. Its Reports rows list the reports its users see, with an optional display name. A row's status turns it off but keeps it. Only forms and reports in the Registered forms list, under the role's application, can be added. Users keep role assignments as rows with Active or Revoked status and assignment and revocation dates, so the history is preserved. Users can also have a Dashboard flag and optional login hours (Restrict login with start and end times). The demo checks these when the user signs in. The server must enforce role dates, revocations, registered forms and login hours on every request. `upgradeAccess` converts workspaces saved with the older per-module permission map. The form register (Administration) records each form or report with its prompt, form name, transaction type, form type, application, a Linked flag and status. The prompt is the label shown in the menu. Linked is stored but has no effect yet. Location and organisational unit (OU) access is planned for when Delta runs the app in more than one city or country. Roles would then also be scoped by location or OU. Neither is modelled yet.

### Expenses and loan receipts

Expenses and Loan receipts are separate Workspace screens, each with its own registered form and role rights. Their Amount is read-only and is always the sum of the account breakdown lines, so there is no separate expense or receipt account field. A new expense or loan receipt selects the bank whose currency is the base currency stored in this browser. Document No. is hidden when adding a record and shown read-only when editing one. Older records that kept one account in `account` still post through it. Their drafts open with that account as the first line. Roles saved before the split gained Loan receipts with the same rights they had on Expenses.

### Lists of values

`src/commonFunctions/lists.js` and the Lists of values screen (Management) hold dropdown options as rows of list, code, description (value), order and status. Codes are unique within a list, except CountryCurrency, where a code or a description can repeat so one country can hold several currencies and one currency can belong to several countries. Descriptions can repeat on every list. Codes use up to 10 letters, numbers, - or _, and are suggested from the description when left blank. Seeded countries use ISO codes and cities use airport-style codes. Account type, Bank type, Payment mode, Status (users, banks and the form register), Yes no, Country and Currency read from it through `lov()` or `currencyCodes()`. Application, Trans type and Period status use the list when it has values. On an API session they come from Lookup, and nothing is seeded there. In the demo, City and Gender are seeded but not used by a form yet. Their seeded values are marked `system`, because posting and display rules read them (for example, payment mode Credit debits the client, and bank type Bank is used for interbank transfers). Users can reorder them but cannot rename or switch them off. A switched-off value stays on existing records and remains selectable when such a record is edited. New lists can be created for future dropdowns, with the page they are used by. That page is only a label: a list does nothing until a form reads it. In a demo session it is kept in `listUses` in the workspace.

### Chart of accounts codes

`src/commonFunctions/chart.js` holds the five-level codes: 1 / 1-10 / 1-10-01 / 1-10-01-01 / 1-10-01-01-0001. Level 1 is fixed to Equity, Liabilities, Assets, Revenue and Expenses. Level 2 codes step by ten, levels 3 and 4 by one with two digits, and level 5 by one with four digits. Only active level 5 accounts take postings. Codes are generated and never edited. `upgradeChart` recodes workspaces saved with the older 1 / 11 / 111 format and rewrites the account references in postings, vouchers and opening balances. On an API session the chart listing comes from ChartOfAccounts, and Create sends the next local segments for the server to store.

### Form validation

`src/components/validation.js` turns native constraints (`required`, `min`, `type="email"`) into inline messages and marks required labels with an asterisk. It only helps the person filling in the form. The server must repeat every check before it saves, posts or approves anything.

## Integration map

| Workflow | Start here | Data to preserve |
| --- | --- | --- |
| Company and beneficiary setup | `pages/companies/`, `pages/beneficiaries/` | One profile with separate currency accounts, beneficiary ownership and optional PDF metadata |
| Bank and account setup | `pages/banks/`, `pages/opening-balances/` | Account identity, currency, GL code, opening date, opening rate and balance |
| Accounting calendar | `pages/calendar/` | Fiscal year header, period status and posting period map |
| Dealer desk and vouchers | `pages/forex-desk/`, `pages/transactions/`, `pages/reports/voucher.js` | Original units, dated rates, allocations, narration and accounting period |
| Transfers | `pages/transfers/`, `commonFunctions/transfer.js` | Single or split debit and credit lines, USD equivalence and bank expenses |
| TT payments | `pages/payments/`, `commonFunctions/tt.js` | Sender snapshot, customer pricing, beneficiary snapshot, approval actors and funding costs |
| Reports | `commonFunctions/ledger.js`, `commonFunctions/ageing.js` | Journal references, original units, signed USD cents and dated movements |

Paths in the table are relative to `src/`.

## Posting contract

- Preserve the transaction currency and original units. Journal entries use signed integer hundredths for `units` and signed cents for `usd`. Debits are positive and credits negative. The journal rate is currency units per USD. A customer quote can have a different direction.
- Validate each posting stage independently in USD. Require a rate when no direct USD leg exists.
- For TTs, submission creates a pending instruction. First authorisation debits the client and creates clearing and fee entries. Second authorisation settles clearing and credits the selected USD bank. Use `customerCopy` in `src/commonFunctions/tt.js` for the customer-facing field list. Keep internal valuation, costs, funding bank and staff fields private.
- The current journal is derived from workspace records. When integrating a backend, assign stable IDs on the server, validate permissions and open periods there, and commit the approval, journal lines and audit record atomically. Deduplicate retries and reject stale approvals. Avoid accepting a client-supplied workspace snapshot as a posting request.
- Keep the UI update pending until the server acknowledges a write. Handle errors before displaying a success message or downloading a customer confirmation. Serve attachments with account-scoped access.

## External data

The only live bank directory integration is in `src/services/banks.js`. It looks up candidate BICs and does not verify account ownership. The bundled search data and license are in `public/bic/`. Keep credentials out of the browser bundle.


### Split transfer vouchers

Use `voucherLines(record)` to read both single-pair records (`debit`, `credit`) and split records (`debits[]`, `credits[]`). Each side must have at least one line. Recompute each line in USD cents using its own units-per-USD rate. Sum the rounded lines by side and require equal positive totals. The voucher amount is the debit total in USD. Validate all accounts and currencies, preserve each original line, and post the entire voucher atomically under one reference. Interbank transfers retain one receiving bank, one sending bank and optional charges.
