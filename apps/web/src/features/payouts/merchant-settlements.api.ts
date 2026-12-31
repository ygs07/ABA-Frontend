import { fetchApi } from '@/lib/api';

export type SettlementBankAccount = {
  id: number;
  bank_name: string;
  account_number: string;
  account_name: string;
  is_verified: boolean;
  is_primary: boolean;
};

export type MerchantSettlement = {
  id: number;
  settlement_number: string;
  gross_sales_amount: string;
  platform_commission_amount: string;
  transfer_fee_amount: string;
  net_amount: string;
  status: 'pending' | 'approved' | 'processing' | 'paid' | 'failed' | 'rejected';
  requestedAt: string;
  rejection_reason: string | null;
  failure_reason: string | null;
};

export type MerchantSettlementPreview = {
  eligibleOrderItemCount: number;
  grossSalesAmount: string;
  platformCommissionAmount: string;
  transferFeeAmount: string;
  estimatedNetAmount: string;
  commissionRate: number;
};

type Merchant = { id: number };

export async function getMyMerchant() {
  return fetchApi<Merchant>('/api/v1/merchants/me');
}

export async function getMerchantSettlementAccounts(merchantId: number) {
  return fetchApi<SettlementBankAccount[]>(`/api/v1/settlement-bank-accounts?ownerType=merchant&ownerId=${merchantId}`);
}

export async function getMyMerchantSettlements() {
  return fetchApi<MerchantSettlement[]>('/api/v1/merchant-settlements/me');
}

export async function getMerchantSettlementPreview() {
  return fetchApi<MerchantSettlementPreview>('/api/v1/merchant-settlements/me/preview');
}

export async function requestMerchantSettlement(settlementBankAccountId: number, idempotencyKey?: string) {
  return fetchApi<MerchantSettlement>('/api/v1/merchant-settlements/requests', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      ...(idempotencyKey ? { 'Idempotency-Key': idempotencyKey } : {}),
    },
    body: JSON.stringify({ settlementBankAccountId }),
  });
}
