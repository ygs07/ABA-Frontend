'use client';

import { useParams } from 'next/navigation';
import { useQuery } from '@tanstack/react-query';
import { format } from 'date-fns';
import { PageHeader } from '@/components/patterns/PageHeader';
import { AmountText } from '@/components/patterns/AmountText';
import { Badge } from '@/components/ui/badge';
import { getLedgerJournal } from '@/features/finance/api';

export default function JournalDetailPage() {
  const params = useParams<{ id: string }>();
  const { data: journal, isLoading } = useQuery({
    queryKey: ['finance-journal', params.id],
    queryFn: () => getLedgerJournal(params.id),
  });

  return (
    <div className="space-y-6 pb-20 mx-auto">
      <PageHeader
        title={journal ? journal.reference : 'Journal entry'}
        description="Immutable double-entry posting details."
        backHref="/erp/finance/gl"
      />
      {isLoading ? (
        <div className="rounded-xl border border-border bg-surface p-8 text-center text-text-muted">Loading journal entry…</div>
      ) : !journal ? (
        <div className="rounded-xl border border-border bg-surface p-8 text-center text-text-muted">Journal entry not found.</div>
      ) : (
        <>
          <div className="grid gap-4 rounded-xl border border-border bg-surface p-5 sm:grid-cols-2 lg:grid-cols-4">
            <div><p className="text-xs text-text-muted">Posted</p><p className="mt-1 font-medium">{format(new Date(journal.createdAt), 'MMM d, yyyy HH:mm')}</p></div>
            <div><p className="text-xs text-text-muted">Source</p><p className="mt-1 font-medium capitalize">{journal.sourceType} #{journal.sourceId}</p></div>
            <div><p className="text-xs text-text-muted">Type</p><p className="mt-1 font-medium capitalize">{journal.transactionType.replaceAll('_', ' ')}</p></div>
            <div><p className="text-xs text-text-muted">Status</p><Badge variant="default" className="mt-1 capitalize">{journal.status}</Badge></div>
          </div>
          <div className="rounded-xl border border-border bg-surface">
            <div className="border-b border-border p-5">
              <h2 className="font-semibold">Journal lines</h2>
              {journal.description && <p className="mt-1 text-sm text-text-muted">{journal.description}</p>}
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead className="bg-surface-2 text-left text-xs uppercase text-text-muted">
                  <tr><th className="px-5 py-3">Account</th><th className="px-5 py-3 text-right">Debit</th><th className="px-5 py-3 text-right">Credit</th></tr>
                </thead>
                <tbody>
                  {journal.entries.map((entry) => <tr key={entry.id} className="border-t border-border"><td className="px-5 py-3"><span className="font-mono text-xs text-text-muted">{entry.account.code}</span> <span className="ml-2 font-medium">{entry.account.name}</span></td><td className="px-5 py-3 text-right">{entry.entryType === 'debit' ? <AmountText amountInKobo={entry.amountInKobo} /> : '—'}</td><td className="px-5 py-3 text-right">{entry.entryType === 'credit' ? <AmountText amountInKobo={entry.amountInKobo} /> : '—'}</td></tr>)}
                </tbody>
                <tfoot className="border-t-2 border-border bg-surface-2 font-semibold"><tr><td className="px-5 py-3">Total</td><td className="px-5 py-3 text-right"><AmountText amountInKobo={journal.totalInKobo} /></td><td className="px-5 py-3 text-right"><AmountText amountInKobo={journal.totalInKobo} /></td></tr></tfoot>
              </table>
            </div>
          </div>
        </>
      )}
    </div>
  );
}
