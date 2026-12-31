'use client';
import { useState, useEffect } from 'react';
import { useParams, useRouter } from 'next/navigation';
import { approveMerchant, getMerchantById } from '@/features/merchant/api';
import { Merchant } from '@/features/merchants/types';
import { Button } from '@/components/ui/button';
import { KpiCard } from '@/components/patterns/KpiCard';
import { AmountText } from '@/components/patterns/AmountText';
import { DataTable } from '@/components/patterns/DataTable';
import { getProductsForMerchant } from '@/features/products/api/products.api';
import { Product } from '@/features/products/types';
import { getStockLevels } from '@/features/inventory/api/inventory.api';
import { StockLevel } from '@/features/inventory/types';
import { getOrders } from '@/features/sales/api/sales.api';
import { Order } from '@/features/sales/types';
import { getPayments } from '@/features/payments/api';
import { Payment } from '@/features/payments/types';
import { toast } from 'sonner';

const TABS = ['Overview', 'Products', 'Orders', 'Stock', 'Payments'];
type ValueCell<T> = { getValue: () => T };

export default function MerchantDetailsPage() {
  const params = useParams();
  const router = useRouter();
  const id = params.id as string;

  const [merchant, setMerchant] = useState<Merchant | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [isApproving, setIsApproving] = useState(false);
  const [activeTab, setActiveTab] = useState('Overview');
  const [products, setProducts] = useState<Product[]>([]);
  const [stocks, setStocks] = useState<StockLevel[]>([]);
  const [orders, setOrders] = useState<Order[]>([]);
  const [payments, setPayments] = useState<Payment[]>([]);
  const [isTabLoading, setIsTabLoading] = useState(false);

  useEffect(() => {
    getMerchantById(id)
      .then(res => setMerchant(res.data))
      .catch(() => {
        toast.error('Merchant not found');
        router.push('/merchants');
      })
      .finally(() => setIsLoading(false));
  }, [id, router]);

  useEffect(() => {
    if (!id || !['Products', 'Stock', 'Orders', 'Payments'].includes(activeTab)) return;

    setIsTabLoading(true);
    const request = activeTab === 'Products'
      ? getProductsForMerchant(id).then((response) => setProducts(response.data))
      : activeTab === 'Stock'
        ? getStockLevels({ merchantId: id }).then(setStocks)
        : activeTab === 'Orders'
          ? getOrders({ merchantId: id }).then(setOrders)
          : getPayments({ merchantId: id, limit: 100 }).then((response) => setPayments(response.data));

    request.catch((error) => {
      toast.error(error instanceof Error ? error.message : `Unable to load merchant ${activeTab.toLowerCase()}`);
    }).finally(() => setIsTabLoading(false));
  }, [activeTab, id]);

  if (isLoading) {
    return <div className="p-8 text-center text-text-muted">Loading merchant details...</div>;
  }

  if (!merchant) return null;

  const handleApprove = async () => {
    setIsApproving(true);
    try {
      const response = await approveMerchant(merchant.id);
      setMerchant((current) => current ? { ...current, ...response.data } : current);
      toast.success('Merchant approved');
    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'Failed to approve merchant');
    } finally {
      setIsApproving(false);
    }
  };

  let statusColor = 'bg-surface-2 text-text-muted border-border';
  if (merchant.status === 'Active') statusColor = 'bg-success-bg text-success border-success-border';
  if (merchant.status === 'Pending') statusColor = 'bg-warning-bg text-warning-dark border-warning-border';
  if (merchant.status === 'Suspended') statusColor = 'bg-error-bg text-error border-error-border';

  const productColumns = [
    { accessorKey: 'name', header: 'Product' },
    { accessorKey: 'sku', header: 'SKU' },
    { accessorKey: 'categoryName', header: 'Category' },
    { accessorKey: 'sellingPrice', header: 'Selling Price', cell: (info: ValueCell<number>) => <AmountText amountInKobo={info.getValue()} /> },
    { accessorKey: 'totalStock', header: 'Stock' },
    {
      accessorKey: 'status', header: 'Status',
      cell: (info: ValueCell<string>) => <span className={info.getValue() === 'Active' ? 'text-success text-sm' : 'text-text-muted text-sm'}>{info.getValue()}</span>,
    }
  ];

  const stockColumns = [
    { accessorKey: 'productName', header: 'Product' },
    { accessorKey: 'sku', header: 'SKU' },
    { accessorKey: 'category', header: 'Category' },
    { accessorKey: 'onHand', header: 'On Hand' },
    { accessorKey: 'reorderLevel', header: 'Reorder Level' },
    { accessorKey: 'status', header: 'Status' },
  ];

  const orderColumns = [
    { accessorKey: 'orderNumber', header: 'Order' },
    { accessorKey: 'customerName', header: 'Customer' },
    { accessorKey: 'createdAt', header: 'Date', cell: (info: ValueCell<string>) => new Date(info.getValue()).toLocaleDateString() },
    { accessorKey: 'totalAmount', header: 'Total', cell: (info: ValueCell<number>) => <AmountText amountInKobo={info.getValue()} /> },
    { accessorKey: 'paymentStatus', header: 'Payment' },
    { accessorKey: 'status', header: 'Order Status' },
  ];

  const paymentColumns = [
    { accessorKey: 'referenceNumber', header: 'Payment Reference' },
    { accessorKey: 'paymentDate', header: 'Date', cell: (info: ValueCell<string>) => new Date(info.getValue()).toLocaleDateString() },
    { accessorKey: 'partyName', header: 'Customer' },
    { accessorKey: 'method', header: 'Method' },
    { accessorKey: 'netAmount', header: 'Amount', cell: (info: ValueCell<number>) => <AmountText amountInKobo={info.getValue()} /> },
    { accessorKey: 'status', header: 'Status' },
  ];

  return (
    <div className="space-y-6 pb-20 pt-10">

      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-start justify-between gap-4">
        <div className="flex items-start gap-4">
          <div className="w-16 h-16 rounded-xl bg-primary/10 text-primary border border-primary/20 flex items-center justify-center shrink-0 font-bold text-xl">
            {merchant.name.substring(0, 2).toUpperCase()}
          </div>
          <div>
            <div className="flex items-center gap-3 mb-1">
              <h1 className="text-h3">{merchant.name}</h1>
              <span className={`px-2 py-0.5 rounded text-xs font-medium border ${statusColor}`}>
                {merchant.status}
              </span>
              <span className="px-2 py-0.5 rounded text-xs bg-surface-2 text-text border border-border">
                {merchant.type}
              </span>
            </div>
            <div className="flex items-center gap-4 text-sm text-text-muted">
              <span className="font-mono">{merchant.merchantNo}</span>
              <span>•</span>
              <span>{merchant.city}, {merchant.state}</span>
            </div>
          </div>
        </div>

        <div className="flex gap-2">
          {merchant.status === 'Pending' && (
            <Button
              className="bg-success text-white hover:bg-success/90 border-transparent"
              disabled={isApproving}
              onClick={handleApprove}
            >
              {isApproving ? 'Approving…' : 'Approve Merchant'}
            </Button>
          )}
          <Button onClick={() => router.push(`/erp/merchants/${encodeURIComponent(merchant.id)}/edit`)}>Edit</Button>
        </div>
      </div>

      {/* Summary Cards */}
      <div className="grid grid-cols-2 md:grid-cols-3 gap-4">
        <KpiCard title="Sales (30d)" value={<AmountText amountInKobo={merchant.salesPeriod} />} />
        <KpiCard title="Orders (30d)" value={merchant.ordersCount.toString()} />
        <KpiCard title="Products" value={(merchant.productCount ?? 0).toLocaleString()} />
      </div>

      {/* Tabs Navigation */}
      <div className="border-b border-border flex overflow-x-auto no-scrollbar">
        {TABS.map(tab => (
          <button
            key={tab}
            onClick={() => setActiveTab(tab)}
            className={`px-4 py-3 text-sm font-medium whitespace-nowrap border-b-2 transition-colors ${activeTab === tab
                ? 'border-primary text-primary'
                : 'border-transparent text-text-muted hover:text-text hover:border-border'
              }`}
          >
            {tab}
          </button>
        ))}
      </div>

      {/* Tab Content */}
      <div className="pt-2">

        {activeTab === 'Overview' && (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">

            {/* Contact & Location */}
            <div className="bg-surface p-6 rounded-xl border border-border">
              <h3 className="text-h4 mb-4">Contact & Location</h3>
              <dl className="space-y-4 text-sm">
                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <dt className="text-text-muted text-xs mb-1">Owner Name</dt>
                    <dd className="font-medium">{merchant.ownerName}</dd>
                  </div>
                  <div>
                    <dt className="text-text-muted text-xs mb-1">Phone</dt>
                    <dd className="font-medium">{merchant.phone}</dd>
                  </div>
                </div>
                <div>
                  <dt className="text-text-muted text-xs mb-1">Email</dt>
                  <dd className="font-medium">{merchant.email}</dd>
                </div>
                <div className="pt-2 border-t border-border">
                  <dt className="text-text-muted text-xs mb-1">Address</dt>
                  <dd className="font-medium">{merchant.address}, {merchant.city}, {merchant.state}</dd>
                </div>
              </dl>
            </div>

            {/* Settlement & Commercial */}
            <div className="bg-surface p-6 rounded-xl border border-border">
              <h3 className="text-h4 mb-4">Settlement & Commercial</h3>
              <dl className="space-y-4 text-sm">
                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <dt className="text-text-muted text-xs mb-1">Bank Name</dt>
                    <dd className="font-medium">{merchant.settlementBank.bankName}</dd>
                  </div>
                  <div>
                    <dt className="text-text-muted text-xs mb-1">Account Number</dt>
                    <dd className="font-medium font-mono">{merchant.settlementBank.accountNumber}</dd>
                  </div>
                </div>
                <div>
                  <dt className="text-text-muted text-xs mb-1">Account Name</dt>
                  <dd className="font-medium">{merchant.settlementBank.accountName}</dd>
                </div>
                <div className="grid grid-cols-2 gap-4 pt-2 border-t border-border">
                  <div>
                    <dt className="text-text-muted text-xs mb-1">Frequency</dt>
                    <dd className="font-medium">{merchant.settlementFrequency}</dd>
                  </div>
                  <div>
                    <dt className="text-text-muted text-xs mb-1">Price List</dt>
                    <dd className="font-medium">{merchant.priceList}</dd>
                  </div>
                  <div>
                    <dt className="text-text-muted text-xs mb-1">Credit Limit</dt>
                    <dd className="font-medium"><AmountText amountInKobo={merchant.creditLimit} /></dd>
                  </div>
                  <div>
                    <dt className="text-text-muted text-xs mb-1">Max Discount</dt>
                    <dd className="font-medium">{merchant.discountLimit}%</dd>
                  </div>
                </div>
              </dl>
            </div>

          </div>
        )}

        {activeTab === 'Products' && (
          <div className="space-y-4">
            <h3 className="text-h4">Products</h3>
            <div className="bg-surface rounded-xl border border-border overflow-hidden">
              <DataTable
                data={products}
                columns={productColumns}
                isLoading={isTabLoading}
              />
            </div>
          </div>
        )}

        {activeTab === 'Stock' && (
          <div className="space-y-4">
            <h3 className="text-h4">Stock</h3>
            <div className="bg-surface rounded-xl border border-border overflow-hidden">
              <DataTable data={stocks} columns={stockColumns} isLoading={isTabLoading} />
            </div>
          </div>
        )}

        {activeTab === 'Orders' && (
          <div className="space-y-4">
            <h3 className="text-h4">Orders</h3>
            <div className="bg-surface rounded-xl border border-border overflow-hidden">
              <DataTable data={orders} columns={orderColumns} isLoading={isTabLoading} />
            </div>
          </div>
        )}

        {activeTab === 'Payments' && (
          <div className="space-y-4">
            <h3 className="text-h4">Payments</h3>
            <div className="bg-surface rounded-xl border border-border overflow-hidden">
              <DataTable data={payments} columns={paymentColumns} isLoading={isTabLoading} />
            </div>
          </div>
        )}

        {activeTab !== 'Overview' && activeTab !== 'Products' && activeTab !== 'Stock' && activeTab !== 'Orders' && activeTab !== 'Payments' && (
          <div className="bg-surface p-12 text-center rounded-xl border border-border">
            <h3 className="font-medium text-lg mb-1">{activeTab}</h3>
            <p className="text-text-muted text-sm mb-4">This section is not yet implemented.</p>
            <Button variant="outline">Learn more</Button>
          </div>
        )}
      </div>

    </div>
  );
}
