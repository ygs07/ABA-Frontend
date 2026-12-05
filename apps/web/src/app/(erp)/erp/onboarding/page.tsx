'use client';

import { useEffect, useState } from 'react';
import { Clock3, FileImage, FilePenLine, FileText, Loader2, ShieldCheck } from 'lucide-react';
import { useAuthStore } from '@/features/auth/store';
import { fetchApi } from '@/lib/api';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { toast } from 'sonner';

const statusCopy: Record<number, { title: string; body: string }> = {
  1: { title: 'Your onboarding application is in progress', body: 'We have received your application. Review or update a specific section while our team prepares it for review.' },
  2: { title: 'Your onboarding application is under review', body: 'Our team is reviewing your business details, documents, and settlement information. You can update a section if anything changes.' },
  4: { title: 'Your onboarding application needs attention', body: 'Please update the relevant details and submit the corrected information for another review.' },
};

interface Application {
  business_name: string;
  business_type: string;
  is_provisional: boolean;
  rc_number?: string | null;
  owner_name: string;
  contact_phone_number?: string;
  whatsapp_phone_number?: string;
  email: string;
  id_type: string;
  id_number: string;
  address: string;
  market_cluster: string;
  city: string;
  state: string;
  bank_name: string;
  bank_code?: string | null;
  bank_account_name?: string | null;
  account_number: string;
  product_description: string;
  capacity: string;
  sample_photos_count: number;
  certifications?: string[];
  certification_registration_numbers?: Record<string, string>;
  media?: OnboardingMedia[];
}

interface OnboardingMedia {
  id: number;
  url: string;
  original_name: string;
  mime_type?: string;
  mediable_type?: string;
}

type EditSection = 'business' | 'identity' | 'location' | 'products' | 'certifications';

function SubmittedSection({ title, section, values, onEdit }: { title: string; section: EditSection; values: Array<[string, string | number | null | undefined]>; onEdit: (section: EditSection) => void }) {
  return (
    <section className="rounded-xl border border-border bg-white p-5 shadow-sm">
      <div className="flex items-start justify-between gap-4">
        <h2 className="text-base font-bold text-text">{title}</h2>
        <Button size="sm" variant="outline" onClick={() => onEdit(section)}><FilePenLine className="mr-1.5 h-4 w-4" />Edit</Button>
      </div>
      <dl className="mt-4 grid gap-x-8 gap-y-3 sm:grid-cols-2">
        {values.map(([label, value]) => (
          <div key={label}>
            <dt className="text-xs font-medium uppercase tracking-wide text-text-muted">{label}</dt>
            <dd className="mt-1 break-words text-sm text-text">{value || 'Not provided'}</dd>
          </div>
        ))}
      </dl>
    </section>
  );
}

function Field({ label, value, onChange, multiline = false, type = 'text' }: { label: string; value: string; onChange: (value: string) => void; multiline?: boolean; type?: string }) {
  return <label className="block text-sm font-medium text-text">{label}{multiline ? <textarea value={value} onChange={(event) => onChange(event.target.value)} className="mt-1 min-h-24 w-full rounded-md border border-border px-3 py-2 text-sm" /> : <input type={type} value={value} onChange={(event) => onChange(event.target.value)} className="mt-1 h-10 w-full rounded-md border border-border px-3 text-sm" />}</label>;
}

function SubmittedAttachments({ media = [] }: { media?: OnboardingMedia[] }) {
  const samplePhotos = media.filter((item) => item.mediable_type === 'merchant_onboarding_sample_photo');
  const documents = media.filter((item) => item.mediable_type !== 'merchant_onboarding_sample_photo');

  return (
    <section className="rounded-xl border border-border bg-white p-5 shadow-sm">
      <h2 className="text-base font-bold text-text">Submitted documents &amp; images</h2>
      {documents.length > 0 && (
        <div className="mt-4 grid gap-3 sm:grid-cols-2">
          {documents.map((media) => (
            <a key={media.id} href={media.url} target="_blank" rel="noreferrer" className="flex items-center gap-3 rounded-lg border border-border p-3 hover:bg-surface-1">
              <FileText className="h-5 w-5 shrink-0 text-brand-600" />
              <span className="min-w-0 truncate text-sm font-medium text-text">{media.original_name}</span>
            </a>
          ))}
        </div>
      )}
      {samplePhotos.length > 0 && (
        <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-4">
          {samplePhotos.map((media) => (
            <a key={media.id} href={media.url} target="_blank" rel="noreferrer" className="group overflow-hidden rounded-lg border border-border bg-surface-1">
              <img src={media.url} alt={media.original_name} className="aspect-square w-full object-cover transition-transform group-hover:scale-105" />
              <span className="block truncate px-2 py-1.5 text-xs text-text-muted">{media.original_name}</span>
            </a>
          ))}
        </div>
      )}
      {!documents.length && !samplePhotos.length && <p className="mt-3 text-sm text-text-muted">No attachments were submitted.</p>}
      {(documents.length > 0 || samplePhotos.length > 0) && <p className="mt-3 flex items-center gap-1.5 text-xs text-text-muted"><FileImage className="h-3.5 w-3.5" />Select a file or image to open it in full.</p>}
    </section>
  );
}

