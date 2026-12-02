import { PageHeader } from '@/components/patterns/PageHeader';
import { RefundsTable } from '@/features/payments/components/RefundsTable';

export default function RefundsPage() {
  return (
    <div className="space-y-6 pb-20 mx-auto">
      <PageHeader 
        title="Refunds" 
        description="Manage refund requests, approvals, and processing."
        backHref="/erp/payments"
      />
      <div className="bg-surface rounded-xl border border-border p-6">
        <RefundsTable />
      </div>
    </div>
  );
}
