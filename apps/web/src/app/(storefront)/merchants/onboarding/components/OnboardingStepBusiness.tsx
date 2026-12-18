'use client';

import React, { useState } from 'react';
import { UseFormReturn } from 'react-hook-form';
import { MerchantOnboardingData } from '../types';
import { OnboardingFileUpload } from './OnboardingFileUpload';
import { CheckCircle2, Clock, Loader2, Search, Store } from 'lucide-react';
import { API_MODE, fetchApi } from '@/lib/api';
import { Button } from '@/components/ui/button';

interface OnboardingStepBusinessProps {
  form: UseFormReturn<MerchantOnboardingData>;
  cacUploaded: boolean;
  onUploadCac: (file: File) => void;
  onRemoveCac: () => void;
  onLookupResolved: () => void;
  onLookupRequired: () => void;
  showManualInitially?: boolean;
}

export function OnboardingStepBusiness({
  form,
  cacUploaded,
  onUploadCac,
  onRemoveCac,
  onLookupResolved,
  onLookupRequired,
  showManualInitially = false,
}: OnboardingStepBusinessProps) {
  const { register, watch, setValue, setError, clearErrors, formState: { errors } } = form;
  const isProvisional = watch('isProvisional');
  const cacDocumentName = watch('cacDocumentName');
  const rcNumber = watch('rcNumber');
  const [isLookingUpCac, setIsLookingUpCac] = useState(false);
  const [lookupMessage, setLookupMessage] = useState<string | null>(null);
  const [existingBusiness, setExistingBusiness] = useState(false);
  const [allowManualEntry, setAllowManualEntry] = useState(showManualInitially);
  const [verifiedBusiness, setVerifiedBusiness] = useState<{ name: string; rcNumber: string; type?: string | null } | null>(null);

  const lookUpBusiness = async () => {
    const value = rcNumber?.trim();
    if (!value) {
      setError('rcNumber', { type: 'manual', message: 'Enter a CAC RC or business number to search.' });
      return;
    }
    setIsLookingUpCac(true);
    setLookupMessage(null);
    setExistingBusiness(false);
    setAllowManualEntry(false);
    setVerifiedBusiness(null);
    clearErrors('rcNumber');
    try {
      if (API_MODE === 'mock') {
        setLookupMessage('Continue by entering your business details manually.');
        setAllowManualEntry(true);
        onLookupResolved();
        return;
      }
      const availability = await fetchApi<{ exists: boolean; rcNumber: string }>(
        `/api/v1/merchant-onboarding/applications/rc-number/${encodeURIComponent(value)}/availability`,
      );
      if (availability.exists) {
        setExistingBusiness(true);
        return;
      }
      const result = await fetchApi<{ data?: { company_name?: string | null; rc_number?: string | null; company_type?: string | null; line_of_business?: string[] | null } }>('/api/v1/identity-verifications/cac', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ rc_number: value, type: /^BN[-\s]?/i.test(value) ? 'BN' : 'RC' }),
      });
      const business = result.data;
      if (!business?.company_name) {
        setLookupMessage('No business details were returned. Continue by entering the details manually.');
        setAllowManualEntry(true);
        onLookupResolved();
        return;
      }
      const resolvedBusinessType = business.company_type ?? business.line_of_business?.[0] ?? 'General Merchandise';
      setValue('businessName', business.company_name, { shouldValidate: true });
      setValue('rcNumber', business.rc_number ?? availability.rcNumber, { shouldValidate: true });
      setValue('isProvisional', false, { shouldValidate: true });
      setVerifiedBusiness({ name: business.company_name, rcNumber: business.rc_number ?? availability.rcNumber, type: resolvedBusinessType });
      setLookupMessage('Business details found and verified.');
      onLookupResolved();
    } catch {
      setLookupMessage('We could not retrieve business details. You can continue by entering the details manually.');
      setAllowManualEntry(true);
      onLookupResolved();
    } finally {
      setIsLookingUpCac(false);
    }
  };

  if (existingBusiness) {
    return (
      <div className="space-y-5 rounded-xl border border-warning-border bg-warning-bg p-5">
        <div>
          <h3 className="font-semibold text-warning-dark">A merchant with this business number already exists</h3>
          <p className="mt-1 text-sm text-text-muted">If this is your business, an email containing your login details has already been sent to you.</p>
        </div>
        <div className="flex flex-wrap gap-3">
          <Button type="button" onClick={() => { window.location.href = '/auth/login'; }}>Proceed to login</Button>
          <Button type="button" variant="outline" onClick={() => { setExistingBusiness(false); setValue('rcNumber', '', { shouldValidate: true }); }}>Onboard another merchant</Button>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div>
        <label className="block text-sm font-semibold text-text mb-2">CAC Registration Status <span className="text-error">*</span></label>
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <button type="button" onClick={() => { setValue('isProvisional', false); setAllowManualEntry(false); setVerifiedBusiness(null); onLookupRequired(); }} className={`p-3.5 rounded-xl border text-left flex items-start gap-3 transition-all ${!isProvisional ? 'border-brand-600 bg-brand-50/50 shadow-2xs' : 'border-border bg-surface-1 hover:bg-surface-2'}`}><div className={`w-5 h-5 rounded-full border-2 flex items-center justify-center shrink-0 mt-0.5 ${!isProvisional ? 'border-brand-600 bg-brand-600 text-white' : 'border-text-muted'}`}>{!isProvisional && <CheckCircle2 className="w-3.5 h-3.5" />}</div><div><p className="font-bold text-sm text-text">CAC Registered</p><p className="text-xs text-text-muted mt-0.5">I have an RC or BN certificate from CAC.</p></div></button>
          <button type="button" onClick={() => { setValue('isProvisional', true); setAllowManualEntry(true); setVerifiedBusiness(null); onLookupResolved(); }} className={`p-3.5 rounded-xl border text-left flex items-start gap-3 transition-all ${isProvisional ? 'border-amber-600 bg-amber-50/60 shadow-2xs' : 'border-border bg-surface-1 hover:bg-surface-2'}`}><div className={`w-5 h-5 rounded-full border-2 flex items-center justify-center shrink-0 mt-0.5 ${isProvisional ? 'border-amber-600 bg-amber-600 text-white' : 'border-text-muted'}`}>{isProvisional && <Clock className="w-3.5 h-3.5" />}</div><div><p className="font-bold text-sm text-amber-900">Provisional (60 Days)</p><p className="text-xs text-amber-800/80 mt-0.5">Join temporarily while completing CAC registration.</p></div></button>
        </div>
      </div>

      {!isProvisional && <div className="rounded-xl border border-border bg-surface-2 p-4">
        <label className="block text-sm font-semibold text-text mb-1.5">Input CAC RC / Business Number to get business details</label>
        <div className="flex flex-col gap-2 sm:flex-row">
          <div className="relative flex-1"><Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-text-muted" /><input {...register('rcNumber')} placeholder="e.g. RC-1234567 or BN-987654" className="h-11 w-full rounded-lg border border-border bg-surface pl-9 pr-3 text-sm outline-none focus:border-brand-500 focus:ring-1 focus:ring-brand-500" /></div>
          <Button type="button" onClick={() => void lookUpBusiness()} disabled={isLookingUpCac}>{isLookingUpCac ? <><Loader2 className="mr-2 h-4 w-4 animate-spin" /> Looking up…</> : 'Get details'}</Button>
        </div>
        {errors.rcNumber && <p className="text-error text-xs mt-1">{errors.rcNumber.message}</p>}
        {lookupMessage && <p className="mt-2 text-xs text-text-muted">{lookupMessage}</p>}
      </div>}

      {!isProvisional && verifiedBusiness && (
        <div className="rounded-xl border border-success-border bg-success-bg p-4">
          <p className="font-semibold text-success-dark">Verified business details</p>
          <dl className="mt-3 grid gap-2 text-sm sm:grid-cols-2"><div><dt className="text-text-muted">Business name</dt><dd className="font-medium">{verifiedBusiness.name}</dd></div><div><dt className="text-text-muted">CAC RC / BN</dt><dd className="font-medium">{verifiedBusiness.rcNumber}</dd></div>{verifiedBusiness.type && <div><dt className="text-text-muted">Business type</dt><dd className="font-medium">{verifiedBusiness.type}</dd></div>}</dl>
        </div>
      )}

      {allowManualEntry && <>
      <div>
        <label className="block text-sm font-semibold text-text mb-1.5">
          Registered Business / Brand Name <span className="text-error">*</span>
        </label>
        <div className="relative">
          <Store className="w-4 h-4 text-text-muted absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            {...register('businessName')}
            placeholder="e.g. Aba Leathercraft Artisans Ltd"
            className="w-full h-11 pl-10 pr-4 rounded-lg border border-border text-sm focus:border-brand-500 focus:ring-1 focus:ring-brand-500 outline-none"
          />
        </div>
        {errors.businessName && <p className="text-error text-xs mt-1">{errors.businessName.message}</p>}
      </div>
      </>}

      <div>
        <label className="block text-sm font-semibold text-text mb-1.5">
          Primary Business Category / Industry <span className="text-error">*</span>
        </label>
        <select
          {...register('businessType')}
          className="w-full h-11 px-3 rounded-lg border border-border bg-white text-sm focus:border-brand-500 focus:ring-1 focus:ring-brand-500 outline-none"
        >
          <option value="">Select industry category...</option>
          <option value="Footwear & Leather">Footwear &amp; Leather Crafts</option>
          <option value="Fashion & Apparel">Fashion &amp; Garment Manufacturing</option>
          <option value="Arts, Crafts & Woodwork">Arts, Crafts &amp; Woodwork</option>
          <option value="Food & Agro Products">Food &amp; Agro Products</option>
          <option value="Fabrics & Textiles">Fabrics &amp; Textiles</option>
          <option value="General Merchandise">General Merchandise</option>
        </select>
        {errors.businessType && <p className="text-error text-xs mt-1">{errors.businessType.message}</p>}
      </div>

      {!isProvisional ? (
        <div className="space-y-4 pt-2">
          <div>
            <label className="block text-sm font-semibold text-text mb-1.5">
              Evidence of Business Registration
            </label>
            <OnboardingFileUpload
              title="CAC Certificate or Status Report"
              subtitle="Upload proof of business registration (.pdf, .jpg, .png)"
              fileName={cacDocumentName || (cacUploaded ? 'cac_certificate.pdf' : null)}
              isUploaded={cacUploaded || Boolean(cacDocumentName)}
              accept=".pdf,.jpg,.jpeg,.png"
              onFileSelect={(file) => {
                setValue('cacDocumentName', file.name, { shouldValidate: true });
                onUploadCac(file);
              }}
              onRemove={() => {
                setValue('cacDocumentName', undefined, { shouldValidate: true });
                onRemoveCac();
              }}
            />
            {errors.cacDocumentName && (
              <p className="text-error text-xs mt-1">{errors.cacDocumentName.message}</p>
            )}
          </div>
        </div>
      ) : (
        <div className="rounded-xl border border-amber-300 bg-amber-50/80 p-4 flex items-start gap-3">
          <Clock className="w-5 h-5 text-amber-700 shrink-0 mt-0.5" />
          <div className="text-xs text-amber-900 space-y-1">
            <p className="font-bold">60-Day Provisional Registration Grace Period</p>
            <p className="leading-relaxed">
              No CAC certificate yet? You can sell temporarily as a Provisional Merchant for 60 days. To maintain store privileges after 60 days, you must complete your registration with CAC and upload your document.
            </p>
          </div>
        </div>
      )}
    </div>
  );
}
