'use client';

import { ChangeEvent, useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Building2, CheckCircle2, ImagePlus, Loader2 } from 'lucide-react';
import { PageHeader } from '@/components/patterns/PageHeader';
import { Button } from '@/components/ui/button';
import { fetchApi } from '@/lib/api';
import { toast } from 'sonner';

type MerchantProfile = {
  id: number;
  business_name: string;
  avatar: { id: number; url: string; original_name: string } | null;
  banner: { id: number; url: string; original_name: string } | null;
};

type MediaScope = 'merchant_avatar' | 'merchant_banner';

type MerchantBankAccount = {
  id: number;
  bank_name: string;
  account_number: string;
  account_name: string | null;
  settlement_frequency: number;
  is_verified: boolean;
  status: number;
};

const settlementFrequencyLabels: Record<number, string> = {
  1: 'Daily',
  2: 'Weekly',
  3: 'Monthly',
  4: 'On request',
};

export default function MerchantStorefrontProfilePage() {
  const queryClient = useQueryClient();
  const { data: merchant, isLoading } = useQuery({
    queryKey: ['merchant-storefront-profile'],
    queryFn: () => fetchApi<MerchantProfile>('/api/v1/merchants/me'),
  });
  const { data: bankAccountsResponse, isLoading: isLoadingBankAccounts } = useQuery({
    queryKey: ['merchant-bank-accounts'],
    queryFn: () => fetchApi<{ data: MerchantBankAccount[] }>('/api/v1/merchant-bank-accounts?limit=100'),
  });
  const bankAccounts = bankAccountsResponse?.data ?? [];
  const [logo, setLogo] = useState<File | null>(null);
  const [banner, setBanner] = useState<File | null>(null);
  const [isSaving, setIsSaving] = useState(false);

  const upload = async (scope: MediaScope, file: File) => {
    const formData = new FormData();
    formData.append('scope', scope);
    formData.append('file', file);
    await fetchApi('/api/v1/merchants/me/storefront-media', { method: 'POST', body: formData });
  };

  const save = async () => {
    if (!logo && !banner) return toast.message('Choose a logo or banner image first.');
    setIsSaving(true);
    try {
      await Promise.all([
        logo ? upload('merchant_avatar', logo) : Promise.resolve(),
        banner ? upload('merchant_banner', banner) : Promise.resolve(),
      ]);
      setLogo(null);
      setBanner(null);
      await queryClient.invalidateQueries({ queryKey: ['merchant-storefront-profile'] });
      toast.success('Storefront media updated.');
    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'Unable to update storefront media.');
    } finally {
      setIsSaving(false);
    }
  };

  const chooseFile = (setter: (file: File | null) => void) => (event: ChangeEvent<HTMLInputElement>) => {
    setter(event.target.files?.[0] ?? null);
  };

  if (isLoading) return <div className="flex justify-center p-12"><Loader2 className="h-6 w-6 animate-spin text-brand-600" /></div>;

  return <div className="mx-auto max-w-5xl space-y-6 pb-20">
    <PageHeader title="Storefront Profile" description="Update the logo and banner displayed on your public storefront." />
    <div className="rounded-xl border border-border bg-surface p-6">
      <h2 className="text-lg font-semibold">{merchant?.business_name}</h2>
      <p className="mt-1 text-sm text-text-muted">PNG, JPEG, or WebP images up to 10 MB. Replacing an image removes the previous file from storage.</p>
      <div className="mt-6 grid gap-6 md:grid-cols-[180px_1fr]">
        <label className="block"><span className="mb-2 block text-sm font-medium">Store logo</span><div className="flex aspect-square w-44 items-center justify-center overflow-hidden rounded-xl border border-dashed border-border bg-surface-2">{logo || merchant?.avatar ? <img src={logo ? URL.createObjectURL(logo) : merchant!.avatar!.url} alt="Store logo" className="h-full w-full object-cover" /> : <ImagePlus className="h-7 w-7 text-text-muted" />}</div><input type="file" accept="image/png,image/jpeg,image/webp" className="mt-3 block w-full text-sm" onChange={chooseFile(setLogo)} /></label>
        <label className="block"><span className="mb-2 block text-sm font-medium">Storefront banner</span><div className="flex aspect-[3/1] w-full items-center justify-center overflow-hidden rounded-xl border border-dashed border-border bg-surface-2">{banner || merchant?.banner ? <img src={banner ? URL.createObjectURL(banner) : merchant!.banner!.url} alt="Storefront banner" className="h-full w-full object-cover" /> : <ImagePlus className="h-7 w-7 text-text-muted" />}</div><input type="file" accept="image/png,image/jpeg,image/webp" className="mt-3 block w-full text-sm" onChange={chooseFile(setBanner)} /></label>
      </div>
      <div className="mt-6 border-t border-border pt-5"><Button onClick={() => void save()} disabled={isSaving}>{isSaving ? 'Saving…' : 'Save storefront media'}</Button></div>
    </div>

    <section className="rounded-xl border border-border bg-surface p-6">
      <div className="flex items-start gap-3">
        <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-brand-50 text-brand-700"><Building2 className="h-5 w-5" /></div>
        <div>
          <h2 className="text-lg font-semibold">Settlement bank accounts</h2>
          <p className="mt-1 text-sm text-text-muted">These verified account details are used for merchant settlements.</p>
        </div>
      </div>

      {isLoadingBankAccounts ? (
        <div className="flex justify-center py-8"><Loader2 className="h-5 w-5 animate-spin text-brand-600" /></div>
      ) : bankAccounts.length === 0 ? (
        <p className="mt-5 rounded-lg bg-surface-2 p-4 text-sm text-text-muted">No settlement bank account has been added yet.</p>
      ) : (
        <div className="mt-5 grid gap-4 md:grid-cols-2">
          {bankAccounts.map((account) => (
            <div key={account.id} className="rounded-lg border border-border p-4">
              <div className="flex items-start justify-between gap-3">
                <div>
                  <p className="font-medium text-text">{account.bank_name}</p>
                  <p className="mt-1 font-mono text-sm text-text-muted">{account.account_number}</p>
                </div>
                <span className={`inline-flex items-center gap-1 rounded-full px-2 py-1 text-xs font-medium ${account.is_verified ? 'bg-success-bg text-success' : 'bg-warning-bg text-warning-dark'}`}>
                  {account.is_verified && <CheckCircle2 className="h-3.5 w-3.5" />}
                  {account.is_verified ? 'Verified' : 'Pending verification'}
                </span>
              </div>
              <dl className="mt-4 grid grid-cols-2 gap-3 text-sm">
                <div><dt className="text-xs text-text-muted">Account name</dt><dd className="mt-1 font-medium">{account.account_name || 'Pending verification'}</dd></div>
                <div><dt className="text-xs text-text-muted">Settlement</dt><dd className="mt-1 font-medium">{settlementFrequencyLabels[account.settlement_frequency] ?? '—'}</dd></div>
              </dl>
            </div>
          ))}
        </div>
      )}
    </section>
  </div>;
}
