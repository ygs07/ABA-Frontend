'use client';

import { useMemo, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { PageHeader } from '@/components/patterns/PageHeader';
import { Button } from '@/components/ui/button';
import { AmountText } from '@/components/patterns/AmountText';
import { getCommissionRules, simulateCommissionPlan, type BackendCommissionRule } from '@/features/commissions/api';
import { toast } from 'sonner';

interface SimulatedLevel {
  level: number;
  companyRate: number;
  shareholdersRate: number;
  usersRate: number;
  companyAmount: number;
  shareholdersAmount: number;
  usersAmount: number;
  totalAmount: number;
}

interface MarginSimulationResult {
  isActive: boolean;
  sellingPrice: number;
  productionCost: number;
  margin: number;
  totalCompany: number;
  totalShareholders: number;
  totalUsers: number;
  levels: SimulatedLevel[];
}

export default function CommissionSimulatorPage() {
  const { data: rulesResponse, isLoading } = useQuery({
    queryKey: ['commission-rules'],
    queryFn: getCommissionRules,
  });
  const rules = useMemo(() => rulesResponse?.data ?? [], [rulesResponse]);

  const [selectedRuleId, setSelectedRuleId] = useState('');
  const [sellingPrice, setSellingPrice] = useState('15000');
  const [productionCost, setProductionCost] = useState('0');
  const [availableLevels, setAvailableLevels] = useState('');
  const [result, setResult] = useState<MarginSimulationResult | null>(null);

  const activeRule: BackendCommissionRule | undefined =
    rules.find((r) => String(r.id) === selectedRuleId) ?? rules[0];

  const liveSelling = Number(sellingPrice) || 0;
  const liveCost = Number(productionCost) || 0;
  const liveMargin = Math.max(0, liveSelling - liveCost);

  const runSimulation = async () => {
    const numericSelling = Number(sellingPrice);
    const numericCost = Number(productionCost);
    if (!activeRule) {
      toast.error('No commission rule available to simulate.');
      return;
    }
    if (!Number.isFinite(numericSelling) || numericSelling < 0 || !Number.isFinite(numericCost) || numericCost < 0) {
      toast.error('Enter valid order value and deductions.');
      return;
    }
    try {
      const simulation = await simulateCommissionPlan(String(activeRule.id), {
        orderValue: numericSelling,
        deductions: numericCost,
        ...(availableLevels ? { availableLevels: Number(availableLevels) } : {}),
      });
      setResult({
        isActive: activeRule.is_active && simulation.eligible,
        sellingPrice: simulation.orderValue,
        productionCost: simulation.deductions,
        margin: simulation.calculationBase,
        totalCompany: simulation.totalCompanyCommission,
        totalShareholders: simulation.totalShareholdersCommission,
        totalUsers: simulation.totalUsersCommission,
        levels: simulation.levels.map((level) => ({
          level: level.level,
          companyRate: level.companyPercentage,
          shareholdersRate: level.shareholdersPercentage,
          usersRate: level.usersPercentage,
          companyAmount: level.companyAmount,
          shareholdersAmount: level.shareholdersAmount,
          usersAmount: level.usersAmount,
          totalAmount: level.amount,
        })),
      });
    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'Unable to simulate this commission rule.');
    }
  };

  return (
    <div className="mx-auto max-w-4xl space-y-6 pb-20">
      <PageHeader
        title="Rule Simulator"
        description="Preview the live three-way commission allocations without creating records."
        backHref="/erp/commissions"
      />
      <div className="grid gap-6 lg:grid-cols-2">
        <section className="rounded-xl border border-border bg-white p-6">
          <h2 className="mb-5 text-lg font-bold">Simulation inputs</h2>
          <div className="space-y-4">
            <label className="block text-sm font-medium">
              Commission rule
              <select
                value={activeRule ? String(activeRule.id) : selectedRuleId}
                onChange={(event) => setSelectedRuleId(event.target.value)}
                disabled={isLoading || rules.length === 0}
                className="mt-1 h-11 w-full rounded-lg border border-border bg-white px-3 text-sm"
              >
                {rules.length === 0 && <option value="">No commission rule found</option>}
                {rules.map((plan) => (
                  <option key={plan.id} value={String(plan.id)}>
                    {plan.title}
                    {plan.is_active ? '' : ' (inactive)'}
                  </option>
                ))}
              </select>
            </label>

            <label className="block text-sm font-medium">
              Order value (₦)
              <input
                value={sellingPrice}
                onChange={(event) => setSellingPrice(event.target.value)}
                inputMode="decimal"
                placeholder="e.g. 15000"
                className="mt-1 h-11 w-full rounded-lg border border-border px-3 text-sm"
              />
            </label>

            <label className="block text-sm font-medium">
              Deductions (₦)
              <input
                value={productionCost}
                onChange={(event) => setProductionCost(event.target.value)}
                inputMode="decimal"
                placeholder="e.g. 10000"
                className="mt-1 h-11 w-full rounded-lg border border-border px-3 text-sm"
              />
            </label>

            <div className="rounded-lg border border-border bg-surface-1 px-3 py-2.5 text-sm flex items-center justify-between">
              <span className="text-text-muted">Commission calculation base</span>
              <strong className="text-text">
                <AmountText amountInKobo={Math.round(liveMargin * 100)} />
              </strong>
            </div>

            <label className="block text-sm font-medium">
              Available upline levels <span className="font-normal text-text-muted">(optional)</span>
              <input
                value={availableLevels}
                onChange={(event) => setAvailableLevels(event.target.value)}
                inputMode="numeric"
                placeholder="Use rule maximum"
                className="mt-1 h-11 w-full rounded-lg border border-border px-3 text-sm"
              />
            </label>

            <Button className="w-full" onClick={runSimulation} disabled={isLoading || !activeRule}>
              Run simulation
            </Button>
          </div>
        </section>

        <section className="rounded-xl border border-border bg-surface-2 p-6">
          <h2 className="mb-5 text-lg font-bold">Projected commission split</h2>
          {!result ? (
            <p className="py-16 text-center text-sm text-text-muted">
              Enter an order value and deductions, then run a simulation to preview the configured three-way split.
            </p>
          ) : (
            <div className="space-y-4">
              <div
                className={`rounded-lg border p-3 text-sm ${
                  result.margin > 0 && result.isActive
                    ? 'border-success-200 bg-success-50 text-success-dark'
                    : 'border-amber-300 bg-amber-50 text-amber-900'
                }`}
              >
                {!result.isActive
                  ? 'Warning: The selected rule is currently inactive.'
                  : result.margin <= 0
                    ? 'The order does not qualify for the active rule or has a ₦0 calculation base.'
                    : `₦${result.margin.toLocaleString('en-NG')} qualifies for three-way commission distribution.`}
              </div>

              <div className="grid grid-cols-2 gap-3 text-sm">
                <div className="rounded-lg border border-border bg-white p-3">
                  <span className="block text-xs text-text-muted">Calculation base</span>
                  <strong>
                    <AmountText amountInKobo={Math.round(result.margin * 100)} />
                  </strong>
                </div>
                <div className="rounded-lg border border-border bg-white p-3">
                  <span className="block text-xs text-text-muted">Company share</span>
                  <strong>
                    <AmountText amountInKobo={Math.round(result.totalCompany * 100)} />
                  </strong>
                </div>
                <div className="rounded-lg border border-border bg-white p-3">
                  <span className="block text-xs text-text-muted">Shareholders share</span>
                  <strong>
                    <AmountText amountInKobo={Math.round(result.totalShareholders * 100)} />
                  </strong>
                </div>
                <div className="rounded-lg border border-border bg-white p-3">
                  <span className="block text-xs text-text-muted">Users on line share</span>
                  <strong>
                    <AmountText amountInKobo={Math.round(result.totalUsers * 100)} />
                  </strong>
                </div>
              </div>

              <div className="space-y-2">
                {result.levels.map((level) => (
                  <div key={level.level} className="rounded-lg border border-border bg-white p-3 text-sm">
                    <div className="flex items-center justify-between gap-3">
                      <span className="font-semibold">Level {level.level}</span>
                      <strong>
                        <AmountText amountInKobo={Math.round(level.totalAmount * 100)} />
                      </strong>
                    </div>
                    <p className="mt-1 text-xs text-text-muted">
                      Company: {level.companyRate}% (<AmountText amountInKobo={Math.round(level.companyAmount * 100)} />) ·{' '}
                      Shareholders: {level.shareholdersRate}% (<AmountText amountInKobo={Math.round(level.shareholdersAmount * 100)} />) ·{' '}
                      Users: {level.usersRate}% (<AmountText amountInKobo={Math.round(level.usersAmount * 100)} />)
                    </p>
                  </div>
                ))}
              </div>
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
