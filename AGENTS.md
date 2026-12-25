# Delta Forex frontend

These instructions apply to every screen, dialog, state and future feature in this repository.

- Maintain one light Delta Forex design system. Ramp is the visual foundation. Use Linear for information density, navigation and table interaction, and Wise for currency conversion clarity. Never switch brands, fonts or palettes by module.
- Use the shared styles in style.css, Inter variable, Lucide line icons, white surfaces, warm black text, faint neutral borders and generous space between sections. Reserve Ramp Solar (#E4F222) with dark text for primary actions and selected emphasis. Define new tokens centrally. No copied third-party branding.
- Give each page a folder in src/pages with a container (state, loading, saving) and small components that receive plain props. Keep rules in plain .js files beside them. Add the container as one line in src/routes/dashboardRoutes.js (signed in) or src/routes/authRoutes.js (signed out). Comment only complex logic and references.
- Give every icon-only button an aria-label: TooltipHost shows it as the tooltip. Use data-tooltip for any other hint, never a second tooltip component. Take motion from the tokens and the Motion section in style.css, and keep it inside the reduced-motion query.
- Reuse the shell, panels, fields, dialogs, table and status components. Extend these before adding variants. Keep controls compact, labels visible, keyboard focus evident, and status readable without colour. Keep tables horizontally scrollable on narrow screens.
- Align monetary values with tabular numerals. Show currency codes, rate direction, fees and resulting amounts before posting. Distinguish saving, posting, approval and cancellation. Respect period and role controls.
- Treat all local data, rates, access checks and balances as demonstrations. Never put credentials in client code. Real posting and access control require server verification.
- Run npm run build and check the affected flows at desktop and phone widths before delivery.
- Use the official Delta Forex Bureau Limited artwork in public/brand. Use the full logo on white, the compact icon for tight navigation and the shared Letterhead and pdfHeader on printable records and PDF pages. Preserve the aspect ratio and clear space. Keep CSV files tabular. Include only confirmed contact details and retain demo labels on sample documents. Only approved TT payments may produce a TT receipt.
- Use tt.js for TT pricing, approval transitions and USD postings. The customer copy allowlist is shared by the screen, print and PDF. Never expose internal valuation, funding bank, cost rate, bank fee, margin or staff-only fields on a client document.
- Post for approval opens a review. Confirmation submits a pending TT and downloads a customer submission PDF marked Pending approval. Keep this separate from the final approved receipt. Enter the internal USD valuation at first authorisation.
- Keep TT entry in two sections, currency and account details followed by beneficiary details. Save the selected active bank account title as Sender on the TT. Keep the ordering client and funding bank independent.
- Use the full currency list for TT customer funding. Show the customer total, directed exchange rate and beneficiary amount on every confirmation. Retain original currency units on client debits and use USD for bank settlement.
- Keep transfers keyboard accessible. Require independently entered debit and credit amounts to match in USD cents before posting. Preserve original units, rates, accounts and both journal lines.
- For interbank transfers, debit the receiving bank, credit the sending bank and post optional expenses to Bank charges. Keep drafts out of the journal. Use the same posting function for preview and ledger.
- Keep one customer profile per account name. Use (CCY) Account name for each selected currency and keep the underlying ledger keyed by client and currency. Supporting PDF, email and credit limit are optional.
- Beneficiary searches start blank. Require explicit bank selection. Use the licensed ListBase snapshot for BIC searches and send only candidate BICs for live branch details. Label unavailable data and never treat a directory result as account verification.
- USD is the accounting base for all modules. Keep signed USD cents and original currency units on each line. Require explicit units per USD for non-USD postings without a direct USD leg. Never silently apply sample rates to new postings. Keep TT internal rates private. Reconcile each transaction stage in USD before saving.

See README.md for the module map and docs/backend-handoff.md for integration boundaries.
