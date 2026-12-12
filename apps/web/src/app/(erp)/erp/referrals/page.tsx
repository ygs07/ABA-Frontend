'use client';
import Link from 'next/link';
import { PageHeader } from '@/components/patterns/PageHeader';
import { KpiCard } from '@/components/patterns/KpiCard';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { DataTable } from '@/components/patterns/DataTable';
import { useQuery } from '@tanstack/react-query';
import { getReferralRecords } from '@/features/referrals/api';
import { useDeferredValue, useState } from 'react';
import { useAuthStore } from '@/features/auth/store';

export default function ReferralsDashboardPage() {
  const user = useAuthStore((state) => state.user);
  const activeRole = useAuthStore((state) => state.activeRole);
  const isMerchant = user?.userType === 'Merchant' || activeRole === 'Merchant';
  const [search, setSearch] = useState('');
  const appliedSearch = useDeferredValue(search.trim());
  const { data, isLoading } = useQuery({
    queryKey: ['referral-records', appliedSearch],
    queryFn: () => getReferralRecords({ search: appliedSearch }),
  });
  const referrals = data?.data ?? [];
  const columns = [
    { accessorKey: 'referralNumber', header: 'Ref #' },
    ...(!isMerchant ? [{ accessorKey: 'referrerName', header: 'Referrer (Upline)' }] : []),
    { accessorKey: 'referredCustomerName', header: 'Referred Customer' },
    { accessorKey: 'level', header: 'Network Level', cell: (info: any) => `L${info.getValue()}` },
    { accessorKey: 'sourceChannel', header: 'Source' },
    { accessorKey: 'dateReferred', header: 'Date Referred', cell: (info: any) => new Date(info.getValue()).toLocaleDateString() },
    { 
      accessorKey: 'status', 
      header: 'Status',
      cell: (info: any) => {
        const s = info.getValue();
        let color = 'bg-surface-2 text-text-muted';
        if (s === 'Registered') color = 'bg-success-bg text-success border border-success-border';
        return <span className={`px-2 py-0.5 rounded text-xs font-medium ${color}`}>{s}</span>;
      }
    },
    ...(!isMerchant ? [{
      id: 'actions',
      header: '',
      cell: (info: any) => (
        <div className="flex justify-end">
          <Link href={`/erp/referrals/network/${encodeURIComponent(info.row.original.referrerCode)}`}>
            <Button variant="ghost" size="sm" className="h-8 text-xs">View network</Button>
          </Link>
        </div>
      )
    }] : [])
  ];

  if (isMerchant) {
    return (
      <div className="space-y-6 pb-20 mx-auto">
        <PageHeader
          title="Downline Referrals"
          description="Customers who joined through your merchant referral codes."
        />
        <div className="bg-surface rounded-xl border border-border overflow-hidden">
          <div className="p-4 border-b border-border flex justify-between items-center bg-surface-2">
            <h3 className="font-medium">Downline Referrals</h3>
            <div className="flex gap-2">
              <Input value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Search code or customer..." className="h-9 w-72 text-sm" />
              {search && <Button type="button" variant="ghost" size="sm" onClick={() => setSearch('')}>Clear</Button>}
            </div>
          </div>
          <DataTable data={referrals} columns={columns} isLoading={isLoading} emptyMessage="No downline referrals found." />
        </div>
      </div>
    );
  }

  const referrers = new Set(referrals.map((referral) => referral.referrerName));

  return (
    <div className="space-y-6 pb-20 mx-auto">
      <PageHeader 
        title="Referrals Dashboard" 
        description="Monitor network growth, qualifications, and flagged activities."
        action={
          <div className="flex gap-2">
            <Link href="/erp/referrals/network">
              <Button variant="outline">Network Tree Explorer</Button>
            </Link>
            <Link href="/erp/commissions/rules">
              <Button>Commission Rules</Button>
            </Link>
          </div>
        }
      />

      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        <KpiCard title="Total Referrers" value={referrers.size} />
        <KpiCard title="Total Referrals" value={referrals.length} className="text-success" />
        <KpiCard title="Active Codes" value={new Set(referrals.map((referral) => referral.referrerCode)).size} />
        <KpiCard title="Flagged / Suspicious" value="—" className="text-error" />
      </div>

      <div className="bg-surface rounded-xl border border-border overflow-hidden">
        <div className="p-4 border-b border-border flex justify-between items-center bg-surface-2">
          <h3 className="font-medium">Recent Referrals</h3>
          <div className="flex gap-2">
            <Input value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Search code, referrer, or referred user..." className="h-9 w-72 text-sm" />
            {search && <Button type="button" variant="ghost" size="sm" onClick={() => setSearch('')}>Clear</Button>}
          </div>
        </div>
        <DataTable data={referrals} columns={columns} isLoading={isLoading} emptyMessage="No referrals match the selected search." />
      </div>
    </div>
  );
}
