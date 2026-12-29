'use client';

import { useQuery } from '@tanstack/react-query';
import { format } from 'date-fns';
import { Badge } from '@/components/ui/badge';
import { AmountText } from '@/components/patterns/AmountText';
import { DataTable } from '@/components/patterns/DataTable';
import { getCashTransactions } from '../api';

export function CashTransactionsTable() {
  const { data, isLoading } = useQuery({
    queryKey: ['finance-cash-transactions'],
    queryFn: getCashTransactions,
  });
  return <DataTable
    data={data?.data ?? []}
    isLoading={isLoading}
    emptyMessage="No cash or gateway movements have been posted yet."
    columns={[
      { header: 'Date', accessorKey: 'date', cell: (info: any) => format(new Date(info.getValue()), 'MMM d, yyyy HH:mm') },
      { header: 'Reference', accessorKey: 'reference', cell: (info: any) => <span className="font-mono text-sm">{info.getValue()}</span> },
      { header: 'Description', accessorKey: 'description', cell: (info: any) => info.getValue() || '—' },
      { header: 'Account', id: 'account', cell: (info: any) => <span>{info.row.original.account.code} · {info.row.original.account.name}</span> },
      { header: 'Direction', accessorKey: 'direction', cell: (info: any) => <Badge variant={info.getValue() === 'inflow' ? 'default' : 'secondary'} className="capitalize">{info.getValue()}</Badge> },
      { header: 'Amount', accessorKey: 'amountInKobo', cell: (info: any) => <AmountText amountInKobo={info.getValue()} className="font-medium" /> },
    ]}
  />;
}
