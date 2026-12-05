
import { DashboardView } from '@/features/dashboard/components/DashboardView';
import { cookies } from 'next/headers';
import { redirect } from 'next/navigation';

export default async function ErpDashboardPage() {
  const cookieStore = await cookies();
  // Do not redirect a persisted dashboard session before the browser has had
  // a chance to renew its short-lived access token through the refresh cookie.
  // The dashboard's API requests remain backend-authenticated.
  if (!cookieStore.get('aba_auth_token')?.value && !cookieStore.get('aba_auth_role')?.value) {
    redirect('/auth/login?next=/erp/dashboard');
  }

  if (cookieStore.get('aba_auth_role')?.value === 'Customer') {
    redirect('/portal/dashboard');
  }

  return <DashboardView />;
}
