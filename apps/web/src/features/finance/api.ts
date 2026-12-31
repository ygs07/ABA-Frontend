import { fetchApi } from '@/lib/api';
import { Account, JournalEntry, FinancialPeriod, Expense, Receivable, Payable, CommissionLedgerEntry, LedgerAccountSummary, LedgerJournal, LiveFinanceOverview, CashTransaction } from './types';
import { mockAccounts, mockJournals, mockPeriods, mockExpenses, mockReceivables, mockPayables, mockCommissionLedger } from './mocks';

let accounts = [...mockAccounts];
let journals = [...mockJournals];
let periods = [...mockPeriods];

const delay = (ms: number) => new Promise(res => setTimeout(res, ms));

export async function getChartOfAccounts(): Promise<{ data: Account[] }> {
  return fetchApi<{ data: LedgerAccountSummary[] }>('/api/v1/finance/accounts') as unknown as Promise<{ data: Account[] }>;
}

export async function getGeneralLedger(): Promise<{ data: JournalEntry[] }> {
  return fetchApi<{ data: LedgerJournal[] }>('/api/v1/finance/journals') as unknown as Promise<{ data: JournalEntry[] }>;
}

export async function getLedgerJournal(id: string | number): Promise<LedgerJournal | null> {
  return fetchApi<LedgerJournal | null>(`/api/v1/finance/journals/${id}`);
}

export async function getCommissionLedger(): Promise<{ data: CommissionLedgerEntry[] }> {
  await delay(300);
  return { data: [...mockCommissionLedger] };
}

export async function getFinancialPeriods(): Promise<{ data: FinancialPeriod[] }> {
  await delay(300);
  return { data: periods };
}

export async function getFinanceKPIs(): Promise<LiveFinanceOverview> {
  return fetchApi<LiveFinanceOverview>('/api/v1/finance/overview');
}

export async function getCashTransactions(): Promise<{ data: CashTransaction[] }> {
  return fetchApi<{ data: CashTransaction[] }>('/api/v1/finance/cash-transactions');
}

export async function getExpenses(): Promise<{ data: Expense[] }> {
  await delay(300);
  return { data: [...mockExpenses] as Expense[] };
}

export async function getReceivables(): Promise<{ data: Receivable[] }> {
  await delay(300);
  return { data: [...mockReceivables] as Receivable[] };
}

export async function getPayables(): Promise<{ data: Payable[] }> {
  await delay(300);
  return { data: [...mockPayables] as Payable[] };
}

// Additional mutation functions would go here
