'use client';

import React from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { getPayments, reverifyPayment } from '../api';
import { DataTable } from '@/components/patterns/DataTable';
import { Badge } from '@/components/ui/badge';
import { AmountText } from '@/components/patterns/AmountText';
import { format } from 'date-fns';
import { Button } from '@/components/ui/button';
import { toast } from 'sonner';
import Link from 'next/link';

export function FailedPaymentsTable() {
  const queryClient = useQueryClient();
  const { data, isLoading } = useQuery({
    queryKey: ['failed-payments'],
    queryFn: () => getPayments({ status: 'failed', limit: 100 })
  });
  const reverify = useMutation({
    mutationFn: reverifyPayment,
    onSuccess: () => { toast.success('Payment re-verification completed'); queryClient.invalidateQueries({ queryKey: ['failed-payments'] }); queryClient.invalidateQueries({ queryKey: ['payments'] }); },
    onError: (error) => toast.error(error instanceof Error ? error.message : 'Unable to re-verify payment'),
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
        if (val === 'Pending') variant = 'secondary';
        else if (val === 'Failed') variant = 'destructive';
        return <Badge variant={variant}>{val}</Badge>;
      }
    },
    {
      id: 'actions',
      cell: (info: any) => (
        <div className="flex gap-2">
          <Button variant="outline" size="sm" disabled={reverify.isPending} onClick={() => reverify.mutate(info.row.original.id)}>Re-verify</Button>
          <Link href={`/erp/payments/${info.row.original.id}`}><Button variant="ghost" size="sm">View</Button></Link>
        </div>
      )
    }
  ];

  return (
    <DataTable
      data={data?.data ?? []}
      columns={columns}
      isLoading={isLoading}
    />
  );
}
