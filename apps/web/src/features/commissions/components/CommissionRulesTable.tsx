'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Edit3, Loader2, SlidersHorizontal } from 'lucide-react';
import { toast } from 'sonner';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { useAuthStore } from '@/features/auth/store';
import { getCommissionRules, setCommissionPlanStatus } from '../api';

const triggerLabels: Record<string, string> = {
  order_paid: 'Order paid',
  order_delivered: 'Order delivered',
  first_order_only: 'First paid order only',
};

export function CommissionRulesTable() {
  const router = useRouter();
  const [pendingAction, setPendingAction] = useState<'edit' | 'status' | null>(null);
  const userType = useAuthStore((state) => state.user?.userType ?? state.activeRole);
  const canManageRules = userType === 'Admin' || userType === 'Super Admin';
  const queryClient = useQueryClient();
  const { data, isLoading, error } = useQuery({ queryKey: ['commission-rules'], queryFn: getCommissionRules });
  const rule = data?.data[0];
  const statusMutation = useMutation({
    mutationFn: ({ id, isActive }: { id: number; isActive: boolean }) => setCommissionPlanStatus(String(id), isActive),
    onSuccess: (_result, variables) => {
      toast.success(`Commission plan ${variables.isActive ? 'activated' : 'deactivated'}`);
      void queryClient.invalidateQueries({ queryKey: ['commission-rules'] });
    },
    onError: (cause) => toast.error(cause instanceof Error ? cause.message : 'Unable to update commission plan status'),
  });

  if (isLoading) return <div className="flex min-h-48 items-center justify-center text-sm text-text-muted"><Loader2 className="mr-2 h-4 w-4 animate-spin" />Loading commission plan…</div>;
  if (error) return <div className="rounded-xl border border-error-border bg-error-bg p-4 text-sm text-error">Unable to load the commission plan. Please refresh and try again.</div>;
  if (!rule) return <div className="rounded-xl border border-dashed border-border bg-surface p-8 text-center"><h2 className="font-semibold text-text">No commission plan configured</h2><p className="mt-1 text-sm text-text-muted">Create the single platform-wide rule before qualifying purchases can create commission entries.</p>{canManageRules && <Button asChild className="mt-4"><Link href="/erp/commissions/rules/new">Create commission plan</Link></Button>}</div>;

  const rates = [...(rule.level_rates ?? [])].sort((left, right) => left.level - right.level);
  const firstLevel = rates[0];
  const sampleSellingPrice = 15000;
  const sampleProductionCost = 10000;
  const sampleMargin = sampleSellingPrice - sampleProductionCost;
  const firstCompanyPct = Number(firstLevel?.companyPercentageAmount ?? firstLevel?.systemPercentageAmount ?? 0);
  const firstShareholdersPct = Number(firstLevel?.shareholdersPercentageAmount ?? 0);
  const firstUsersPct = Number(
    firstLevel?.usersPercentageAmount ?? firstLevel?.merchantPercentageAmount ?? firstLevel?.percentageAmount ?? 0,
  );

  return (
    <div className="max-w-4xl space-y-6">
      <section className="overflow-hidden rounded-xl border border-border bg-surface shadow-xs">
        <div className="flex flex-col justify-between gap-4 border-b border-border p-6 sm:flex-row sm:items-start">
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="text-lg font-bold text-text">{rule.title}</h2>
              <Badge variant={rule.is_active ? 'default' : 'secondary'}>
                {rule.is_active ? 'Active' : 'Inactive'}
              </Badge>
            </div>
            {rule.description && <p className="mt-1 max-w-2xl text-sm text-text-muted">{rule.description}</p>}
          </div>
          {canManageRules && (
            <div className="flex shrink-0 gap-2">
              <Button
                variant="outline"
                size="sm"
                loading={statusMutation.isPending}
                onClick={() => setPendingAction('status')}
              >
                {rule.is_active ? 'Deactivate' : 'Activate'}
              </Button>
              <Button size="sm" onClick={() => setPendingAction('edit')}>
                  <Edit3 className="mr-1.5 h-3.5 w-3.5" />
                  Update configuration
              </Button>
            </div>
          )}
        </div>
        <dl className="grid grid-cols-1 gap-4 p-6 sm:grid-cols-3">
          <Metric label="Configured levels" value={rule.network_levels} />
          <Metric label="Allocation model" value="3-Way (100% / Level)" />
          <Metric label="Beneficiaries" value="Company · Shareholders · Users" />
        </dl>
      </section>
      <Dialog open={pendingAction !== null} onOpenChange={(open) => !open && setPendingAction(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{pendingAction === 'status' ? `${rule.is_active ? 'Deactivate' : 'Activate'} commission rule?` : 'Update commission rule?'}</DialogTitle>
            <DialogDescription>
              {pendingAction === 'status'
                ? 'Changing the rule status affects whether future qualifying orders can create commission entries. Existing entries are not changed.'
                : 'Changes apply to future qualifying orders. Existing commission entries remain immutable.'}
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button variant="outline" onClick={() => setPendingAction(null)}>Cancel</Button>
            <Button
              variant={pendingAction === 'status' && rule.is_active ? 'destructive' : 'primary'}
              loading={statusMutation.isPending}
              onClick={() => {
                if (pendingAction === 'edit') router.push(`/erp/commissions/rules/${rule.id}`);
                else statusMutation.mutate({ id: rule.id, isActive: !rule.is_active }, { onSuccess: () => setPendingAction(null) });
              }}
            >
              {pendingAction === 'edit' ? 'Continue to update' : rule.is_active ? 'Deactivate rule' : 'Activate rule'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <section className="rounded-xl border border-border bg-surface p-6">
        <div className="mb-4 flex items-center gap-2">
          <SlidersHorizontal className="h-4 w-4 text-brand-600" />
          <h3 className="font-bold text-text">Rule configuration</h3>
        </div>
        <dl className="grid grid-cols-1 gap-4 text-sm sm:grid-cols-2 lg:grid-cols-4">
          <Detail label="Commission basis" value="Product sales margin (Selling − Cost)" />
          <Detail label="Qualification trigger" value={triggerLabels[rule.qualification_trigger] ?? rule.qualification_trigger} />
          <Detail label="Holding period" value={`${rule.holding_period_days ?? 0} day(s)`} />
          <Detail label="Effective period" value={`${rule.effective_from ?? 'Immediately'} — ${rule.effective_to ?? 'No end date'}`} />
        </dl>
      </section>

      <section className="rounded-xl border border-border bg-surface p-6 space-y-4">
        <div>
          <h3 className="font-bold text-text">Three-way level allocations</h3>
          <p className="mt-1 text-xs text-text-muted">
            Every referral level distributes 100% of its allocated commission across the Company, Shareholders, and Users on that line.
          </p>
        </div>

        <div className="space-y-3">
          {rates.map((rate) => {
            const company = Number(rate.companyPercentageAmount ?? rate.systemPercentageAmount ?? 0);
            const shareholders = Number(rate.shareholdersPercentageAmount ?? 0);
            const users = Number(rate.usersPercentageAmount ?? rate.merchantPercentageAmount ?? rate.percentageAmount ?? 0);
            const total = Number((company + shareholders + users).toFixed(2));
            return (
              <div
                key={rate.level}
                className="grid gap-3 rounded-lg border border-border bg-surface-1 p-4 text-sm sm:grid-cols-5 sm:items-center"
              >
                <span className="font-semibold text-text">Level {rate.level}</span>
                <span>Company: <strong>{company}%</strong></span>
                <span>Shareholders: <strong>{shareholders}%</strong></span>
                <span>Users on line: <strong>{users}%</strong></span>
                <div className="sm:text-right">
                  <Badge variant={total === 100 ? 'default' : 'secondary'}>
                    Total: {total}%
                  </Badge>
                </div>
              </div>
            );
          })}
        </div>

        {firstLevel && (
          <div className="rounded-lg border border-border bg-surface-2 p-4 text-xs text-text-muted space-y-1">
            <p className="font-semibold text-text">
              Example Margin Calculation (Sold at ₦{sampleSellingPrice.toLocaleString('en-NG')} − Cost ₦{sampleProductionCost.toLocaleString('en-NG')} = ₦{sampleMargin.toLocaleString('en-NG')} Margin at Level 1)
            </p>
            <p>
              Company receives <strong className="text-text">₦{((sampleMargin * firstCompanyPct) / 100).toLocaleString('en-NG')}</strong> ({firstCompanyPct}%) ·{' '}
              Shareholders receive <strong className="text-text">₦{((sampleMargin * firstShareholdersPct) / 100).toLocaleString('en-NG')}</strong> ({firstShareholdersPct}%) ·{' '}
              Users on Level 1 receive <strong className="text-text">₦{((sampleMargin * firstUsersPct) / 100).toLocaleString('en-NG')}</strong> ({firstUsersPct}%).
            </p>
          </div>
        )}
      </section>
    </div>
  );
}

function Metric({ label, value }: { label: string; value: string | number }) {
  return (
    <div className="rounded-lg border border-border bg-surface-1 p-3.5">
      <dt className="text-xs text-text-muted">{label}</dt>
      <dd className="mt-0.5 text-lg font-bold text-text">{value}</dd>
    </div>
  );
}

function Detail({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <dt className="text-text-muted">{label}</dt>
      <dd className="mt-0.5 font-medium text-text">{value}</dd>
    </div>
  );
}