export default function MerchantOnboardingProgressPage() {
  const user = useAuthStore((state) => state.user);
  const status = user?.merchantOnboardingStatus ?? 1;
  const content = statusCopy[status] ?? statusCopy[1];
  const [application, setApplication] = useState<Application | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [editingSection, setEditingSection] = useState<EditSection | null>(null);
  const [draft, setDraft] = useState<Record<string, string>>({});
  const [isSaving, setIsSaving] = useState(false);

  useEffect(() => {
    let active = true;
    void fetchApi<Application>('/api/v1/merchant-onboarding/applications/me')
      .then((result) => { if (active) setApplication(result); })
      .catch(() => { if (active) setApplication(null); })
      .finally(() => { if (active) setIsLoading(false); });
    return () => { active = false; };
  }, []);

  const startEditing = (section: EditSection) => {
    if (!application) return;
    const values: Record<EditSection, Record<string, string>> = {
      business: { businessName: application.business_name, businessType: application.business_type, rcNumber: application.rc_number ?? '', isProvisional: String(application.is_provisional) },
      identity: { ownerName: application.owner_name, contactPhoneNumber: application.contact_phone_number ?? '', whatsappPhoneNumber: application.whatsapp_phone_number ?? '', email: application.email, idType: application.id_type, idNumber: application.id_number },
      location: { address: application.address, marketCluster: application.market_cluster, city: application.city, state: application.state, accountNumber: application.account_number },
      products: { productDescription: application.product_description, capacity: application.capacity },
      certifications: { certificationTypes: application.certifications?.join(', ') ?? '', certificationRegistrationNumbers: JSON.stringify(application.certification_registration_numbers ?? {}) },
    };
    setDraft(values[section]);
    setEditingSection(section);
  };

  const saveChanges = async () => {
    if (!application || !editingSection) return;
    const payload: Record<string, unknown> = { ...draft };
    if (editingSection === 'business') payload.isProvisional = draft.isProvisional === 'true';
    if (editingSection === 'certifications') {
      payload.certificationTypes = draft.certificationTypes.split(',').map((value) => value.trim()).filter(Boolean);
      try { payload.certificationRegistrationNumbers = JSON.parse(draft.certificationRegistrationNumbers || '{}'); }
      catch { return; }
    }
    setIsSaving(true);
    try {
      const formData = new FormData();
      Object.entries(payload).forEach(([key, value]) => {
        if (value !== undefined && value !== null) {
          formData.append(key, typeof value === 'string' ? value : JSON.stringify(value));
        }
      });
      const updated = await fetchApi<Application>('/api/v1/merchant-onboarding/applications/me', { method: 'PATCH', body: formData });
      setApplication((current) => current ? { ...current, ...updated } : current);
      setEditingSection(null);
      toast.success('Submitted details updated.');
    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'Unable to save your changes.');
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <main className="mx-auto w-full max-w-4xl px-4 py-10">
      <section className="rounded-2xl border border-border bg-white p-6 shadow-sm">
        <div className="flex items-start gap-4">
          <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-brand-50 text-brand-700">
            {status === 4 ? <FilePenLine className="h-6 w-6" /> : <Clock3 className="h-6 w-6" />}
          </div>
          <div>
            <h1 className="text-2xl font-bold text-text">{content.title}</h1>
            <p className="mt-2 text-sm leading-6 text-text-muted">{content.body}</p>
          </div>
        </div>
        {status === 4 && user?.merchantOnboardingRejectionReason && (
          <p className="mt-4 rounded-lg bg-error-50 px-4 py-3 text-sm text-error">Review note: {user.merchantOnboardingRejectionReason}</p>
        )}
      </section>

      <div className="mt-7 flex items-center justify-between gap-4">
        <div><h2 className="text-lg font-bold text-text">Submitted details</h2><p className="text-sm text-text-muted">Edit only the section you need to change.</p></div>
        <div className="hidden items-center gap-2 text-xs text-text-muted sm:flex"><ShieldCheck className="h-4 w-4 text-success-main" />Merchant tools unlock after approval.</div>
      </div>

      {isLoading ? (
        <div className="flex justify-center py-16 text-text-muted"><Loader2 className="h-5 w-5 animate-spin" /></div>
      ) : application ? (
        <div className="mt-4 space-y-4">
          <SubmittedSection title="Business details" section="business" onEdit={startEditing} values={[["Business name", application.business_name], ["Business type", application.business_type], ["RC number", application.rc_number], ["Registration", application.is_provisional ? 'Provisional' : 'Registered']]}/>
          <SubmittedSection title="Owner & identity" section="identity" onEdit={startEditing} values={[["Owner", application.owner_name], ["Contact phone", application.contact_phone_number], ["WhatsApp phone", application.whatsapp_phone_number], ["Email", application.email], ["Document type", application.id_type], ["Document number", application.id_number]]}/>
          <SubmittedSection title="Location & settlement" section="location" onEdit={startEditing} values={[["Address", application.address], ["Market cluster", application.market_cluster], ["City", application.city], ["State", application.state], ["Bank", application.bank_name], ["Account", application.bank_account_name ? `${application.bank_account_name} · ${application.account_number}` : application.account_number]]}/>
          <SubmittedSection title="Products & capacity" section="products" onEdit={startEditing} values={[["Products", application.product_description], ["Capacity", application.capacity], ["Sample photos", application.sample_photos_count]]}/>
          <SubmittedSection title="Certifications & SLA" section="certifications" onEdit={startEditing} values={[["Certifications", application.certifications?.join(', ')], ...Object.entries(application.certification_registration_numbers ?? {}).map(([name, number]): [string, string] => [`${name} registration`, number])]}/>
          <SubmittedAttachments media={application.media} />
        </div>
      ) : (
        <section className="mt-4 rounded-xl border border-border bg-white p-6 text-sm text-text-muted">We could not load your submitted details. You can still update your application from the edit form.</section>
      )}
      <Dialog open={Boolean(editingSection)} onOpenChange={(open) => !open && setEditingSection(null)}>
        <DialogContent className="max-h-[85vh] overflow-y-auto sm:max-w-lg">
          <DialogHeader><DialogTitle>Edit {editingSection === 'business' ? 'business details' : editingSection === 'identity' ? 'owner & identity' : editingSection === 'location' ? 'location & settlement' : editingSection === 'products' ? 'products & capacity' : 'certifications & SLA'}</DialogTitle><DialogDescription>Only this section will be updated. Your application stays in its current review status.</DialogDescription></DialogHeader>
          <div className="grid gap-4 py-2">
            {editingSection === 'business' && <><Field label="Business name" value={draft.businessName ?? ''} onChange={(value) => setDraft({ ...draft, businessName: value })}/><Field label="Business type" value={draft.businessType ?? ''} onChange={(value) => setDraft({ ...draft, businessType: value })}/><Field label="RC number" value={draft.rcNumber ?? ''} onChange={(value) => setDraft({ ...draft, rcNumber: value })}/><label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={draft.isProvisional === 'true'} onChange={(event) => setDraft({ ...draft, isProvisional: String(event.target.checked) })}/>Provisional registration</label></>}
            {editingSection === 'identity' && <><Field label="Owner name" value={draft.ownerName ?? ''} onChange={(value) => setDraft({ ...draft, ownerName: value })}/><Field label="Contact phone" value={draft.contactPhoneNumber ?? ''} onChange={(value) => setDraft({ ...draft, contactPhoneNumber: value })}/><Field label="WhatsApp phone" value={draft.whatsappPhoneNumber ?? ''} onChange={(value) => setDraft({ ...draft, whatsappPhoneNumber: value })}/><Field label="Email" type="email" value={draft.email ?? ''} onChange={(value) => setDraft({ ...draft, email: value })}/><Field label="Identity document type" value={draft.idType ?? ''} onChange={(value) => setDraft({ ...draft, idType: value })}/><Field label="Identity document number" value={draft.idNumber ?? ''} onChange={(value) => setDraft({ ...draft, idNumber: value })}/></>}
            {editingSection === 'location' && <><Field label="Business address" multiline value={draft.address ?? ''} onChange={(value) => setDraft({ ...draft, address: value })}/><Field label="Market cluster" value={draft.marketCluster ?? ''} onChange={(value) => setDraft({ ...draft, marketCluster: value })}/><Field label="City" value={draft.city ?? ''} onChange={(value) => setDraft({ ...draft, city: value })}/><Field label="State" value={draft.state ?? ''} onChange={(value) => setDraft({ ...draft, state: value })}/><Field label="Settlement account number" value={draft.accountNumber ?? ''} onChange={(value) => setDraft({ ...draft, accountNumber: value })}/></>}
            {editingSection === 'products' && <><Field label="Product description" multiline value={draft.productDescription ?? ''} onChange={(value) => setDraft({ ...draft, productDescription: value })}/><Field label="Supply capacity" value={draft.capacity ?? ''} onChange={(value) => setDraft({ ...draft, capacity: value })}/></>}
            {editingSection === 'certifications' && <><Field label="Certifications (comma separated)" value={draft.certificationTypes ?? ''} onChange={(value) => setDraft({ ...draft, certificationTypes: value })}/><Field label="Registration numbers (JSON)" multiline value={draft.certificationRegistrationNumbers ?? '{}'} onChange={(value) => setDraft({ ...draft, certificationRegistrationNumbers: value })}/></>}
          </div>
          <DialogFooter><Button variant="outline" disabled={isSaving} onClick={() => setEditingSection(null)}>Cancel</Button><Button disabled={isSaving} onClick={() => void saveChanges()}>{isSaving ? 'Saving…' : 'Save changes'}</Button></DialogFooter>
        </DialogContent>
      </Dialog>
    </main>
  );
}
