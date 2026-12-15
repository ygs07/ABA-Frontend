'use client';

import { PageHeader } from '@/components/patterns/PageHeader';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { PayoutsTable } from '@/features/payouts/components/PayoutsTable';
import { createPayoutBatch, getPayoutOverview, PayoutListParams } from '@/features/payouts/api';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import { KpiCard } from '@/components/patterns/KpiCard';
import { AmountText } from '@/components/patterns/AmountText';
import { useEffect, useState } from 'react';
import { useAuthStore } from '@/features/auth/store';
import { MerchantSettlementsPanel } from '@/features/payouts/components/MerchantSettlementsPanel';

export default function PayoutsPage() {
  const user = useAuthStore((state) => state.user);
  const activeRole = useAuthStore((state) => state.activeRole);
  const isMerchant = user?.userType === 'Merchant' || activeRole === 'Merchant' || user?.roles.includes('Merchant');
  const queryClient = useQueryClient();
  const [searchInput, setSearchInput] = useState('');
  const [params, setParams] = useState<PayoutListParams>({ page: 1, limit: 10 });
  const { data: overview, isLoading: isOverviewLoading } = useQuery({ queryKey: ['payout-overview'], queryFn: getPayoutOverview, enabled: !isMerchant });
  useEffect(() => {
    const timeout = window.setTimeout(() => setParams((current) => ({ ...current, page: 1, search: searchInput || undefined })), 300);
    return () => window.clearTimeout(timeout);
  }, [searchInput]);
  const batchMutation = useMutation({
    mutationFn: () => createPayoutBatch(),
    onSuccess: async () => { toast.success('Payout batch created from approved requests'); await queryClient.invalidateQueries({ queryKey: ['payouts'] }); await queryClient.invalidateQueries({ queryKey: ['payout-batches'] }); },
    onError: (error) => toast.error(error instanceof Error ? error.message : 'Unable to create payout batch'),
  });
  if (isMerchant) {
    return (
      <div className="space-y-6 pb-20 mx-auto max-w-7xl">
        <PageHeader title="Settlements" description="Request payout for completed orders and track every Paystack settlement." />
        <MerchantSettlementsPanel />
      </div>
    );
  }
  return (
    <div className="space-y-6 pb-20 mx-auto max-w-7xl">
      <PageHeader 
        title="Payouts & Withdrawals" 
        description="Manage commission withdrawals, wallet cashouts, and merchant settlements."
        action={
          <div className="flex gap-2">
            <Button variant="outline">Export Bank CSV</Button>
            <Button onClick={() => batchMutation.mutate()} disabled={batchMutation.isPending}>Create Approved Batch</Button>
          </div>
        }
      />

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <KpiCard title="Pending review" value={isOverviewLoading ? '...' : (overview?.pendingCount ?? 0).toLocaleString()} />
        <KpiCard title="Approved to process" value={isOverviewLoading ? '...' : (overview?.approvedCount ?? 0).toLocaleString()} />
        <KpiCard title="Currently processing" value={isOverviewLoading ? '...' : (overview?.processingCount ?? 0).toLocaleString()} />
        <KpiCard title="Paid this month" value={isOverviewLoading ? '...' : <AmountText amountInKobo={(overview?.paidThisMonthAmount ?? 0) * 100} />} />
      </div>

      <div className="bg-surface rounded-xl border border-border overflow-hidden">
        <div className="p-4 border-b border-border flex justify-between items-center bg-surface-2">
          <h3 className="font-medium">Payout Requests</h3>
          <div className="flex gap-2">
            <Input value={searchInput} onChange={(event) => setSearchInput(event.target.value)} placeholder="Search payout, payee or bank..." className="h-9 w-64 text-sm" />
            <select value={params.source ?? ''} onChange={(event) => setParams((current) => ({ ...current, page: 1, source: (event.target.value || undefined) as PayoutListParams['source'] }))} className="h-9 rounded-md border border-border bg-surface px-3 text-sm focus:ring-brand-500 focus:border-brand-500">
              <option value="">All Types</option>
              <option value="commission">Commission</option>
              <option value="wallet">Wallet</option>
              <option value="merchant_settlement">Merchant Settlement</option>
              <option value="other">Other</option>
            </select>
            <select value={params.status ?? ''} onChange={(event) => setParams((current) => ({ ...current, page: 1, status: (event.target.value || undefined) as PayoutListParams['status'] }))} className="h-9 rounded-md border border-border bg-surface px-3 text-sm focus:ring-brand-500 focus:border-brand-500">
              <option value="">All Statuses</option>
              <option value="pending">Pending</option>
              <option value="approved">Approved</option>
              <option value="processing">Processing</option>
              <option value="paid">Paid</option>
              <option value="failed">Failed</option>
              <option value="rejected">Rejected</option>
            </select>
          </div>
        </div>
        <PayoutsTable params={params} onPageChange={(page) => setParams((current) => ({ ...current, page }))} />
      </div>
    </div>
  );
}
