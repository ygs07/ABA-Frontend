'use client';

import React, { Suspense, useEffect, useRef, useState } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { ArrowLeft, ArrowRight, Loader2, Store } from 'lucide-react';
import { Button } from '@/components/ui/button';
import {
  merchantOnboardingSchema,
  MerchantOnboardingData,
  ONBOARDING_STEPS,
  normalizeNigerianPhone,
  IDENTITY_DOCUMENT_TYPES,
} from './types';
import { OnboardingStepBusiness } from './components/OnboardingStepBusiness';
import { OnboardingStepIdentity } from './components/OnboardingStepIdentity';
import { OnboardingStepLocation } from './components/OnboardingStepLocation';
import { OnboardingStepProducts } from './components/OnboardingStepProducts';
import { OnboardingStepCertifications } from './components/OnboardingStepCertifications';
import { OnboardingSuccess } from './components/OnboardingSuccess';
import { API_MODE, ApiError, fetchApi } from '@/lib/api';
import { useAuthStore } from '@/features/auth/store';

const ONBOARDING_STORAGE_KEY = 'aba_merchant_onboarding_state';

interface SavedOnboardingState {
  currentStep?: number;
  values?: Partial<MerchantOnboardingData>;
}

interface OnboardingApplicationResponse {
  business_name: string;
  business_type: string;
  is_provisional: boolean;
  rc_number?: string | null;
  owner_name: string;
  contact_phone_number?: string;
  whatsapp_phone_number?: string;
  /** Legacy response field retained for applicants created before the contact split. */
  phone?: string;
  email: string;
  id_type: string;
  id_number: string;
  address: string;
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
  certification_type?: string;
  certification_number?: string | null;
  certification_registration_numbers?: Record<string, string>;
  confirm_supply_capacity: boolean;
  agree_to_fulfillment_sla: boolean;
}

interface OnboardingSubmissionResponse {
  credentials?: {
    username: string;
    temporaryPassword: string;
  };
}

function normalizeIdentityDocumentType(value: string | undefined): MerchantOnboardingData['idType'] {
  return IDENTITY_DOCUMENT_TYPES.includes(value as MerchantOnboardingData['idType'])
    ? (value as MerchantOnboardingData['idType'])
    : 'nin';
}

const DEFAULT_VALUES: MerchantOnboardingData = {
  businessName: '',
  businessType: '',
  isProvisional: false,
  rcNumber: '',
  cacDocumentName: undefined,
  ownerName: '',
  contactPhoneNumber: '',
  whatsappPhoneNumber: '',
  email: '',
  idType: 'nin',
  idNumber: '',
  idDocumentName: '',
  address: '',
  city: '',
  state: '',
  bankName: '',
  bankCode: '',
  accountNumber: '',
  bankAccountName: '',
  productDescription: '',
  capacity: '',
  samplePhotosCount: 0,
  certificationTypes: ['None / Artisanal Guild'],
  certificationNumber: '',
  certificationRegistrationNumbers: {},
  certificationDocumentName: undefined,
  certificationDocumentNames: {},
  confirmSupplyCapacity: false,
  agreeToFulfillmentSla: false,
};

function MerchantOnboardingContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const user = useAuthStore((state) => state.user);
  const activeRole = useAuthStore((state) => state.activeRole);
  const isMerchantApplicant = user?.userType === 'Merchant' || activeRole === 'Merchant';
  const isEditingApplication = searchParams.get('edit') === 'true' && isMerchantApplicant;
  const hasRestoredRef = useRef(false);
  const requestedStep = Number(searchParams.get('step'));
  const initialStep = Number.isInteger(requestedStep) && requestedStep >= 0 && requestedStep < ONBOARDING_STEPS.length
    ? requestedStep
    : 0;
  const [currentStep, setCurrentStep] = useState(initialStep);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isSuccess, setIsSuccess] = useState(false);
  const [submissionError, setSubmissionError] = useState<string | null>(null);
  const [businessLookupResolved, setBusinessLookupResolved] = useState(isEditingApplication);
  const [credentials, setCredentials] = useState<OnboardingSubmissionResponse['credentials']>();

  const [cacUploaded, setCacUploaded] = useState(false);
  const [idUploaded, setIdUploaded] = useState(false);
  const [certUploaded, setCertUploaded] = useState(false);
  const [photosCount, setPhotosCount] = useState(0);
  const [cacDocument, setCacDocument] = useState<File | null>(null);
  const [identityDocument, setIdentityDocument] = useState<File | null>(null);
  const [certificationDocuments, setCertificationDocuments] = useState<Record<string, File>>({});
  const [samplePhotos, setSamplePhotos] = useState<File[]>([]);

  const form = useForm<MerchantOnboardingData>({
    resolver: zodResolver(merchantOnboardingSchema),
    mode: 'onTouched',
    defaultValues: DEFAULT_VALUES,
  });

  useEffect(() => {
    if (isEditingApplication) setCurrentStep(initialStep);
  }, [initialStep, isEditingApplication]);

  useEffect(() => {
    if (isEditingApplication || hasRestoredRef.current) return;
    hasRestoredRef.current = true;
    try {
      const raw = window.localStorage.getItem(ONBOARDING_STORAGE_KEY);
      if (!raw) return;
      const saved = JSON.parse(raw) as SavedOnboardingState;
      if (saved.values) {
        const legacyValues = saved.values as Partial<MerchantOnboardingData> & {
          phone?: string;
          ninNumber?: string;
        };
        form.reset({
          ...DEFAULT_VALUES,
          ...legacyValues,
          contactPhoneNumber: legacyValues.contactPhoneNumber ?? legacyValues.phone ?? '',
          whatsappPhoneNumber: legacyValues.whatsappPhoneNumber ?? legacyValues.contactPhoneNumber ?? legacyValues.phone ?? '',
          idType: normalizeIdentityDocumentType(legacyValues.idType),
          idNumber: legacyValues.idNumber ?? legacyValues.ninNumber ?? '',
          // File objects cannot be persisted across reloads, so require re-attaching files
          cacDocumentName: undefined,
          idDocumentName: '',
          certificationDocumentName: undefined,
          samplePhotosCount: 0,
        });
      }
      if (
        typeof saved.currentStep === 'number' &&
        saved.currentStep >= 0 &&
        saved.currentStep < ONBOARDING_STEPS.length
      ) {
        setCurrentStep(saved.currentStep);
      }
    } catch {
      // Ignore invalid persisted state
    }
  }, [form, isEditingApplication]);

  useEffect(() => {
    if (isEditingApplication || isSuccess) return;
    const persistState = (values: Partial<MerchantOnboardingData>, stepIndex: number) => {
      try {
        const serializableValues: Partial<MerchantOnboardingData> = {
          ...values,
          cacDocumentName: undefined,
          idDocumentName: undefined,
          certificationDocumentName: undefined,
          samplePhotosCount: 0,
        };
        window.localStorage.setItem(
          ONBOARDING_STORAGE_KEY,
          JSON.stringify({ currentStep: stepIndex, values: serializableValues }),
        );
      } catch {
        // Ignore storage quota / private mode errors
      }
    };

    persistState(form.getValues(), currentStep);
    const subscription = form.watch((values) => {
      persistState(values as Partial<MerchantOnboardingData>, currentStep);
    });
    return () => subscription.unsubscribe();
  }, [currentStep, form, isEditingApplication, isSuccess]);

  useEffect(() => {
    if (!isEditingApplication || API_MODE === 'mock') return;
    void fetchApi<OnboardingApplicationResponse>('/api/v1/merchant-onboarding/applications/me').then((application) => {
      form.reset({
        businessName: application.business_name, businessType: application.business_type, isProvisional: application.is_provisional,
        rcNumber: application.rc_number ?? '', ownerName: application.owner_name,
        contactPhoneNumber: application.contact_phone_number ?? application.phone,
        whatsappPhoneNumber: application.whatsapp_phone_number ?? application.contact_phone_number ?? application.phone,
        email: application.email,
        idType: normalizeIdentityDocumentType(application.id_type), idNumber: application.id_number, address: application.address,
        city: application.city, state: application.state, bankName: application.bank_name, bankCode: application.bank_code ?? '', accountNumber: application.account_number, bankAccountName: application.bank_account_name ?? '',
        productDescription: application.product_description, capacity: application.capacity, samplePhotosCount: application.sample_photos_count,
        certificationTypes: application.certifications?.length ? application.certifications : [application.certification_type], certificationNumber: application.certification_number ?? '', certificationRegistrationNumbers: application.certification_registration_numbers ?? {},
        confirmSupplyCapacity: application.confirm_supply_capacity, agreeToFulfillmentSla: application.agree_to_fulfillment_sla,
      });
      setPhotosCount(application.sample_photos_count);
    }).catch((error) => setSubmissionError(error instanceof Error ? error.message : 'Unable to load your application.'));
  }, [form, isEditingApplication]);

  const onSubmit = async (values: MerchantOnboardingData) => {
    setIsSubmitting(true);
    setSubmissionError(null);
    try {
      if (API_MODE !== 'mock') {
        const normalizedValues: MerchantOnboardingData = {
          ...values,
          contactPhoneNumber: normalizeNigerianPhone(values.contactPhoneNumber),
          whatsappPhoneNumber: normalizeNigerianPhone(values.whatsappPhoneNumber),
        };
        const payload = new FormData();
        Object.entries(normalizedValues).forEach(([key, value]) => {
          if (value !== undefined && value !== null) payload.append(key, String(value));
        });
        payload.set('certificationTypes', JSON.stringify(normalizedValues.certificationTypes));
        payload.set('certificationRegistrationNumbers', JSON.stringify(normalizedValues.certificationRegistrationNumbers));
        if (cacDocument) payload.append('cacDocument', cacDocument);
        if (identityDocument) payload.append('identityDocument', identityDocument);
        Object.values(certificationDocuments).forEach((document) => payload.append('certificationDocument', document));
        samplePhotos.forEach((photo) => payload.append('samplePhotos', photo));
        const response = await fetchApi<OnboardingSubmissionResponse>(isEditingApplication ? '/api/v1/merchant-onboarding/applications/me' : '/api/v1/merchant-onboarding/applications', {
          method: isEditingApplication ? 'PATCH' : 'POST',
          body: payload,
        });
        if (!isEditingApplication) setCredentials(response.credentials);
      }
      try {
        window.localStorage.removeItem(ONBOARDING_STORAGE_KEY);
      } catch {
        // Ignore storage errors
      }
      setIsSuccess(true);
    } catch (error) {
      setSubmissionError(
        error instanceof ApiError
          ? error.message
          : 'Unable to submit your application. Please try again.',
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleNext = async () => {
    if (currentStep === 0 && !businessLookupResolved) {
      setSubmissionError('Look up the CAC RC / Business Number first. If no record is found, you can continue with manual entry.');
      return;
    }
    let fields: (keyof MerchantOnboardingData)[] = [];
    if (currentStep === 0) fields = ['businessName', 'businessType', 'rcNumber', 'cacDocumentName'];
    if (currentStep === 1) fields = ['ownerName', 'contactPhoneNumber', 'whatsappPhoneNumber', 'email', 'idType', 'idNumber', 'idDocumentName'];
    if (currentStep === 2) fields = ['address', 'city', 'state', 'bankName', 'bankCode', 'accountNumber', 'bankAccountName'];
    if (currentStep === 3) fields = ['productDescription', 'capacity', 'samplePhotosCount'];
    if (currentStep === 4) {
      fields = [
        'certificationTypes',
        'certificationRegistrationNumbers',
        'certificationDocumentName',
        'confirmSupplyCapacity',
        'agreeToFulfillmentSla',
      ];
    }

    const valid = await form.trigger(fields);
    if (valid) {
      if (currentStep < ONBOARDING_STEPS.length - 1) {
        setCurrentStep((s) => s + 1);
      } else {
        form.handleSubmit(onSubmit)();
      }
    }
  };

  const handleBack = () => {
    if (currentStep > 0) setCurrentStep((s) => s - 1);
  };

  const handlePhotosSelected = (photos: File[]) => {
    setSamplePhotos(photos);
    setPhotosCount(photos.length);
    form.setValue('samplePhotosCount', photos.length, { shouldValidate: true });
  };

  if (isSuccess) {
    if (isEditingApplication) {
      return <div className="mx-auto mt-28 max-w-lg rounded-xl border border-success-border bg-success-bg p-8 text-center"><h1 className="text-xl font-bold text-success-dark">Application updated</h1><p className="mt-2 text-sm text-text-muted">Your details have been submitted for review.</p><Button className="mt-6" onClick={() => router.push('/erp/onboarding')}>Back to application status</Button></div>;
    }
    return <OnboardingSuccess isProvisional={form.getValues('isProvisional')} credentials={credentials} />;
  }

  const activeStepMeta = ONBOARDING_STEPS[currentStep];

  return (
    <div className="min-h-screen bg-surface-1 py-12 mt-20">
      <div className="max-w-2xl mx-auto px-4 sm:px-6">
        <div className="text-center mb-8">
          <div className="inline-flex items-center justify-center w-12 h-12 rounded-2xl bg-brand-50 text-brand-700 mb-3">
            <Store className="w-6 h-6" />
          </div>
          <h1 className="text-3xl font-extrabold text-text tracking-tight">{isEditingApplication ? 'Update Merchant Application' : 'Merchant Verification'}</h1>
          <p className="text-xs text-text-muted mt-1 max-w-md mx-auto">
            Complete the 5-step verification process to become an approved seller on Naijahands.
          </p>
        </div>

        {/* Linear Progress Indicator */}
        <div className="mb-6 space-y-2">
          <div className="flex justify-between items-center text-xs">
            <span className="font-bold text-brand-700">Step {currentStep + 1} of 5</span>
            <span className="text-text-muted font-medium">{activeStepMeta.title}</span>
          </div>
          <div className="w-full h-2 rounded-full bg-border overflow-hidden">
            <div
              className="h-full bg-brand-600 transition-all duration-300 rounded-full"
              style={{ width: `${((currentStep + 1) / ONBOARDING_STEPS.length) * 100}%` }}
            />
          </div>
        </div>

        {/* Wizard Card */}
        <div className="bg-white rounded-2xl border border-border p-6 sm:p-8 shadow-sm">
          <div className="mb-6 pb-4 border-b border-border">
            <h2 className="text-xl font-bold text-text">{activeStepMeta.title}</h2>
            <p className="text-xs text-text-muted mt-0.5">{activeStepMeta.description}</p>
          </div>

          <form onSubmit={(e) => e.preventDefault()}>
            {currentStep === 0 && (
              <OnboardingStepBusiness
                form={form}
                cacUploaded={cacUploaded}
                onLookupResolved={() => { setBusinessLookupResolved(true); setSubmissionError(null); }}
                onLookupRequired={() => setBusinessLookupResolved(false)}
                showManualInitially={isEditingApplication}
                onUploadCac={(file) => { setCacDocument(file); setCacUploaded(true); }}
                onRemoveCac={() => { setCacDocument(null); setCacUploaded(false); }}
              />
            )}
            {currentStep === 1 && (
              <OnboardingStepIdentity
                form={form}
                idUploaded={idUploaded}
                onUploadId={(file) => { setIdentityDocument(file); setIdUploaded(true); }}
                onRemoveId={() => { setIdentityDocument(null); setIdUploaded(false); }}
              />
            )}
            {currentStep === 2 && (
              <OnboardingStepLocation form={form} />
            )}
            {currentStep === 3 && (
              <OnboardingStepProducts
                form={form}
                photosCount={photosCount}
                onPhotosSelected={handlePhotosSelected}
                selectedPhotos={samplePhotos}
              />
            )}
            {currentStep === 4 && (
              <OnboardingStepCertifications
                form={form}
                certificationDocuments={certificationDocuments}
                onUploadCert={(certification, file) => { setCertificationDocuments((current) => ({ ...current, [certification]: file })); setCertUploaded(true); }}
                onRemoveCert={(certification) => { setCertificationDocuments((current) => { const next = { ...current }; delete next[certification]; return next; }); }}
              />
            )}

            {submissionError && (
              <p role="alert" className="mt-5 rounded-lg border border-error/30 bg-error/10 px-3 py-2 text-sm text-error">
                {submissionError}
              </p>
            )}

            <div className="flex items-center justify-between mt-8 pt-6 border-t border-border">
              {currentStep > 0 ? (
                <Button
                  type="button"
                  variant="outline"
                  onClick={handleBack}
                  disabled={isSubmitting}
                  className="rounded-xl px-5"
                >
                  <ArrowLeft className="w-4 h-4 mr-1.5" /> Back
                </Button>
              ) : (
                <div />
              )}

              <Button
                type="button"
                onClick={handleNext}
                disabled={isSubmitting}
                className="font-bold rounded-xl px-7"
              >
                {isSubmitting ? (
                  <>
                    <Loader2 className="w-4 h-4 mr-2 animate-spin" /> Submitting...
                  </>
                ) : currentStep === ONBOARDING_STEPS.length - 1 ? (
                  'Submit for Verification'
                ) : (
                  <>
                    Continue <ArrowRight className="w-4 h-4 ml-1.5" />
                  </>
                )}
              </Button>
            </div>
          </form>
        </div>
      </div>
    </div>
  );
}

export default function MerchantOnboardingPage() {
  return (
    <Suspense fallback={<div className="min-h-screen bg-surface-1 py-12" />}>
      <MerchantOnboardingContent />
    </Suspense>
  );
}
