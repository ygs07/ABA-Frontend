'use client';

import { AmountText } from '@/components/patterns/AmountText';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Building2, CheckCircle2, Loader2, WalletCards } from 'lucide-react';
import { useEffect, useMemo, useRef, useState } from 'react';
import { toast } from 'sonner';
import { getMerchantSettlementAccounts, getMerchantSettlementPreview, getMyMerchant, getMyMerchantSettlements, requestMerchantSettlement } from '../merchant-settlements.api';

const statusTone: Record<string, 'default' | 'secondary' | 'destructive' | 'outline'> = {
  pending: 'secondary', approved: 'outline', processing: 'outline', paid: 'default', failed: 'destructive', rejected: 'destructive',
};

export function MerchantSettlementsPanel() {
  const queryClient = useQueryClient();
  const [accountId, setAccountId] = useState('');
  const requestKey = useRef<string | null>(null);
  const merchant = useQuery({ queryKey: ['my-merchant-for-settlements'], queryFn: getMyMerchant });
  const accounts = useQuery({
    queryKey: ['merchant-settlement-accounts', merchant.data?.id],
    queryFn: () => getMerchantSettlementAccounts(merchant.data!.id),
    enabled: Boolean(merchant.data?.id),
  });
  const settlements = useQuery({ queryKey: ['merchant-settlements'], queryFn: getMyMerchantSettlements });
  const preview = useQuery({ queryKey: ['merchant-settlement-preview'], queryFn: getMerchantSettlementPreview });
  const verifiedAccounts = useMemo(() => (accounts.data ?? []).filter((account) => account.is_verified), [accounts.data]);
  const primaryAccount = useMemo(
    () => verifiedAccounts.find((account) => account.is_primary) ?? verifiedAccounts[0],
    [verifiedAccounts],
  );
  useEffect(() => {
    if (primaryAccount && !accountId) setAccountId(String(primaryAccount.id));
  }, [primaryAccount, accountId]);
  const request = useMutation({
    mutationFn: () => {
      requestKey.current ??= crypto.randomUUID();
      return requestMerchantSettlement(Number(accountId), requestKey.current);
    },
    onSuccess: async () => {
      requestKey.current = null;
      toast.success('Settlement request submitted for review.');
      await queryClient.invalidateQueries({ queryKey: ['merchant-settlements'] });
      await queryClient.invalidateQueries({ queryKey: ['merchant-settlement-preview'] });
    },
    onError: (error) => toast.error(error instanceof Error ? error.message : 'Unable to request settlement'),
  });

  if (merchant.isLoading || settlements.isLoading || preview.isLoading) return <div className="flex justify-center py-12"><Loader2 className="h-6 w-6 animate-spin text-brand-600" /></div>;

  const canRequest = Boolean(accountId && preview.data && preview.data.eligibleOrderItemCount > 0 && Number(preview.data.estimatedNetAmount) > 0);

  return (
    <div className="space-y-6">
      <section className="grid gap-4 lg:grid-cols-2">
        <div className="rounded-xl border border-brand-200 bg-brand-50 p-5 dark:border-brand-900 dark:bg-brand-950/20">
          <div className="flex items-center gap-2 text-sm font-medium text-brand-700 dark:text-brand-300"><WalletCards className="h-4 w-4" /> Available for settlement</div>
          <p className="mt-3 text-2xl font-semibold"><AmountText amountInKobo={Number(preview.data?.estimatedNetAmount ?? 0) * 100} /></p>
          <p className="mt-1 text-xs text-text-muted">From {preview.data?.eligibleOrderItemCount ?? 0} completed, unsettled order item{preview.data?.eligibleOrderItemCount === 1 ? '' : 's'}.</p>
        </div>
        <div className="rounded-xl border border-border bg-surface p-5">
          <p className="text-sm font-medium text-text-muted">Transfer fee</p>
          <p className="mt-3 text-xl font-semibold text-error">-<AmountText amountInKobo={Number(preview.data?.transferFeeAmount ?? 0) * 100} /></p>
          <p className="mt-1 text-xs text-text-muted">Charged only when a request is created.</p>
        </div>
      </section>

      <section className="rounded-xl border border-border bg-surface p-6">
        <h2 className="text-lg font-semibold">Request a settlement</h2>
        <p className="mt-1 text-sm text-text-muted">Completed order items that have not already been settled are included in one request. Commission and Paystack transfer fees are deducted before payout.</p>
        {verifiedAccounts.length ? (
          <div className="mt-5 flex flex-col gap-4 sm:flex-row sm:items-end">
            <div className="flex-1 rounded-lg border border-border bg-surface-2 p-4">
              <div className="flex items-start gap-3"><Building2 className="mt-0.5 h-5 w-5 text-brand-600" /><div><p className="text-sm font-medium">{primaryAccount?.bank_name}</p><p className="text-sm text-text-muted">{primaryAccount?.account_number} · {primaryAccount?.account_name}</p><p className="mt-1 flex items-center gap-1 text-xs text-success"><CheckCircle2 className="h-3.5 w-3.5" /> Verified settlement account</p></div></div>
              {verifiedAccounts.length > 1 && <select aria-label="Settlement account" value={accountId} onChange={(event) => setAccountId(event.target.value)} className="mt-3 h-9 w-full rounded-md border border-border bg-surface px-3 text-sm">{verifiedAccounts.map((account) => <option key={account.id} value={account.id}>{account.bank_name} — {account.account_number} ({account.account_name})</option>)}</select>}
            </div>
            <Button onClick={() => request.mutate()} disabled={!canRequest || request.isPending}>{request.isPending ? 'Submitting…' : 'Request settlement'}</Button>
          </div>
        ) : (
          <p className="mt-5 rounded-lg border border-warning-muted bg-warning-bg p-4 text-sm text-warning-dark">Your payout account is the verified bank account submitted during merchant onboarding. Contact support if it needs to be changed.</p>
        )}
        {preview.data?.eligibleOrderItemCount === 0 && <p className="mt-4 text-sm text-text-muted">There are no completed order items available for settlement yet.</p>}
      </section>

      <section className="overflow-hidden rounded-xl border border-border bg-surface">
        <div className="border-b border-border bg-surface-2 p-4"><h2 className="font-semibold">Settlement history</h2></div>
        {!settlements.data?.length ? <p className="p-6 text-sm text-text-muted">No settlement requests yet.</p> : (
          <div className="overflow-x-auto"><table className="w-full min-w-[760px] text-left text-sm"><thead className="border-b border-border text-xs uppercase text-text-muted"><tr><th className="px-5 py-3">Settlement</th><th className="px-5 py-3">Requested</th><th className="px-5 py-3 text-right">Gross sales</th><th className="px-5 py-3 text-right">Platform commission</th><th className="px-5 py-3 text-right">Transfer fee</th><th className="px-5 py-3 text-right">Net amount</th><th className="px-5 py-3">Status</th></tr></thead><tbody>{settlements.data.map((settlement) => <tr key={settlement.id} className="border-b border-border last:border-0"><td className="px-5 py-4 font-mono text-xs font-medium">{settlement.settlement_number}</td><td className="px-5 py-4 text-text-muted">{new Date(settlement.requestedAt).toLocaleDateString()}</td><td className="px-5 py-4 text-right"><AmountText amountInKobo={Number(settlement.gross_sales_amount) * 100} /></td><td className="px-5 py-4 text-right text-error">-<AmountText amountInKobo={Number(settlement.platform_commission_amount) * 100} /></td><td className="px-5 py-4 text-right text-error">-<AmountText amountInKobo={Number(settlement.transfer_fee_amount) * 100} /></td><td className="px-5 py-4 text-right font-semibold"><AmountText amountInKobo={Number(settlement.net_amount) * 100} /></td><td className="px-5 py-4"><Badge variant={statusTone[settlement.status] ?? 'outline'}>{settlement.status}</Badge></td></tr>)}</tbody></table></div>
        )}
      </section>
    </div>
  );
}
