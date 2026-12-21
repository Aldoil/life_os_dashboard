# Finance — monitoring only (P0)

Erste Bank Polska, Revolut, PKO BP. Candidate Lunch Flow; Enable Banking alternative; CSV/manual fallback. Read-only bank data. No budgets, spending forecasts, subscription management, bank transfers, credit decisions. User may categorize/edit local metadata, not upstream records.

| Screen | Content |
|---|---|
| Overview | Total included balances, today and MTD expenses, MTD income, net cash flow, savings subtotal, per-bank freshness, daily trend |
| Transactions | Filter/search date, merchant, amount, account, currency, category, pending/booked, transfers/refunds; local category override |
| Spending | Daily bars, category donut/table, month vs month (same elapsed days for MTD), largest merchants |
| Cash Flow | Monthly income/expense/net cash flow, transfers shown separately |
| Accounts | Bank/account type, currency, current vs available balance, latest snapshot and consent status; include/exclude, manual accounts |
| Savings | Selected savings account balances and history (no budget planner); manual balances for unsupported products |

## Rules
Amounts signed from account perspective (credit positive, debit negative), preserve original currency/settlement. Booked date is default reporting; pending shown separately, excluded from booked totals. Reconcile pending->booked by provider ID or reviewed candidate; don't double count. Provider IDs preferred, file hash prevents repeated imports; fallback fingerprint account/date/amount/currency/normalized description only flags duplicates, never silently drops identical legitimate purchases. Import CSV encoding/delimiter/decimal/date mapping per bank, preview errors and counts, manual review, atomic commit. Do not retain source file after processing.

Categories: Groceries, Dining, Housing, Utilities, Transport, Sport, Health, Shopping, Travel, Entertainment, Other; income types Salary, Other income; Transfer, Refund, Uncategorized. Provider categories may seed, local rule priority/manual override persists. Normalize merchant case/whitespace; don't merge distinct merchants without user rule.

Own transfers: identify confirmed account pairs with opposite signed amounts, currency/settlement consistency, near dates (initial ±3 days), and known references. Same-currency equal amounts alone only candidate; cross-currency uses reference and amount/FX plausibility, require confirmation unless reliable provider link. One debit/credit each; unmatched transfers flagged, user can categorize; fees separate expense. Exclude confirmed own transfers from both income and expense. Investment contributions/withdrawals to own brokerage classified separately as capital movements if confirmed, not income/consumption; cash-to-portfolio transfers excluded from combined net worth duplication. Refunds linked to expense reduce expenses in refund booking period; unmatched credits reviewed. Never count refund as salary.

Daily/monthly expense = absolute booked expense debits minus linked refunds; income = booked qualifying credits; net flow = income - expense; report transfers separately. Use provider settled amount if in PLN; otherwise convert with NBP reference rate on transaction date, fallback last published prior rate (label date). Missing FX -> incomplete totals with currency subtotal, not 0. Account balances use latest observed snapshot <= as-of, use booked/current kind consistently; available balance separate; never sum different currencies without conversion. Savings = explicit subset of accounts. Show last-known balances with dates and incomplete coverage. Portfolio value not bank balance; net worth only optional cross-module when all relevant assets/liabilities known (label partial otherwise).

## Acceptance
Real access tested privately for each bank and all three cost confirmed; if any missing owner approves fallback. Test synthetic 100 PLN own transfer => income/expense both zero; purchase/refund, two identical purchases, pending/booked, multicurrency transfer + fee, missing FX, CSV duplicate import, manual account, missing balance. Reconcile a chosen month's totals with statements, record differences without PII. No bank writes or credentials in browser/logs. Ambient masks values by default.
