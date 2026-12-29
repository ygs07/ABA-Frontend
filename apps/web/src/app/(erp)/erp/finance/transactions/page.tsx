import { PageHeader } from '@/components/patterns/PageHeader';
import { CashTransactionsTable } from '@/features/finance/components/CashTransactionsTable';

export default function TransactionsPage() {
  return (
    <div className="space-y-6 pb-20 mx-auto">
      <PageHeader 
        title="Cash & Bank Transactions" 
        description="View all inflows and outflows across cash, bank, and gateway accounts."
        backHref="/erp/finance"
      />
      <CashTransactionsTable />
    </div>
  );
}
