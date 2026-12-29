import { PageHeader } from '@/components/patterns/PageHeader';
import { GeneralLedgerTable } from '@/features/finance/components/GeneralLedgerTable';

export default function FinancialLedgerPage() {
  return (
    <div className="space-y-6 pb-20 mx-auto">
      <PageHeader
        title="Financial Ledger"
        description="Immutable, balanced journals created by payments, merchant settlements, and payouts."
        backHref="/erp/finance"
      />
      <GeneralLedgerTable />
    </div>
  );
}
