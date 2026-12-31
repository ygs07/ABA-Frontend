import { fetchApi } from '@/lib/api';
import { Payment } from './types';

type BackendPayment = {
  id: number; order_id: number | null; payment_type: 'order' | 'wallet_funding' | 'kyc_activation'; reference: string;
  gateway_transaction_id: string | null; amount: string; status: 'pending' | 'processing' | 'successful' | 'failed' | 'cancelled' | 'refunded' | 'partially_refunded';
  payment_method: string | null; paid_at: string | null; metadata: Record<string, unknown> | null; failure_reason: string | null; createdAt: string;
  paymentGateway?: { id: number; name: string; code: string } | null;
  order?: { id: number; order_number: string; customer?: { user?: { id: number; first_name: string; last_name: string; email: string } | null } | null } | null;
  refunds?: { id: number; reference: string; amount: string; status: string; createdAt: string }[];
};
type BackendPaymentOverview = { collectedThisMonth: number; pendingAmount: number; failedCount: number; refundedAmount: number; };
export type PaymentListParams = { page?: number; limit?: number; search?: string; status?: BackendPayment['status']; paymentType?: BackendPayment['payment_type']; merchantId?: string; };
export type PaymentPagination = { totalItems: number; itemCount: number; itemsPerPage: number; totalPages: number; currentPage: number; };
export type RefundListParams = { page?: number; limit?: number; search?: string; status?: 1 | 2 | 3; };
type BackendRefund = {
  id: number; reference: string; amount: string; status: 1 | 2 | 3; createdAt: string;
  payment?: BackendPayment | null;
};

const toKobo = (value: string | number | null | undefined) => Math.round(Number(value ?? 0) * 100);
const toStatus = (status: BackendPayment['status']): Payment['status'] => {
  if (status === 'successful') return 'Completed';
  if (status === 'cancelled') return 'Voided';
  if (status === 'partially_refunded' || status === 'refunded') return 'Refunded';
  if (status === 'failed') return 'Failed';
  return 'Pending';
};
const toType = (value: BackendPayment['payment_type']): Payment['type'] => value === 'wallet_funding' ? 'Wallet top-up' : value === 'kyc_activation' ? 'KYC activation' : 'Order';
const toMethod = (value: string | null): Payment['method'] => value === 'wallet' ? 'Wallet' : value === 'card_or_bank' || value === 'card' ? 'Card' : value === 'transfer' ? 'Transfer' : 'Gateway';

function toPayment(payment: BackendPayment): Payment {
  const customer = payment.order?.customer?.user;
  const amount = toKobo(payment.amount);
  const fee = toKobo(payment.metadata?.paystackFee as string | number | undefined);
  return {
    id: String(payment.id), referenceNumber: payment.reference, createdAt: payment.createdAt, paymentDate: payment.paid_at ?? payment.createdAt,
    direction: 'In', type: toType(payment.payment_type), method: toMethod(payment.payment_method), status: toStatus(payment.status),
    partyId: customer ? String(customer.id) : undefined,
    partyName: customer ? `${customer.first_name} ${customer.last_name}`.trim() : payment.payment_type === 'kyc_activation' ? `User #${payment.metadata?.userId ?? '—'}` : '—',
    amount, fee, netAmount: Math.max(0, amount - fee), accountId: payment.paymentGateway ? String(payment.paymentGateway.id) : 'wallet',
    accountName: payment.paymentGateway?.name ?? (payment.payment_method === 'wallet' ? 'Customer wallet' : '—'), gatewayReference: payment.gateway_transaction_id ?? undefined,
    isReconciled: payment.status === 'successful', notes: payment.failure_reason ?? undefined, recordedBy: payment.paymentGateway?.name ?? 'System',
    allocations: payment.order ? [{ id: `order-${payment.order.id}`, documentType: 'Order', documentId: String(payment.order.id), documentNumber: payment.order.order_number, amountAllocated: amount }] : [],
    refunds: payment.refunds?.map((refund) => ({ id: String(refund.id), reference: refund.reference, amount: toKobo(refund.amount), status: refund.status, createdAt: refund.createdAt })),
  };
}

export async function getPayments(params: PaymentListParams = {}): Promise<{ data: Payment[]; meta?: PaymentPagination }> {
  const query = new URLSearchParams();
  Object.entries(params).forEach(([key, value]) => { if (value !== undefined && value !== '') query.set(key, String(value)); });
  const response = await fetchApi<BackendPayment[] | { data: BackendPayment[]; meta?: PaymentPagination }>(`/api/v1/payments${query.size ? `?${query}` : ''}`);
  const payments = Array.isArray(response) ? response : response.data;
  return { data: payments.map(toPayment), meta: Array.isArray(response) ? undefined : response.meta };
}

export async function getPaymentKPIs() {
  const result = await fetchApi<BackendPaymentOverview>('/api/v1/payments/overview');
  return { collectedPeriod: toKobo(result.collectedThisMonth), pending: toKobo(result.pendingAmount), failed: result.failedCount, refunded: toKobo(result.refundedAmount), paymentsDueOut: 0 };
}

export async function getPaymentById(id: string): Promise<Payment> {
  return toPayment(await fetchApi<BackendPayment>(`/api/v1/payments/${encodeURIComponent(id)}`));
}

export async function reverifyPayment(id: string) {
  return fetchApi<BackendPayment>(`/api/v1/payments/${encodeURIComponent(id)}/reverify`, { method: 'POST' });
}

export async function getRefunds(params: RefundListParams = {}) {
  const query = new URLSearchParams();
  Object.entries(params).forEach(([key, value]) => { if (value !== undefined && value !== '') query.set(key, String(value)); });
  const response = await fetchApi<BackendRefund[] | { data: BackendRefund[]; meta?: PaymentPagination }>(`/api/v1/payments/refunds${query.size ? `?${query}` : ''}`);
  const refunds = Array.isArray(response) ? response : response.data;
  return {
    data: refunds.map((refund) => {
      const payment = refund.payment ? toPayment(refund.payment) : undefined;
      return {
        id: String(refund.id), refundNumber: refund.reference, originalPaymentId: payment?.id ?? '—',
        orderNumber: payment?.allocations[0]?.documentNumber ?? '—', customerName: payment?.partyName ?? '—',
        amount: toKobo(refund.amount), method: payment?.method ?? 'Gateway', reason: payment?.notes ?? '—',
        status: refund.status === 1 ? 'Pending' : refund.status === 2 ? 'Approved' : 'Rejected', date: refund.createdAt,
      };
    }),
    meta: Array.isArray(response) ? undefined : response.meta,
  };
}

export async function approveRefund(id: string) { return fetchApi<BackendRefund>(`/api/v1/payments/refunds/${encodeURIComponent(id)}/approve`, { method: 'POST' }); }
export async function rejectRefund(id: string) { return fetchApi<BackendRefund>(`/api/v1/payments/refunds/${encodeURIComponent(id)}/reject`, { method: 'POST' }); }
