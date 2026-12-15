'use client';

import { AmountText } from '@/components/patterns/AmountText';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Loader2 } from 'lucide-react';
import { useMemo, useState } from 'react';
import { toast } from 'sonner';
import { getMerchantSettlementAccounts, getMyMerchant, getMyMerchantSettlements, requestMerchantSettlement } from '../merchant-settlements.api';

const statusTone: Record<string, 'default' | 'secondary' | 'destructive' | 'outline'> = {
  pending: 'secondary', approved: 'outline', processing: 'outline', paid: 'default', failed: 'destructive', rejected: 'destructive',
};

export function MerchantSettlementsPanel() {
  const queryClient = useQueryClient();
  const [accountId, setAccountId] = useState('');
  const merchant = useQuery({ queryKey: ['my-merchant-for-settlements'], queryFn: getMyMerchant });
  const accounts = useQuery({
    queryKey: ['merchant-settlement-accounts', merchant.data?.id],
    queryFn: () => getMerchantSettlementAccounts(merchant.data!.id),
    enabled: Boolean(merchant.data?.id),
  });
  const settlements = useQuery({ queryKey: ['merchant-settlements'], queryFn: getMyMerchantSettlements });
  const verifiedAccounts = useMemo(() => (accounts.data ?? []).filter((account) => account.is_verified), [accounts.data]);
  const request = useMutation({
    mutationFn: () => requestMerchantSettlement(Number(accountId)),
    onSuccess: async () => {
      toast.success('Settlement request submitted for review.');
      setAccountId('');
      await queryClient.invalidateQueries({ queryKey: ['merchant-settlements'] });
    },
    onError: (error) => toast.error(error instanceof Error ? error.message : 'Unable to request settlement'),
  });

  if (merchant.isLoading || settlements.isLoading) return <div className="flex justify-center py-12"><Loader2 className="h-6 w-6 animate-spin text-brand-600" /></div>;

  return (
    <div className="space-y-6">
      <section className="rounded-xl border border-border bg-surface p-6">
        <h2 className="text-lg font-semibold">Request a merchant settlement</h2>
        <p className="mt-1 text-sm text-text-muted">Completed order items that have not already been settled are grouped into one request. Platform commission and the Paystack transfer fee are deducted before payment.</p>
        {verifiedAccounts.length ? (
          <div className="mt-5 flex flex-col gap-3 sm:flex-row sm:items-end">
            <label className="block flex-1 text-sm font-medium">Verified settlement account
              <select value={accountId} onChange={(event) => setAccountId(event.target.value)} className="mt-2 h-10 w-full rounded-md border border-border bg-surface px-3 text-sm">
                <option value="">Select an account</option>
                {verifiedAccounts.map((account) => <option key={account.id} value={account.id}>{account.bank_name} — {account.account_number} ({account.account_name})</option>)}
              </select>
            </label>
            <Button onClick={() => request.mutate()} disabled={!accountId || request.isPending}>{request.isPending ? 'Submitting…' : 'Request settlement'}</Button>
          </div>
        ) : (
          <p className="mt-5 rounded-lg border border-warning-muted bg-warning-bg p-4 text-sm text-warning-dark">Add and verify a settlement bank account in Store Profile before requesting a payout.</p>
        )}
      </section>

      <section className="overflow-hidden rounded-xl border border-border bg-surface">
        <div className="border-b border-border bg-surface-2 p-4"><h2 className="font-semibold">Settlement history</h2></div>
        {!settlements.data?.length ? <p className="p-6 text-sm text-text-muted">No settlement requests yet.</p> : (
          <div className="overflow-x-auto"><table className="w-full min-w-[760px] text-left text-sm"><thead className="border-b border-border text-xs uppercase text-text-muted"><tr><th className="px-5 py-3">Settlement</th><th className="px-5 py-3">Requested</th><th className="px-5 py-3 text-right">Gross sales</th><th className="px-5 py-3 text-right">Platform commission</th><th className="px-5 py-3 text-right">Transfer fee</th><th className="px-5 py-3 text-right">Net amount</th><th className="px-5 py-3">Status</th></tr></thead><tbody>{settlements.data.map((settlement) => <tr key={settlement.id} className="border-b border-border last:border-0"><td className="px-5 py-4 font-mono text-xs font-medium">{settlement.settlement_number}</td><td className="px-5 py-4 text-text-muted">{new Date(settlement.requestedAt).toLocaleDateString()}</td><td className="px-5 py-4 text-right"><AmountText amountInKobo={Number(settlement.gross_sales_amount) * 100} /></td><td className="px-5 py-4 text-right text-error">-<AmountText amountInKobo={Number(settlement.platform_commission_amount) * 100} /></td><td className="px-5 py-4 text-right text-error">-<AmountText amountInKobo={Number(settlement.transfer_fee_amount) * 100} /></td><td className="px-5 py-4 text-right font-semibold"><AmountText amountInKobo={Number(settlement.net_amount) * 100} /></td><td className="px-5 py-4"><Badge variant={statusTone[settlement.status] ?? 'outline'}>{settlement.status}</Badge>{(settlement.rejection_reason || settlement.failure_reason) && <p className="mt-1 max-w-44 truncate text-xs text-error">{settlement.rejection_reason || settlement.failure_reason}</p>}</td></tr>)}</tbody></table></div>
        )}
      </section>
    </div>
  );
}
