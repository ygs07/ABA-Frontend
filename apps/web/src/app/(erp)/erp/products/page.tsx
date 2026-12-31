'use client';

import { useState, useEffect } from 'react';
import Link from 'next/link';
import { PageHeader } from '@/components/patterns/PageHeader';
import { DataTable } from '@/components/patterns/DataTable';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { KpiCard } from '@/components/patterns/KpiCard';
import { AmountText } from '@/components/patterns/AmountText';
import { getProductOverview, getProductsForMerchant, ProductOverview, reviewProductListing, resubmitProductListing } from '@/features/products/api/products.api';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Product } from '@/features/products/types';
import { toast } from 'sonner';
import { downloadCsv } from '@/lib/csv';
import { useAuthStore } from '@/features/auth/store';

export default function ProductsListPage() {
  const [products, setProducts] = useState<Product[]>([]);
  const [overview, setOverview] = useState<ProductOverview | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [listingStatus, setListingStatus] = useState<NonNullable<Product['listingStatus']> | ''>('');
  const [review, setReview] = useState<{ product: Product; decision: 'approved' | 'rejected' } | null>(null);
  const [reason, setReason] = useState('');
  const [busy, setBusy] = useState(false);
  const activeRole = useAuthStore((state) => state.activeRole);
  const isReadOnlyAdministrator = useAuthStore((state) =>
    state.user?.roles.includes('Read Only Administrator') ?? false,
  );

  const fetchProducts = async () => {
    setIsLoading(true);
    try {
      const [productsResponse, overviewResponse] = await Promise.all([
        getProductsForMerchant(undefined, listingStatus || undefined),
        getProductOverview(),
      ]);
      setProducts(productsResponse.data);
      setOverview(overviewResponse);
    } catch (err) {
      toast.error('Failed to load products');
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    fetchProducts();
  }, [listingStatus]);

  const submitListingAction = async (product: Product, decision?: 'approved' | 'rejected') => {
    setBusy(true);
    try {
      if (decision) await reviewProductListing(product.id, decision, reason);
      else await resubmitProductListing(product.id);
      setReview(null);
      toast.success(decision ? `Listing ${decision}` : 'Listing submitted for review');
      await fetchProducts();
    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'Could not update the listing');
    } finally {
      setBusy(false);
    }
  };

  const filteredProducts = products.filter(p => 
    p.name.toLowerCase().includes(search.toLowerCase()) || 
    p.sku.toLowerCase().includes(search.toLowerCase())
  );

  const columns = [
    {
      id: 'listingReview',
      header: 'Listing review',
      cell: ({ row }: { row: { original: Product } }) => {
        const product = row.original;
        const status = product.listingStatus;
        return (
          <div className="space-y-2">
            <p>{status === 'pending' ? 'Pending review' : status === 'rejected' ? 'Rejected' : status === 'approved' ? 'Approved' : '—'}</p>
            {status === 'rejected' && product.listingRejectionReason && <p className="max-w-xs text-xs text-text-muted">{product.listingRejectionReason}</p>}
            {status === 'pending' && !isReadOnlyAdministrator && (activeRole === 'Admin' || activeRole === 'Super Admin') && (
              <div className="flex gap-2">
                {(['approved', 'rejected'] as const).map((decision) => (
                  <Button key={decision} size="sm" variant="outline" disabled={busy} onClick={() => { setReason(''); setReview({ product, decision }); }}>
                    {decision === 'approved' ? 'Approve' : 'Reject'}
                  </Button>
                ))}
              </div>
            )}
            {status === 'rejected' && activeRole === 'Merchant' && <Button size="sm" variant="outline" disabled={busy} onClick={() => void submitListingAction(product)}>Resubmit</Button>}
          </div>
        );
      },
    },
    { 
      accessorKey: 'product', 
      header: 'Product',
      cell: (info: any) => {
        const p = info.row.original as Product;
        return (
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 overflow-hidden rounded bg-surface-2 border border-border flex items-center justify-center shrink-0">
              {p.images[0] ? (
                <img
                  src={p.images[0]}
                  alt={p.name}
                  className="h-full w-full object-cover"
                />
              ) : (
                <svg className="w-5 h-5 text-text-muted" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="1.5" d="M4 16l4.586-4.586a2 2 0 012.828 0L16 16m-2-2l1.586-1.586a2 2 0 012.828 0L20 14m-6-6h.01M6 20h12a2 2 0 002-2V6a2 2 0 00-2-2H6a2 2 0 00-2 2v12a2 2 0 002 2z" /></svg>
              )}
            </div>
            <div>
              <div className="font-medium line-clamp-1">{p.name}</div>
              <div className="text-text-muted text-xs">{p.sku}</div>
            </div>
          </div>
        );
      }
    },
    { 
      accessorKey: 'categoryName', 
      header: 'Category',
      cell: (info: any) => (
        <div>
          <div className="text-sm">{info.getValue()}</div>
          <div className="text-text-muted text-xs">{info.row.original.type}</div>
        </div>
      )
    },
    { 
      accessorKey: 'price', 
      header: 'Price / Cost',
      cell: (info: any) => {
        const p = info.row.original as Product;
        if (p.type === 'Raw material') {
          return (
            <div>
              <div className="text-sm font-medium"><AmountText amountInKobo={p.price} /></div>
              <div className="text-text-muted text-xs">Cost only</div>
            </div>
          );
        }
        return (
          <div>
            <div className="text-sm font-medium"><AmountText amountInKobo={p.sellingPrice} /></div>
            <div className="text-text-muted text-xs">Cost: <AmountText amountInKobo={p.price} /></div>
          </div>
        );
      }
    },
    { 
      accessorKey: 'inventory', 
      header: 'Inventory',
      cell: (info: any) => {
        const p = info.row.original as Product;
        
        let stockStatusColor = 'bg-surface-2 text-text';
        let stockLabel = 'In Stock';
        
        if (p.totalStock === 0) {
          stockStatusColor = 'bg-error-bg text-error border-error-border';
          stockLabel = 'Out of Stock';
        } else if (p.totalStock <= p.reorderLevel) {
          stockStatusColor = 'bg-warning-bg text-warning-dark border-warning-border';
          stockLabel = 'Low Stock';
        }

        return (
          <div>
            <div className="text-sm font-medium">{p.totalStock} {p.unitOfMeasure}</div>
            {p.hasVariants ? (
              <div className="text-text-muted text-xs">{p.variants.length} variants</div>
            ) : (
              <span className={`inline-block mt-1 px-1.5 py-[1px] rounded text-[10px] font-medium border ${stockStatusColor}`}>
                {stockLabel}
              </span>
            )}
          </div>
        );
      }
    },
    { 
      accessorKey: 'status', 
      header: 'Status',
      cell: (info: any) => {
        const status = info.getValue() as string;
        const color = status === 'Active' ? 'bg-success-bg text-success border-success-border' : 'bg-surface-2 text-text-muted border-border';
        return <span className={`px-2 py-0.5 rounded text-xs font-medium border ${color}`}>{status}</span>;
      }
    },
    {
      id: 'actions',
      header: '',
      cell: (info: any) => {
        const p = info.row.original as Product;
        return (
          <div className="flex justify-end gap-1">
            <Link href={`/erp/products/${encodeURIComponent(p.id)}/edit`}>
              <Button variant="ghost" size="sm">Edit</Button>
            </Link>
            <Link href={`/erp/products/${p.id}`}>
              <Button variant="ghost" size="sm">View</Button>
            </Link>
          </div>
        );
      }
    }
  ];

  const kpis = [
    { label: 'Total Products', value: overview?.totalProducts },
    { label: 'Active', value: overview?.activeProducts },
    { label: 'Low Stock', value: overview?.lowStock },
    { label: 'Out of Stock', value: overview?.outOfStock },
  ];

  const exportProducts = () => {
    downloadCsv(`products-${new Date().toISOString().slice(0, 10)}`, [
      { header: 'Name', value: (product: Product) => product.name },
      { header: 'SKU', value: (product: Product) => product.sku },
      { header: 'Category', value: (product: Product) => product.categoryName },
      { header: 'Type', value: (product: Product) => product.type },
      { header: 'Cost price (NGN)', value: (product: Product) => (product.price / 100).toFixed(2) },
      { header: 'Selling price (NGN)', value: (product: Product) => (product.sellingPrice / 100).toFixed(2) },
      { header: 'Stock', value: (product: Product) => product.totalStock },
      { header: 'Status', value: (product: Product) => product.status },
    ], filteredProducts);
    toast.success('Products exported as CSV.');
  };

  return (
    <div className="space-y-6 pb-20">
      <PageHeader 
        title="Products" 
        description="Catalogue of all finished goods, materials, and services."
        action={
          <div className="flex gap-2">
            {/* {!isReadOnlyAdministrator && <Button variant="outline">Import</Button>} */}
            <Link href="/erp/products/new">
              <Button>Add Product</Button>
            </Link>
          </div>
        }
      />

      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        {kpis.map(kpi => (
          <KpiCard
            key={kpi.label}
            title={kpi.label}
            value={kpi.value === undefined ? '—' : kpi.value.toLocaleString()}
          />
        ))}
      </div>

      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
        <div className="w-full max-w-md">
          <Input 
            placeholder="Search by name or SKU..." 
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </div>
        <div className="flex gap-2 w-full sm:w-auto">
          <select aria-label="Listing review status" value={listingStatus} onChange={(event) => setListingStatus(event.target.value as typeof listingStatus)} className="rounded-md border border-border bg-surface px-3 text-sm">
            <option value="">All listings</option>
            <option value="pending">Pending review</option>
            <option value="approved">Approved</option>
            <option value="rejected">Rejected</option>
          </select>
          <Button variant="outline" className="flex-1 sm:flex-none" onClick={exportProducts}>Export CSV</Button>
        </div>
      </div>

      <div className="bg-surface rounded-xl border border-border overflow-hidden">
        <DataTable 
          data={filteredProducts} 
          columns={columns} 
          isLoading={isLoading}
          emptyMessage="No products found."
        />
      </div>
      <Dialog open={Boolean(review)} onOpenChange={(open) => { if (!open && !busy) setReview(null); }}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{review?.decision === 'approved' ? 'Approve listing' : 'Reject listing'}</DialogTitle>
            <DialogDescription>{review?.product.name}</DialogDescription>
          </DialogHeader>
          {review?.decision === 'rejected' && <textarea aria-label="Rejection reason" placeholder="Explain what the merchant should change" value={reason} maxLength={2000} onChange={(event) => setReason(event.target.value)} className="min-h-24 rounded-md border border-border p-3" />}
          <DialogFooter>
            <Button variant="outline" disabled={busy} onClick={() => setReview(null)}>Cancel</Button>
            <Button disabled={busy || !review || (review.decision === 'rejected' && !reason.trim())} onClick={() => { if (review) void submitListingAction(review.product, review.decision); }}>
              {review?.decision === 'approved' ? 'Approve listing' : 'Reject listing'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
