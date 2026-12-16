'use client';

import { useState, useEffect } from 'react';
import Link from 'next/link';
import { PageHeader } from '@/components/patterns/PageHeader';
import { DataTable } from '@/components/patterns/DataTable';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { KpiCard } from '@/components/patterns/KpiCard';
import { AmountText } from '@/components/patterns/AmountText';
import {
  CustomerOverview,
  getCustomerOverview,
  getCustomers,
} from '@/features/customers/api/customers.api';
import { Customer } from '@/features/customers/types';
import { useAuthStore } from '@/features/auth/store';
import { toast } from 'sonner';
import { downloadCsv } from '@/lib/csv';

export default function CustomersListPage() {
  const isMerchant = useAuthStore((state) => state.user?.userType === 'Merchant');
  const [customers, setCustomers] = useState<Customer[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [overview, setOverview] = useState<CustomerOverview | null>(null);

  const fetchCustomers = async (searchTerm = '') => {
    setIsLoading(true);
    try {
      const [data, customerOverview] = await Promise.all([
        getCustomers({ search: searchTerm }),
        getCustomerOverview(),
      ]);
      setCustomers(data);
      setOverview(customerOverview);
    } catch (err) {
      toast.error('Failed to load customers');
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    const timer = window.setTimeout(() => {
      void fetchCustomers(search.trim());
    }, 300);

    return () => window.clearTimeout(timer);
  }, [search]);

  const columns = [
    { 
      accessorKey: 'customer', 
      header: 'Customer',
      cell: (info: any) => {
        const c = info.row.original as Customer;
        const name = c.type === 'Business' ? c.companyName : `${c.firstName} ${c.lastName}`;
        return (
          <div className="flex items-center gap-3">
            <div className="w-8 h-8 rounded-full bg-primary/10 text-primary flex items-center justify-center font-medium text-xs">
              {c.firstName.substring(0, 1).toUpperCase()}{c.lastName.substring(0, 1).toUpperCase()}
            </div>
            <div>
              <div className="font-medium">{name}</div>
              <div className="text-text-muted text-xs">{c.customerNo}</div>
            </div>
          </div>
        );
      }
    },
    { 
      accessorKey: 'phone', 
      header: 'Phone / Email',
      cell: (info: any) => {
        const c = info.row.original as Customer;
        return (
          <div>
            <div className="font-medium">{c.phone}</div>
            {c.email && <div className="text-text-muted text-xs">{c.email}</div>}
          </div>
        );
      }
    },
    { 
      accessorKey: 'ordersCount', 
      header: 'Orders',
      cell: (info: any) => <span className="font-medium">{info.getValue()}</span>
    },
    { 
      accessorKey: 'totalSpent', 
      header: 'Total Spent',
      cell: (info: any) => <AmountText amountInKobo={info.getValue()} className="font-medium" />
    },
    ...(isMerchant ? [] : [{
      accessorKey: 'walletBalance',
      header: 'Wallet',
      cell: (info: any) => <AmountText amountInKobo={info.getValue()} className="font-medium text-success" />,
    }]),
    { 
      accessorKey: 'status', 
      header: 'Status',
      cell: (info: any) => {
        const status = info.getValue() as string;
        const color = status === 'Active' ? 'bg-success-bg text-success border-success-border' : 'bg-error-bg text-error border-error-border';
        return <span className={`px-2 py-0.5 rounded text-xs font-medium border ${color}`}>{status}</span>;
      }
    },
    {
      id: 'actions',
      header: '',
      cell: (info: any) => {
        const c = info.row.original as Customer;
        return (
          <div className="flex justify-end">
            <Link href={`/erp/customers/${c.id}`}>
              <Button variant="ghost" size="sm">View</Button>
            </Link>
          </div>
        );
      }
    }
  ];

  const kpis = [
    { label: 'Total Customers', value: overview?.totalCustomers.toLocaleString() ?? '—' },
    { label: 'New This Month', value: overview ? `+${overview.newCustomersThisMonth.toLocaleString()}` : '—' },
    { label: 'Active (90d)', value: overview?.activeCustomersLast90Days.toLocaleString() ?? '—' },
    { label: 'With Referrals', value: overview?.customersWithReferrals.toLocaleString() ?? '—' },
  ];

  const exportCustomers = () => {
    downloadCsv(`customers-${new Date().toISOString().slice(0, 10)}`, [
      { header: 'Customer number', value: (customer: Customer) => customer.customerNo },
      { header: 'Name', value: (customer: Customer) => customer.type === 'Business' ? customer.companyName ?? '' : `${customer.firstName} ${customer.lastName}`.trim() },
      { header: 'Phone', value: (customer: Customer) => customer.phone },
      { header: 'Email', value: (customer: Customer) => customer.email ?? '' },
      { header: 'Orders', value: (customer: Customer) => customer.ordersCount },
      { header: 'Total spent (NGN)', value: (customer: Customer) => (customer.totalSpent / 100).toFixed(2) },
      { header: 'Status', value: (customer: Customer) => customer.status },
    ], customers);
    toast.success('Customers exported as CSV.');
  };

  return (
    <div className="space-y-6">
      <PageHeader 
        title="Customers" 
        description="Manage your buyers, their orders, and referrals."
        action={
          <Link href="/erp/customers/new">
            <Button>Add Customer</Button>
          </Link>
        }
      />

      <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
        {kpis.map(kpi => (
          <KpiCard key={kpi.label} title={kpi.label} value={kpi.value} />
        ))}
      </div>

      <div className="flex items-center justify-between gap-4">
        <div className="w-full max-w-md">
          <Input 
            placeholder="Search by name, phone, or customer no..." 
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </div>
        <div className="flex gap-2">
          <Button variant="outline">Filters</Button>
          <Button variant="outline" onClick={exportCustomers}>Export CSV</Button>
        </div>
      </div>

      <div className="bg-surface rounded-xl border border-border overflow-hidden">
        <DataTable 
          data={customers} 
          columns={columns} 
          isLoading={isLoading}
          emptyMessage="No customers found."
        />
      </div>
    </div>
  );
}
