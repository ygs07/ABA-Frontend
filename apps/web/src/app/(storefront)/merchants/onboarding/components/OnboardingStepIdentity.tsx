'use client';

import React, { useState } from 'react';
import { UseFormReturn } from 'react-hook-form';
import { IDENTITY_DOCUMENT_NUMBER_DETAILS, IDENTITY_DOCUMENT_TYPES, MerchantOnboardingData } from '../types';
import { OnboardingFileUpload } from './OnboardingFileUpload';
import { User, Phone, Mail, ShieldCheck, Loader2, Search } from 'lucide-react';
import { API_MODE, fetchApi } from '@/lib/api';
import { Button } from '@/components/ui/button';

interface OnboardingStepIdentityProps {
  form: UseFormReturn<MerchantOnboardingData>;
  idUploaded: boolean;
  onUploadId: (file: File) => void;
  onRemoveId: () => void;
}

export function OnboardingStepIdentity({
  form,
  idUploaded,
  onUploadId,
  onRemoveId,
}: OnboardingStepIdentityProps) {
  const { register, watch, setValue, setError, clearErrors, formState: { errors } } = form;
  const identityDocumentType = watch('idType');
  const identityNumberDetails = IDENTITY_DOCUMENT_NUMBER_DETAILS[identityDocumentType];
  const [ninLookupValue, setNinLookupValue] = useState(identityDocumentType === 'nin' ? watch('idNumber') : '');
  const [isLookingUpNin, setIsLookingUpNin] = useState(false);
  const [ninLookupMessage, setNinLookupMessage] = useState<string | null>(null);
  const [ninVerified, setNinVerified] = useState(false);

  const lookUpNin = async () => {
    const nin = ninLookupValue.trim();
    if (!/^\d{11}$/.test(nin)) {
      setError('idNumber', { type: 'manual', message: 'Enter a valid 11-digit NIN to look up.' });
      return;
    }
    setIsLookingUpNin(true);
    setNinLookupMessage(null);
    setNinVerified(false);
    clearErrors('idNumber');
    try {
      if (API_MODE === 'mock') {
        setNinLookupMessage('NIN lookup is unavailable in mock mode. Complete the fields manually.');
        return;
      }
      const result = await fetchApi<{ identity?: { first_name?: string | null; middle_name?: string | null; last_name?: string | null; phone_1?: string | null; residence_address_line_1?: string | null } }>('/api/v1/identity-verifications/nin', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ nin }),
      });
      const identity = result.identity;
      const ownerName = [identity?.first_name, identity?.middle_name, identity?.last_name].filter(Boolean).join(' ');
      if (!ownerName) {
        setNinLookupMessage('No owner details were returned. Complete the fields manually.');
        return;
      }
      setValue('idType', 'nin', { shouldValidate: true });
      setValue('idNumber', nin, { shouldValidate: true });
      setValue('ownerName', ownerName, { shouldValidate: true });
      if (identity?.phone_1) {
        setValue('contactPhoneNumber', identity.phone_1, { shouldValidate: true });
        setValue('whatsappPhoneNumber', identity.phone_1, { shouldValidate: true });
      }
      if (identity?.residence_address_line_1) setValue('address', identity.residence_address_line_1, { shouldValidate: true });
      setNinVerified(true);
      setNinLookupMessage('NIN verified. Owner details have been pre-filled; add the business email and upload the required identity document.');
    } catch {
      setNinLookupMessage('We could not verify this NIN. Complete the fields manually or try again later.');
    } finally {
      setIsLookingUpNin(false);
    }
  };

  return (
    <div className="space-y-5">
      <div className="rounded-xl border border-border bg-surface-2 p-4">
        <label className="block text-sm font-semibold text-text mb-1.5">NIN lookup</label>
        <div className="flex flex-col gap-2 sm:flex-row">
          <div className="relative flex-1"><Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-text-muted" /><input value={ninLookupValue} onChange={(event) => setNinLookupValue(event.target.value.replace(/\D/g, '').slice(0, 11))} inputMode="numeric" placeholder="Enter 11-digit NIN" className="h-11 w-full rounded-lg border border-border bg-surface pl-9 pr-3 text-sm outline-none focus:border-brand-500 focus:ring-1 focus:ring-brand-500" /></div>
          <Button type="button" onClick={() => void lookUpNin()} disabled={isLookingUpNin}>{isLookingUpNin ? <><Loader2 className="mr-2 h-4 w-4 animate-spin" /> Looking up…</> : 'Verify NIN'}</Button>
        </div>
        {ninLookupMessage && <p className={`mt-2 text-xs ${ninVerified ? 'text-success-dark' : 'text-text-muted'}`}>{ninLookupMessage}</p>}
      </div>
      <div>
        <label className="block text-sm font-semibold text-text mb-1.5">
          Owner / Authorised Representative Full Name <span className="text-error">*</span>
        </label>
        <div className="relative">
          <User className="w-4 h-4 text-text-muted absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            {...register('ownerName')}
            placeholder="e.g. Emeka Christopher Nwosu"
            className="w-full h-11 pl-10 pr-4 rounded-lg border border-border text-sm focus:border-brand-500 focus:ring-1 focus:ring-brand-500 outline-none"
          />
        </div>
        {errors.ownerName && <p className="text-error text-xs mt-1">{errors.ownerName.message}</p>}
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <div>
          <label className="block text-sm font-semibold text-text mb-1.5">
            Contact Phone Number <span className="text-error">*</span>
          </label>
          <div className="relative">
            <Phone className="w-4 h-4 text-text-muted absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="tel"
              autoComplete="tel"
              {...register('contactPhoneNumber')}
              placeholder="e.g. +2348031234567"
              className="w-full h-11 pl-10 pr-4 rounded-lg border border-border text-sm focus:border-brand-500 focus:ring-1 focus:ring-brand-500 outline-none"
            />
          </div>
          {errors.contactPhoneNumber && <p className="text-error text-xs mt-1">{errors.contactPhoneNumber.message}</p>}
        </div>

        <div>
          <label className="block text-sm font-semibold text-text mb-1.5">
            WhatsApp Phone Number <span className="text-error">*</span>
          </label>
          <div className="relative">
            <Phone className="w-4 h-4 text-text-muted absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="tel"
              autoComplete="tel"
              {...register('whatsappPhoneNumber')}
              placeholder="e.g. +2348031234567"
              className="w-full h-11 pl-10 pr-4 rounded-lg border border-border text-sm focus:border-brand-500 focus:ring-1 focus:ring-brand-500 outline-none"
            />
          </div>
          {errors.whatsappPhoneNumber && <p className="text-error text-xs mt-1">{errors.whatsappPhoneNumber.message}</p>}
        </div>
      </div>

      <div>
        <label className="block text-sm font-semibold text-text mb-1.5">
          Business Email <span className="text-error">*</span>
        </label>
        <div className="relative">
          <Mail className="w-4 h-4 text-text-muted absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="email"
            autoComplete="email"
            {...register('email')}
            placeholder="e.g. emeka@abaleather.com"
            className="w-full h-11 pl-10 pr-4 rounded-lg border border-border text-sm focus:border-brand-500 focus:ring-1 focus:ring-brand-500 outline-none"
          />
        </div>
        {errors.email && <p className="text-error text-xs mt-1">{errors.email.message}</p>}
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <div>
          <label className="block text-sm font-semibold text-text mb-1.5">
            Identity Document Type <span className="text-error">*</span>
          </label>
          <select
            {...register('idType')}
            className="w-full h-11 px-3 rounded-lg border border-border bg-white text-sm focus:border-brand-500 focus:ring-1 focus:ring-brand-500 outline-none"
          >
            {IDENTITY_DOCUMENT_TYPES.map((type) => (
              <option key={type} value={type}>{IDENTITY_DOCUMENT_NUMBER_DETAILS[type].label}</option>
            ))}
          </select>
          {errors.idType && <p className="text-error text-xs mt-1">{errors.idType.message}</p>}
        </div>

        {identityDocumentType !== 'nin' ? <div>
          <label className="block text-sm font-semibold text-text mb-1.5">
            {identityNumberDetails.inputLabel} <span className="text-error">*</span>
          </label>
          <div className="relative">
            <ShieldCheck className="w-4 h-4 text-text-muted absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              {...register('idNumber')}
              placeholder={identityNumberDetails.placeholder}
              maxLength={identityNumberDetails.maxLength}
              className="w-full h-11 pl-10 pr-4 rounded-lg border border-border text-sm focus:border-brand-500 focus:ring-1 focus:ring-brand-500 outline-none"
            />
          </div>
          <p className="text-text-muted text-xs mt-1">{identityNumberDetails.description}</p>
          {errors.idNumber && <p className="text-error text-xs mt-1">{errors.idNumber.message}</p>}
        </div> : <div className="rounded-lg border border-success-border bg-success-bg px-3 py-2 text-sm text-success-dark">National Identity Number (NIN): {watch('idNumber') || 'Use the NIN lookup above'}</div>}
      </div>

      <OnboardingFileUpload
        title="Upload Identification Document"
        subtitle="Upload clear photo or PDF of government ID / NIN slip"
        fileName={form.watch('idDocumentName') || (idUploaded ? 'owner_id_card.jpg' : null)}
        isUploaded={idUploaded || Boolean(form.watch('idDocumentName'))}
        accept=".pdf,.jpg,.jpeg,.png"
        onFileSelect={(file) => {
          form.setValue('idDocumentName', file.name, { shouldValidate: true });
          onUploadId(file);
        }}
        onRemove={() => {
          form.setValue('idDocumentName', '', { shouldValidate: true });
          onRemoveId();
        }}
      />
      {errors.idDocumentName && (
        <p className="text-error text-xs -mt-3">{errors.idDocumentName.message}</p>
      )}
    </div>
  );
}
