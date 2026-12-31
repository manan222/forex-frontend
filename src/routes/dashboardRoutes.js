import {
  ArrowLeftRight,
  ArrowRightLeft,
  BookOpen,
  Building2,
  CalendarDays,
  ChartNoAxesCombined,
  ClipboardList,
  ContactRound,
  HandCoins,
  Landmark,
  LayoutDashboard,
  ListChecks,
  ListOrdered,
  ReceiptText,
  Repeat2,
  Send,
  ShieldCheck,
  Users,
  Wallet,
} from "lucide-react";
import { VIEW } from "../app/views.js";
import { ApprovalsContainer } from "../pages/approvals/ApprovalsContainer.jsx";
import { BanksContainer } from "../pages/banks/BanksContainer.jsx";
import { BeneficiariesContainer } from "../pages/beneficiaries/BeneficiariesContainer.jsx";
import { CalendarContainer } from "../pages/calendar/CalendarContainer.jsx";
import { ChartOfAccountsContainer } from "../pages/chart-of-accounts/ChartOfAccountsContainer.jsx";
import { CompaniesContainer } from "../pages/companies/CompaniesContainer.jsx";
import { DashboardContainer } from "../pages/dashboard/DashboardContainer.jsx";
import { ExpensesContainer } from "../pages/expenses/ExpensesContainer.jsx";
import { ForexDeskContainer } from "../pages/forex-desk/ForexDeskContainer.jsx";
import { ListsOfValuesContainer } from "../pages/lists-of-values/ListsOfValuesContainer.jsx";
import { LoanReceiptsContainer } from "../pages/loan-receipts/LoanReceiptsContainer.jsx";
import { OpeningBalancesContainer } from "../pages/opening-balances/OpeningBalancesContainer.jsx";
import { PaymentsContainer } from "../pages/payments/PaymentsContainer.jsx";
import { RegisteredFormsContainer } from "../pages/registered-forms/RegisteredFormsContainer.jsx";
import { ReportsContainer } from "../pages/reports/ReportsContainer.jsx";
import { REPORTS_PATH, REPORT_VIEW_PATH } from "../pages/reports/reportTypes.js";
import { RolesContainer } from "../pages/roles/RolesContainer.jsx";
import { TransactionsContainer } from "../pages/transactions/TransactionsContainer.jsx";
import { TransfersContainer } from "../pages/transfers/TransfersContainer.jsx";
import { UsersContainer } from "../pages/users/UsersContainer.jsx";

// Pages for signed-in users only: redirectFor in index.js sends everyone else
// to login. One line each:
//   view  number of the page, from app/views.js
//   path  address in the browser
//   Icon  icon in the sidebar
//   Page  container that is shown
//   paths optional, every address of a page that has more than one
// Any other address shows the Not Found page.
// Which users can open a page is decided by their role, not here.
export const dashboardRoutes = [
  { view: VIEW.dashboard, path: "/dashboard", Icon: LayoutDashboard, Page: DashboardContainer },
  { view: VIEW.transactions, path: "/transactions", Icon: ArrowLeftRight, Page: TransactionsContainer },
  { view: VIEW.forexDesk, path: "/forex-desk", Icon: Repeat2, Page: ForexDeskContainer },
  { view: VIEW.payments, path: "/payments", Icon: Send, Page: PaymentsContainer },
  { view: VIEW.transfers, path: "/transfers", Icon: ArrowRightLeft, Page: TransfersContainer },
  { view: VIEW.expenses, path: "/expenses", Icon: ReceiptText, Page: ExpensesContainer },
  { view: VIEW.approvals, path: "/approvals", Icon: ListChecks, Page: ApprovalsContainer },
  { view: VIEW.banks, path: "/banks", Icon: Landmark, Page: BanksContainer },
  { view: VIEW.companies, path: "/companies", Icon: Building2, Page: CompaniesContainer },
  { view: VIEW.beneficiaries, path: "/beneficiaries", Icon: ContactRound, Page: BeneficiariesContainer },
  { view: VIEW.chartOfAccounts, path: "/chart-of-accounts", Icon: BookOpen, Page: ChartOfAccountsContainer },
  { view: VIEW.openingBalances, path: "/opening-balances", Icon: Wallet, Page: OpeningBalancesContainer },
  { view: VIEW.users, path: "/users", Icon: Users, Page: UsersContainer },
  { view: VIEW.roles, path: "/roles", Icon: ShieldCheck, Page: RolesContainer },
  { view: VIEW.calendar, path: "/calendar", Icon: CalendarDays, Page: CalendarContainer },
  { view: VIEW.reports, path: REPORTS_PATH, Icon: ChartNoAxesCombined, Page: ReportsContainer, paths: [REPORTS_PATH, REPORT_VIEW_PATH] },
  { view: VIEW.registeredForms, path: "/registered-forms", Icon: ClipboardList, Page: RegisteredFormsContainer },
  { view: VIEW.listsOfValues, path: "/lists-of-values", Icon: ListOrdered, Page: ListsOfValuesContainer },
  { view: VIEW.loanReceipts, path: "/loan-receipts", Icon: HandCoins, Page: LoanReceiptsContainer },
];
