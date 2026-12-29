'use client';

import React from 'react';
import { useQuery } from '@tanstack/react-query';
import { getGeneralLedger } from '../api';
import { DataTable } from '@/components/patterns/DataTable';
import { Badge } from '@/components/ui/badge';
import { AmountText } from '@/components/patterns/AmountText';
import { format } from 'date-fns';
import Link from 'next/link';
import { Button } from '@/components/ui/button';

export function GeneralLedgerTable() {
  const { data, isLoading } = useQuery({
    queryKey: ['general-ledger'],
    queryFn: getGeneralLedger
  });

  const columns = [
    {
      header: 'Reference',
      accessorKey: 'reference',
      cell: (info: any) => <span className="font-mono text-sm">{info.getValue()}</span>
    },
    {
      header: 'Date',
      accessorKey: 'createdAt',
      cell: (info: any) => <span className="text-sm">{format(new Date(info.getValue()), 'MMM d, yyyy HH:mm')}</span>
    },
    {
      header: 'Description',
      accessorKey: 'description',
    },
    {
      header: 'Source',
      id: 'source',
      cell: (info: any) => {
        const row = info.row.original;
        return <span className="text-sm text-text-muted">{row.sourceType}: {row.sourceId}</span>;
      }
    },
    {
      header: 'Total Amount',
      accessorKey: 'totalInKobo',
      cell: (info: any) => (
        <div className="font-medium">
          <AmountText amountInKobo={info.getValue()} />
        </div>
      )
    },
    {
      header: 'Status',
      accessorKey: 'status',
      cell: (info: any) => {
        const val = info.getValue();
        let variant: 'default' | 'secondary' | 'destructive' | 'outline' = 'outline';
        if (val === 'posted') variant = 'default';
        else if (val === 'reversed' || val === 'rejected') variant = 'destructive';
        else variant = 'secondary';
        return <Badge variant={variant} className="capitalize">{val}</Badge>;
      }
    },
    {
      header: '',
      id: 'actions',
      cell: (info: any) => (
        <Link href={`/erp/finance/ledger/journals/${info.row.original.id}`}>
          <Button variant="outline" size="sm">View</Button>
        </Link>
      )
    }
  ];

  return (
    <DataTable
      data={data?.data || []}
      columns={columns}
      isLoading={isLoading}
    />
  );
}
