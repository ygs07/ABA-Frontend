'use client';

import React from 'react';
import { useQuery } from '@tanstack/react-query';
import { getPayments } from '../api';
import { DataTable } from '@/components/patterns/DataTable';
import { Badge } from '@/components/ui/badge';
import { AmountText } from '@/components/patterns/AmountText';
import { format } from 'date-fns';
import { Button } from '@/components/ui/button';
import { Check, X } from 'lucide-react';
import Link from 'next/link';
import { PaymentListParams } from '../api';

type Props = { params: PaymentListParams; onPageChange: (page: number) => void; };

export function PaymentsTable({ params, onPageChange }: Props) {
  const { data, isLoading } = useQuery({
    queryKey: ['payments', params],
    queryFn: () => getPayments(params)
  });

  const columns = [
    {
      header: 'Payment #',
      accessorKey: 'referenceNumber',
      cell: (info: any) => <Link href={`/erp/payments/${info.row.original.id}`} className="font-mono text-sm text-brand-500 hover:underline">{info.getValue()}</Link>
    },
    {
      header: 'Date',
      accessorKey: 'paymentDate',
      cell: (info: any) => <span className="text-sm">{format(new Date(info.getValue()), 'MMM d, yyyy')}</span>
    },
    {
      header: 'Type / Party',
      accessorKey: 'partyName',
      cell: (info: any) => (
        <div className="flex flex-col">
          <span className="font-medium">{info.getValue()}</span>
          <span className="text-[10px] text-text-muted">{info.row.original.type}</span>
        </div>
      )
    },
    {
      header: 'Method',
      accessorKey: 'method',
      cell: (info: any) => <span className="text-sm">{info.getValue()}</span>
    },
    {
      header: 'Net Amount',
      accessorKey: 'netAmount',
      cell: (info: any) => (
        <div className="flex flex-col">
          <span className={info.row.original.direction === 'In' ? 'text-success-dark font-medium' : 'text-error font-medium'}>
            {info.row.original.direction === 'In' ? '+' : '-'}<AmountText amountInKobo={info.getValue()} />
          </span>
        </div>
      )
    },
    {
      header: 'Status',
      accessorKey: 'status',
      cell: (info: any) => {
        const val = info.getValue();
        let variant: 'default' | 'secondary' | 'destructive' | 'outline' = 'outline';
        if (val === 'Completed') variant = 'default';
        else if (val === 'Pending') variant = 'secondary';
        else if (val === 'Failed' || val === 'Voided') variant = 'destructive';
        return <Badge variant={variant}>{val}</Badge>;
      }
    },
    {
      header: 'Reconciled',
      accessorKey: 'isReconciled',
      cell: (info: any) => (
        info.getValue() ? <Check className="h-4 w-4 text-success" /> : <X className="h-4 w-4 text-text-muted" />
      )
    },
    {
      id: 'actions',
      cell: (info: any) => (
        <div className="flex gap-2">
          <Link href={`/erp/payments/${info.row.original.id}`}><Button variant="ghost" size="sm">View</Button></Link>
        </div>
      )
    }
  ];

  return (
    <>
      <DataTable data={data?.data || []} columns={columns} isLoading={isLoading} hidePagination />
      {data?.meta && data.meta.totalPages > 1 && (
        <div className="flex items-center justify-between border-t border-border px-4 py-3 text-sm text-text-muted">
          <span>Showing {data.meta.itemCount} of {data.meta.totalItems} payment records</span>
          <div className="flex items-center gap-3">
            <span>Page {data.meta.currentPage} of {data.meta.totalPages}</span>
            <Button variant="outline" size="sm" onClick={() => onPageChange(data.meta!.currentPage - 1)} disabled={data.meta.currentPage <= 1}>Previous</Button>
            <Button variant="outline" size="sm" onClick={() => onPageChange(data.meta!.currentPage + 1)} disabled={data.meta.currentPage >= data.meta.totalPages}>Next</Button>
          </div>
        </div>
      )}
    </>
  );
}
