'use client';

import React from 'react';
import { UseFormReturn } from 'react-hook-form';
import { MerchantOnboardingData } from '../types';
import { OnboardingFileUpload } from './OnboardingFileUpload';
import { Award } from 'lucide-react';

interface OnboardingStepCertificationsProps {
  form: UseFormReturn<MerchantOnboardingData>;
  certificationDocuments: Record<string, File>;
  onUploadCert: (certification: string, file: File) => void;
  onRemoveCert: (certification: string) => void;
}

export function OnboardingStepCertifications({
  form,
  certificationDocuments,
  onUploadCert,
  onRemoveCert,
}: OnboardingStepCertificationsProps) {
  const { register, watch, setValue, formState: { errors } } = form;
  const certificationTypes = watch('certificationTypes') ?? [];
  const certificationDocumentNames = watch('certificationDocumentNames') ?? {};
  const certificationRegistrationNumbers = watch('certificationRegistrationNumbers') ?? {};
  const certifications = [
    'None / Artisanal Guild',
    'NAFDAC (Regulated Goods)',
    'SON (Standards Organisation of Nigeria)',
    'NEPC (Nigerian Export Promotion Council)',
  ];
  const hasCert = certificationTypes.some((certification) => certification !== 'None / Artisanal Guild');

  const toggleCertification = (certification: string) => {
    if (certification === 'None / Artisanal Guild') {
      setValue('certificationTypes', ['None / Artisanal Guild'], { shouldValidate: true });
      return;
    }
    const selected = certificationTypes.filter((item) => item !== 'None / Artisanal Guild');
    const next = selected.includes(certification)
      ? selected.filter((item) => item !== certification)
      : [...selected, certification];
    setValue('certificationTypes', next.length ? next : ['None / Artisanal Guild'], { shouldValidate: true });
  };

  return (
    <div className="space-y-6">
      <div>
        <label className="block text-sm font-semibold text-text mb-1.5">
          Industry / Product Certification
        </label>
        <p className="mb-3 text-xs text-text-muted">Select every certification that applies. “None / Artisanal Guild” is used only when no regulatory certification applies.</p>
        <div className="grid gap-2 sm:grid-cols-2">
          {certifications.map((certification) => (
            <label key={certification} className="flex cursor-pointer items-center gap-2 rounded-lg border border-border bg-white p-3 text-sm hover:border-brand-300">
              <input
                type="checkbox"
                checked={certificationTypes.includes(certification)}
                onChange={() => toggleCertification(certification)}
                className="h-4 w-4 rounded border-border text-brand-600 focus:ring-brand-500"
              />
              <span>{certification}</span>
            </label>
          ))}
        </div>
        {errors.certificationTypes && <p className="text-error text-xs mt-1">{errors.certificationTypes.message}</p>}
      </div>

      {hasCert && (
        <div className="space-y-4 p-4 rounded-xl border border-brand-200 bg-brand-50/40">
          {certificationTypes.filter((certification) => certification !== 'None / Artisanal Guild').map((certification) => (
            <div key={certification} className="space-y-3 rounded-lg border border-brand-100 bg-white p-3">
              <div>
                <label className="mb-1.5 block text-sm font-semibold text-text">
                  {certification} registration number <span className="text-error">*</span>
                </label>
                <div className="relative">
                  <Award className="absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-text-muted" />
                  <input
                    value={certificationRegistrationNumbers[certification] ?? ''}
                    onChange={(event) => setValue(
                      'certificationRegistrationNumbers',
                      { ...certificationRegistrationNumbers, [certification]: event.target.value },
                      { shouldValidate: true },
                    )}
                    placeholder="Enter registration number"
                    className="h-11 w-full rounded-lg border border-border pl-10 pr-4 text-sm outline-none focus:border-brand-500 focus:ring-1 focus:ring-brand-500"
                  />
                </div>
              </div>
              <OnboardingFileUpload
                title={`Upload ${certification} document`}
                subtitle="Attach the valid certificate or registration document (.pdf, .jpg, .png)"
                fileName={certificationDocumentNames[certification] || certificationDocuments[certification]?.name || null}
                isUploaded={Boolean(certificationDocumentNames[certification] || certificationDocuments[certification])}
                accept=".pdf,.jpg,.jpeg,.png"
                onFileSelect={(file) => {
                  const names = form.getValues('certificationDocumentNames') ?? {};
                  form.setValue('certificationDocumentNames', { ...names, [certification]: file.name }, { shouldValidate: true });
                  onUploadCert(certification, file);
                }}
                onRemove={() => {
                  const names = { ...(form.getValues('certificationDocumentNames') ?? {}) };
                  delete names[certification];
                  form.setValue('certificationDocumentNames', names, { shouldValidate: true });
                  onRemoveCert(certification);
                }}
              />
            </div>
          ))}
          {typeof errors.certificationRegistrationNumbers?.message === 'string' && (
            <p className="text-error text-xs -mt-2">{errors.certificationRegistrationNumbers.message}</p>
          )}
          {errors.certificationDocumentName && (
            <p className="text-error text-xs -mt-2">{errors.certificationDocumentName.message}</p>
          )}
        </div>
      )}

      <div className="pt-2 border-t border-border space-y-4">
        <h4 className="text-xs font-bold text-text-muted uppercase tracking-wider">
          Operational Verification &amp; SLA Commitment
        </h4>

        {/* Supply Capacity Confirmation */}
        <label className="flex items-start gap-3 p-3.5 rounded-xl border border-border bg-surface-1 cursor-pointer hover:bg-surface-2 transition-colors">
          <input
            type="checkbox"
            {...register('confirmSupplyCapacity')}
            className="w-4 h-4 rounded border-border text-brand-600 focus:ring-brand-500 mt-1 cursor-pointer"
          />
          <div className="text-xs space-y-0.5">
            <p className="font-bold text-text">Supply Capacity Confirmation</p>
            <p className="text-text-muted leading-relaxed">
              I confirm that my workshop/store has the operational capacity to fulfill listed products reliably and within promised timelines.
            </p>
            {errors.confirmSupplyCapacity && (
              <p className="text-error font-medium">{errors.confirmSupplyCapacity.message}</p>
            )}
          </div>
        </label>

        {/* Fulfillment SLA Agreement */}
        <label className="flex items-start gap-3 p-3.5 rounded-xl border border-border bg-surface-1 cursor-pointer hover:bg-surface-2 transition-colors">
          <input
            type="checkbox"
            {...register('agreeToFulfillmentSla')}
            className="w-4 h-4 rounded border-border text-brand-600 focus:ring-brand-500 mt-1 cursor-pointer"
          />
          <div className="text-xs space-y-0.5">
            <p className="font-bold text-text">Fulfillment &amp; Dispatch Standards Agreement</p>
            <p className="text-text-muted leading-relaxed">
              I agree to dispatch orders within 24–48 hours and strictly adhere to Naijahands buyer protection, packaging, and delivery guidelines.
            </p>
            {errors.agreeToFulfillmentSla && (
              <p className="text-error font-medium">{errors.agreeToFulfillmentSla.message}</p>
            )}
          </div>
        </label>
      </div>
    </div>
  );
}
