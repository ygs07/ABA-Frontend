'use client';

import { useState, useEffect } from 'react';
import Link from 'next/link';
import { PageHeader } from '@/components/patterns/PageHeader';
import { DataTable } from '@/components/patterns/DataTable';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { AmountText } from '@/components/patterns/AmountText';
import { getOrders } from '@/features/sales/api/sales.api';
import { Order } from '@/features/sales/types';
import { getMerchants } from '@/features/merchant/api';
import { Merchant } from '@/features/merchants/types';
import { toast } from 'sonner';
import { useAuthStore } from '@/features/auth/store';
import { downloadCsv } from '@/lib/csv';

export default function OrdersPage() {
  const user = useAuthStore((state) => state.user);
  const activeRole = useAuthStore((state) => state.activeRole);
  const isMerchant = activeRole === 'Merchant' || user?.roles.includes('Merchant');
  const [orders, setOrders] = useState<Order[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [showFilters, setShowFilters] = useState(false);
  const [status, setStatus] = useState('');
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [merchantId, setMerchantId] = useState('');
  const [merchants, setMerchants] = useState<Merchant[]>([]);

  const fetchOrders = async () => {
    setIsLoading(true);
    try {
      const data = await getOrders({ search, status: status ? Number(status) : undefined, startDate: startDate || undefined, endDate: endDate || undefined, merchantId: !isMerchant ? merchantId || undefined : undefined });
      setOrders(data);
    } catch (err) {
      toast.error('Failed to load orders');
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    fetchOrders();
  }, [search, status, startDate, endDate, merchantId, isMerchant]);

  useEffect(() => {
    if (isMerchant) return;
    getMerchants().then((response) => setMerchants(response.data)).catch(() => toast.error('Failed to load merchants'));
  }, [isMerchant]);

  const exportOrders = () => {
    const columns = [
      { header: 'Order number', value: (order: Order) => order.orderNumber },
      { header: 'Date', value: (order: Order) => new Date(order.createdAt).toLocaleString() },
      ...(!isMerchant ? [{ header: 'Customer', value: (order: Order) => order.customerName }] : []),
      ...(!isMerchant ? [{ header: 'Fulfilled by', value: (order: Order) => order.merchantName }] : []),
      { header: 'Total (NGN)', value: (order: Order) => (order.totalAmount / 100).toFixed(2) },
      { header: 'Payment status', value: (order: Order) => order.paymentStatus },
      { header: 'Payment method', value: (order: Order) => order.paymentMethod ?? '' },
      { header: 'Order status', value: (order: Order) => order.status },
    ];
    downloadCsv(`orders-${new Date().toISOString().slice(0, 10)}`, columns, orders);
    toast.success('Orders exported as CSV.');
  };


  const columns = [
    { 
      accessorKey: 'orderNumber', 
      header: 'Order #',
      cell: (info: any) => (
        <Link href={`/erp/orders/${info.row.original.id}`} className="font-mono font-medium text-sm text-primary hover:underline">
          {info.getValue()}
        </Link>
      )
    },
    { 
      accessorKey: 'createdAt', 
      header: 'Date',
      cell: (info: any) => {
        const d = new Date(info.getValue());
        return <span className="text-sm">{d.toLocaleDateString()}</span>;
      }
    },
    ...(!isMerchant ? [{
      accessorKey: 'customerName',
      header: 'Customer',
      cell: (info: any) => <span className="font-medium text-sm">{info.getValue()}</span>,
    }] : []),
    ...(!isMerchant ? [{
      accessorKey: 'merchantName',
      header: 'Fulfilled by',
      cell: (info: any) => <span className="block max-w-48 truncate text-sm font-medium" title={info.getValue()}>{info.getValue() || '—'}</span>,
    }] : []),
    { 
      accessorKey: 'channel', 
      header: 'Channel',
      cell: (info: any) => <span className="text-sm text-text-muted">{info.getValue()}</span>
    },
    { 
      accessorKey: 'totalAmount', 
      header: 'Total',
      cell: (info: any) => <span className="text-sm font-medium"><AmountText amountInKobo={info.getValue()} /></span>
    },
    { 
      accessorKey: 'paymentStatus', 
      header: 'Payment',
      cell: (info: any) => {
        const status = info.getValue() as string;
        let color = 'bg-surface-2 text-text-muted border-border';
        if (status === 'Paid') color = 'bg-success-bg text-success border-success-border';
        if (status === 'Unpaid') color = 'bg-error-bg text-error border-error-border';
        if (status === 'Partially Paid') color = 'bg-warning-bg text-warning-dark border-warning-border';
        return <span className={`px-2 py-0.5 rounded text-[11px] font-medium border ${color}`}>{status}</span>;
      }
    },
    {
      accessorKey: 'paymentMethod',
      header: 'Payment Method',
      cell: (info: any) => <span className="text-sm text-text-muted">{info.getValue() ?? '—'}</span>,
    },
    { 
      accessorKey: 'status', 
      header: 'Status',
      cell: (info: any) => {
        const status = info.getValue() as string;
        let color = 'bg-surface-2 text-text-muted border-border';
        if (status === 'Completed') color = 'bg-success-bg text-success border-success-border';
        if (status === 'Pending' || status === 'Processing' || status === 'Shipped / Ready for pickup') color = 'bg-primary/10 text-primary border-primary/20';
        if (status === 'Cancelled') color = 'bg-error-bg text-error border-error-border';
        
        return <span className={`px-2 py-0.5 rounded text-[11px] font-medium border ${color}`}>{status}</span>;
      }
    },
    {
      id: 'actions',
      header: '',
      cell: (info: any) => {
        return (
          <div className="flex justify-end gap-1">
            <Link href={`/erp/orders/${info.row.original.id}`}>
              <Button variant="ghost" size="sm" className="text-xs">View</Button>
            </Link>
          </div>
        );
      }
    }
  ];

  return (
    <div className="space-y-6 pb-20">
      <PageHeader 
        title="Orders" 
        description={isMerchant ? 'Manage orders containing your products.' : 'Manage customer orders across all channels.'}
        action={
          <div className="flex gap-2">
            <Button variant="outline" onClick={exportOrders}>Export CSV</Button>
          </div>
        }
      />

      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
        <div className="w-full max-w-md">
          <Input 
            placeholder={isMerchant ? 'Search order number...' : 'Search order number or customer...'}
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </div>
        <div className="flex gap-2 w-full sm:w-auto">
          <Button variant="outline" className="flex-1 sm:flex-none" onClick={() => setShowFilters((current) => !current)}>Filters</Button>
        </div>
      </div>
      {showFilters && <div className={`grid gap-3 rounded-xl border border-border bg-surface p-4 ${isMerchant ? 'sm:grid-cols-3' : 'sm:grid-cols-4'}`}><label className="text-sm">Order status<select value={status} onChange={(event) => setStatus(event.target.value)} className="mt-1 h-10 w-full rounded-md border border-border bg-surface px-3"><option value="">All statuses</option><option value="1">Pending</option><option value="2">Processing</option><option value="3">Shipped / pickup ready</option><option value="4">Complete</option><option value="5">Cancelled</option><option value="6">Refund requested</option></select></label>{!isMerchant && <label className="text-sm">Fulfilling merchant<select value={merchantId} onChange={(event) => setMerchantId(event.target.value)} className="mt-1 h-10 w-full rounded-md border border-border bg-surface px-3"><option value="">All merchants</option>{merchants.map((merchant) => <option key={merchant.id} value={merchant.id}>{merchant.name}</option>)}</select></label>}<label className="text-sm">From<input type="date" value={startDate} onChange={(event) => setStartDate(event.target.value)} className="mt-1 h-10 w-full rounded-md border border-border bg-surface px-3" /></label><label className="text-sm">To<input type="date" value={endDate} onChange={(event) => setEndDate(event.target.value)} className="mt-1 h-10 w-full rounded-md border border-border bg-surface px-3" /></label></div>}

      <div className="bg-surface rounded-xl border border-border overflow-hidden">
        <DataTable 
          data={orders} 
          columns={columns} 
          isLoading={isLoading}
          emptyMessage="No orders found."
        />
      </div>
    </div>
  );
}
