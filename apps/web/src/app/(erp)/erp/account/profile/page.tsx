'use client';
import { useEffect, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { updateProfileSchema, UpdateProfileInput } from '@/features/auth/schemas';
import { updateProfile } from '@/features/auth/api/profile.api';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import { toast } from 'sonner';
import { useAuthStore } from '@/features/auth/store';
import { fetchApi } from '@/lib/api';

type OnboardingMedia = {
  id: number;
  url: string;
  original_name: string;
  mediable_type?: string;
};

type MerchantOnboardingApplication = {
  business_name: string;
  business_type: string;
  is_provisional: boolean;
  rc_number?: string | null;
  owner_name: string;
  email: string;
  contact_phone_number?: string | null;
  whatsapp_phone_number?: string | null;
  id_type: string | number;
  id_number: string;
  address: string;
  city: string;
  state: string;
  bank_name: string;
  bank_code?: string | null;
  account_number: string;
  bank_account_name?: string | null;
  bank_account_verified_at?: string | null;
  product_description: string;
  capacity: string;
  sample_photos_count: number;
  certifications?: string[];
  certification_registration_numbers?: Record<string, string>;
  confirm_supply_capacity: boolean;
  agree_to_fulfillment_sla: boolean;
  status: number;
  media?: OnboardingMedia[];
};

function SubmittedInfoSection({ title, values }: { title: string; values: Array<[string, string | number | boolean | null | undefined]> }) {
  return (
    <section className="rounded-xl border border-border bg-surface p-5">
      <h2 className="text-base font-semibold text-text">{title}</h2>
      <dl className="mt-4 grid gap-x-8 gap-y-4 sm:grid-cols-2">
        {values.map(([label, value]) => (
          <div key={label}>
            <dt className="text-xs font-medium uppercase tracking-wide text-text-muted">{label}</dt>
            <dd className="mt-1 break-words text-sm font-medium text-text">
              {typeof value === 'boolean' ? (value ? 'Yes' : 'No') : value || 'Not provided'}
            </dd>
          </div>
        ))}
      </dl>
    </section>
  );
}

export default function ProfilePage() {
  const [isLoading, setIsLoading] = useState(false);
  const { user, updateUser } = useAuthStore();
  const isMerchant = user?.userType === 'Merchant' || user?.roles.includes('Merchant');
  const { data: onboarding, isLoading: isLoadingOnboarding } = useQuery({
    queryKey: ['merchant-onboarding-profile'],
    queryFn: () => fetchApi<MerchantOnboardingApplication>('/api/v1/merchant-onboarding/applications/me'),
    enabled: isMerchant,
  });

  const { register, handleSubmit, formState: { errors, isDirty }, reset } = useForm<UpdateProfileInput>({
    resolver: zodResolver(updateProfileSchema) as any,
    defaultValues: {
      name: user?.name ?? '',
      username: user?.username ?? '',
      email: user?.email ?? '',
      phone: user?.phone ?? '',
    },
  });

  useEffect(() => {
    if (!user) return;
    reset({
      name: user.name,
      username: user.username ?? '',
      email: user.email,
      phone: user.phone ?? '',
    });
  }, [reset, user]);

  const onSubmit = async (data: UpdateProfileInput) => {
    setIsLoading(true);
    try {
      const updatedUser = await updateProfile(data);
      updateUser(updatedUser);
      toast.success('Profile updated successfully');
    } catch (err: any) {
      toast.error(err.message || 'Failed to update profile');
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="space-y-8">
      <div className="max-w-2xl">
        {/* Profile form */}
          <form onSubmit={handleSubmit(onSubmit)} className="space-y-6">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <Input
                label="Full name"
                {...register('name')}
                error={errors.name?.message}
              />
              <Input
                label="Phone number"
                type="phone"
                {...register('phone')}
                error={errors.phone?.message}
              />
              <Input
                label="Username"
                autoComplete="username"
                {...register('username')}
                error={errors.username?.message}
                helperText="Used to sign in. Lowercase letters, numbers, dots, underscores, and hyphens only."
              />
              <div className="sm:col-span-2">
                <Input
                  label="Email address"
                  type="email"
                  {...register('email')}
                  error={errors.email?.message}
                  helperText="Your email address cannot be changed here."
                  readOnly
                  className="bg-surface-2 text-text-muted"
                />
              </div>
            </div>

            <div className="pt-4 flex justify-end">
              <Button type="submit" disabled={!isDirty || isLoading}>
                {isLoading ? 'Saving...' : 'Save changes'}
              </Button>
            </div>
          </form>
      </div>

      {isMerchant && (
        <section className="max-w-4xl space-y-5 border-t border-border pt-8">
          <div>
            <h2 className="text-xl font-semibold text-text">Submitted business details</h2>
            <p className="mt-1 text-sm text-text-muted">These are the details submitted during onboarding. They are retained as a read-only record after approval.</p>
          </div>

          {isLoadingOnboarding ? (
            <p className="rounded-xl border border-border bg-surface p-5 text-sm text-text-muted">Loading submitted business details…</p>
          ) : !onboarding ? (
            <p className="rounded-xl border border-border bg-surface p-5 text-sm text-text-muted">Your onboarding details are not available.</p>
          ) : (
            <div className="space-y-5">
              <SubmittedInfoSection title="Business" values={[
                ['Business name', onboarding.business_name],
                ['Business type', onboarding.business_type],
                ['Registration type', onboarding.is_provisional ? 'Provisional' : 'Registered'],
                ['RC / registration number', onboarding.rc_number],
              ]} />
              <SubmittedInfoSection title="Owner & identity" values={[
                ['Owner name', onboarding.owner_name],
                ['Email', onboarding.email],
                ['Contact phone', onboarding.contact_phone_number],
                ['WhatsApp phone', onboarding.whatsapp_phone_number],
                ['Identity document type', onboarding.id_type],
                ['Identity document number', onboarding.id_number],
              ]} />
              <SubmittedInfoSection title="Location & settlement" values={[
                ['Business address', onboarding.address],
                ['City', onboarding.city],
                ['State', onboarding.state],
                ['Settlement bank', onboarding.bank_name],
                ['Account number', onboarding.account_number],
                ['Account name', onboarding.bank_account_name],
                ['Bank verification', onboarding.bank_account_verified_at ? 'Verified' : 'Pending'],
              ]} />
              <SubmittedInfoSection title="Products, certifications & SLA" values={[
                ['Products / services', onboarding.product_description],
                ['Monthly capacity', onboarding.capacity],
                ['Sample product photos', onboarding.sample_photos_count],
                ['Certifications', onboarding.certifications?.join(', ')],
                ['Supply capacity confirmed', onboarding.confirm_supply_capacity],
                ['Fulfilment SLA accepted', onboarding.agree_to_fulfillment_sla],
              ]} />

              {onboarding.certifications?.length ? (
                <section className="rounded-xl border border-border bg-surface p-5">
                  <h2 className="text-base font-semibold text-text">Certification registration numbers</h2>
                  <dl className="mt-4 grid gap-x-8 gap-y-4 sm:grid-cols-2">
                    {onboarding.certifications.map((certification) => (
                      <div key={certification}>
                        <dt className="text-xs font-medium uppercase tracking-wide text-text-muted">{certification}</dt>
                        <dd className="mt-1 text-sm font-medium text-text">{onboarding.certification_registration_numbers?.[certification] || 'Not provided'}</dd>
                      </div>
                    ))}
                  </dl>
                </section>
              ) : null}

              <section className="rounded-xl border border-border bg-surface p-5">
                <h2 className="text-base font-semibold text-text">Submitted documents &amp; images</h2>
                {onboarding.media?.length ? (
                  <div className="mt-4 grid gap-3 sm:grid-cols-2">
                    {onboarding.media.map((file) => (
                      <a key={file.id} href={file.url} target="_blank" rel="noreferrer" className="truncate rounded-lg border border-border px-3 py-2 text-sm font-medium text-brand-700 hover:bg-brand-50">
                        {file.original_name}
                      </a>
                    ))}
                  </div>
                ) : <p className="mt-3 text-sm text-text-muted">No documents or images are available.</p>}
              </section>
            </div>
          )}
        </section>
      )}
    </div>
  );
}
