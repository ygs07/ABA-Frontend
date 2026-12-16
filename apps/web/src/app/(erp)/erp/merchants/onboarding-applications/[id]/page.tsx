'use client';

import { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { useParams, useRouter } from 'next/navigation';
import { ArrowLeft, CheckCircle2, FileText, History, Loader2, XCircle } from 'lucide-react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { PageHeader } from '@/components/patterns/PageHeader';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { fetchApi } from '@/lib/api';
import { useAuthStore } from '@/features/auth/store';

type Change = { previous: unknown; current: unknown };
type ApplicationHistory = { id: number; edited_by_user_id: number; changes: Record<string, Change>; createdAt: string };
type Application = {
  id: number; business_name: string; business_type: string; is_provisional: boolean; rc_number?: string | null;
  owner_name: string; contact_phone_number: string; whatsapp_phone_number: string; email: string; id_type: string; id_number: string;
  address: string; city: string; state: string; bank_name: string; account_number: string;
  product_description: string; capacity: string; sample_photos_count: number; certification_type: string;
  status: number; rejection_reason?: string | null; media: Array<{ id: number; url: string; original_name: string }>; history?: ApplicationHistory[];
};

const statuses: Record<number, string> = { 1: 'Submitted', 2: 'Under review', 3: 'Approved', 4: 'Rejected' };
const fieldLabels: Record<string, string> = {
  business_name: 'Business name', business_type: 'Business type', is_provisional: 'Registration type', rc_number: 'RC number',
  owner_name: 'Owner name', contact_phone_number: 'Contact phone', whatsapp_phone_number: 'WhatsApp phone', email: 'Email',
  id_type: 'Identity document type', id_number: 'Identity document number', address: 'Address', city: 'City', state: 'State',
  bank_name: 'Settlement bank', account_number: 'Account number', bank_code: 'Bank code', bank_account_name: 'Verified account name',
  product_description: 'Product description', capacity: 'Supply capacity', sample_photos_count: 'Sample photo count', certifications: 'Certifications',
  certification_registration_numbers: 'Certification registration numbers', confirm_supply_capacity: 'Supply capacity confirmation', agree_to_fulfillment_sla: 'Fulfilment SLA agreement',
};

function displayValue(value: unknown) {
  if (value === null || value === undefined || value === '') return '—';
  if (typeof value === 'boolean') return value ? 'Yes' : 'No';
  return typeof value === 'string' || typeof value === 'number' ? String(value) : JSON.stringify(value);
}

export default function OnboardingApplicationDetailPage() {
  const { id } = useParams<{ id: string }>();
  const router = useRouter();
  const isAnalyticsUser = useAuthStore((state) => state.user?.roles.includes('Analytics') ?? false);
  const [application, setApplication] = useState<Application | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [isSaving, setIsSaving] = useState(false);
  const [rejectionReason, setRejectionReason] = useState('');
  const [approveOpen, setApproveOpen] = useState(false);
  const [rejectOpen, setRejectOpen] = useState(false);

  const load = useCallback(async () => {
    if (isAnalyticsUser) return;
    setIsLoading(true);
    try { setApplication(await fetchApi<Application>(`/api/v1/merchant-onboarding/applications/${id}`)); }
    catch (error) { toast.error(error instanceof Error ? error.message : 'Unable to load application.'); }
    finally { setIsLoading(false); }
  }, [id, isAnalyticsUser]);

  useEffect(() => {
    if (isAnalyticsUser) {
      router.replace('/erp/merchants/onboarding-applications');
      return;
    }
    void load();
  }, [isAnalyticsUser, load, router]);

  const review = async (status: 3 | 4) => {
    if (status === 4 && !rejectionReason.trim()) { toast.error('Provide a rejection reason.'); return; }
    setIsSaving(true);
    try {
      await fetchApi(`/api/v1/merchant-onboarding/applications/${id}/review`, {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ status, ...(status === 4 ? { rejectionReason: rejectionReason.trim() } : {}) }),
      });
      toast.success(status === 3 ? 'Merchant approved and activated.' : 'Application rejected.');
      setApproveOpen(false);
      setRejectOpen(false);
      setRejectionReason('');
      await load();
    } catch (error) { toast.error(error instanceof Error ? error.message : 'Unable to review application.'); }
    finally { setIsSaving(false); }
  };

  if (isLoading || !application) return <div className="flex h-64 items-center justify-center"><Loader2 className="animate-spin text-brand-600" /></div>;

  const canReview = !isAnalyticsUser && (application.status === 1 || application.status === 2);
  return <div className="space-y-6">
    <PageHeader title={application.business_name} description={`Onboarding application #${application.id} · ${statuses[application.status] ?? 'Unknown'}`} action={<Link href="/erp/merchants/onboarding-applications"><Button variant="outline"><ArrowLeft className="mr-2 h-4 w-4" />Applications</Button></Link>} />

    <section className="grid gap-4 rounded-xl border border-border bg-white p-5 md:grid-cols-2">
      <Detail label="Business type" value={application.business_type} /><Detail label="Registration type" value={application.is_provisional ? 'Provisional' : 'Standard'} /><Detail label="RC / Tax ID" value={application.rc_number ?? '—'} /><Detail label="Business address" value={`${application.address}, ${application.city}, ${application.state}`} /><Detail label="Owner" value={application.owner_name} /><Detail label="Contact" value={`${application.email} · ${application.contact_phone_number}`} /><Detail label="WhatsApp" value={application.whatsapp_phone_number} /><Detail label="Identity" value={`${application.id_type} · ${application.id_number}`} /><Detail label="Settlement bank" value={`${application.bank_name} · ${application.account_number}`} /><Detail label="Capacity" value={application.capacity} /><Detail label="Products" value={application.product_description} /><Detail label="Certifications" value={application.certification_type} />
    </section>

    <section className="rounded-xl border border-border bg-white p-5"><h2 className="mb-3 font-bold">Submitted documents</h2><div className="grid gap-3 sm:grid-cols-2">{application.media.map((media) => <a key={media.id} href={media.url} target="_blank" rel="noreferrer" className="flex items-center gap-3 rounded-lg border border-border p-3 hover:bg-surface-1"><FileText className="h-5 w-5 text-brand-600" /><span className="text-sm font-medium">{media.original_name}</span></a>)}</div><p className="mt-3 text-sm text-text-muted">Sample photos submitted: {application.sample_photos_count}</p></section>

    <section className="rounded-xl border border-border bg-white p-5">
      <div className="mb-4 flex items-center gap-2"><History className="h-5 w-5 text-brand-600" /><h2 className="font-bold">Applicant change history</h2></div>
      {application.history?.length ? <div className="space-y-4">{application.history.map((entry) => <article key={entry.id} className="rounded-lg border border-border bg-surface-1 p-4"><p className="mb-3 text-xs text-text-muted">Edited by applicant #{entry.edited_by_user_id} · {new Date(entry.createdAt).toLocaleString()}</p><div className="space-y-3">{Object.entries(entry.changes).map(([field, change]) => <div key={field} className="grid gap-2 text-sm md:grid-cols-[180px_1fr_1fr]"><p className="font-medium text-text">{fieldLabels[field] ?? field}</p><p className="rounded bg-error/5 px-2 py-1 text-text-muted"><span className="mr-1 text-xs">Before:</span>{displayValue(change.previous)}</p><p className="rounded bg-success/10 px-2 py-1 text-text"><span className="mr-1 text-xs">After:</span>{displayValue(change.current)}</p></div>)}</div></article>)}</div> : <p className="text-sm text-text-muted">No applicant edits have been made since submission.</p>}
    </section>

    {application.rejection_reason && <section className="rounded-xl border border-error/30 bg-error-50 p-5 text-sm text-error">Rejection reason: {application.rejection_reason}</section>}
    {canReview && <section className="rounded-xl border border-border bg-white p-5"><h2 className="mb-3 font-bold">Review application</h2><div className="flex flex-wrap gap-2"><Button disabled={isSaving} onClick={() => setApproveOpen(true)}><CheckCircle2 className="mr-1.5 h-4 w-4" />Approve &amp; activate</Button><Button variant="destructive" disabled={isSaving} onClick={() => setRejectOpen(true)}><XCircle className="mr-1.5 h-4 w-4" />Reject</Button></div></section>}

    <Dialog open={approveOpen} onOpenChange={setApproveOpen}><DialogContent className="sm:max-w-md"><DialogHeader><DialogTitle>Approve and activate merchant?</DialogTitle><DialogDescription>This activates {application.business_name} as a merchant. The applicant will receive an approval email and gain access to their merchant workspace.</DialogDescription></DialogHeader><DialogFooter><Button variant="outline" onClick={() => setApproveOpen(false)} disabled={isSaving}>Cancel</Button><Button onClick={() => void review(3)} disabled={isSaving}>{isSaving ? 'Activating…' : 'Approve & activate'}</Button></DialogFooter></DialogContent></Dialog>
    <Dialog open={rejectOpen} onOpenChange={setRejectOpen}><DialogContent className="sm:max-w-md"><DialogHeader><DialogTitle>Reject onboarding application?</DialogTitle><DialogDescription>Explain what the applicant needs to correct. This reason will be included in their email and shown in their dashboard.</DialogDescription></DialogHeader><textarea autoFocus value={rejectionReason} onChange={(event) => setRejectionReason(event.target.value)} placeholder="Enter rejection reason" className="min-h-28 w-full rounded-lg border border-border p-3 text-sm" /><DialogFooter><Button variant="outline" onClick={() => setRejectOpen(false)} disabled={isSaving}>Cancel</Button><Button variant="destructive" onClick={() => void review(4)} disabled={isSaving || !rejectionReason.trim()}>{isSaving ? 'Rejecting…' : 'Reject application'}</Button></DialogFooter></DialogContent></Dialog>
  </div>;
}

function Detail({ label, value }: { label: string; value: string }) {
  return <div className="rounded-lg bg-surface-1 p-3"><p className="mb-1 text-xs font-medium text-text-muted">{label}</p><p className="text-sm text-text">{value}</p></div>;
}
