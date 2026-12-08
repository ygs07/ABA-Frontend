
import { DashboardView } from '@/features/dashboard/components/DashboardView';

export default function ErpDashboardPage() {
  // Route entry is guarded in proxy.ts. Keeping a second cookie-only redirect
  // here races client-side refresh during an ERP navigation and can send a
  // still-valid session to login before its renewed access cookie is visible.
  // Dashboard data remains protected by the API's authentication guard.
  return <DashboardView />;
}
