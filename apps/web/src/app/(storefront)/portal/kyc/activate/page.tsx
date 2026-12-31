'use client';

import { Suspense, useState } from 'react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { ArrowLeft, CheckCircle2, Loader2, ShieldCheck } from 'lucide-react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { fetchApi } from '@/lib/api';
import { ReferralKycStep } from '@/features/portal/components/ReferralKycStep';
import { ReferralPaymentStep } from '@/features/portal/components/ReferralPaymentStep';
import { ReferralSuccessStep } from '@/features/portal/components/ReferralSuccessStep';
import { initializeKycActivation, saveKycActivationSubmission, verifyKycActivation } from '@/features/portal/api';

type NinVerificationResponse = {
  status: 'verified';
  verificationId: number;
  identity: {
    first_name?: string | null;
    middle_name?: string | null;
    last_name?: string | null;
    date_of_birth?: string | null;
    gender?: string | null;
    residence_address_line_1?: string | null;
  };
};

const ActivateEarningsFallback = () => (
  <div className="mx-auto max-w-2xl space-y-6 py-2">
    <div className="h-4 w-32 rounded bg-surface-2" />
    <div className="h-8 w-full rounded bg-surface-2" />
    <div className="h-4 w-full rounded bg-surface-2" />
    <div className="h-4 w-full rounded bg-surface-2" />
    <div className="h-10 w-full rounded bg-surface-2" />
  </div>
);

export default function ActivateEarningsPage() {
  return (
    <Suspense fallback={<ActivateEarningsFallback />}>
      <ActivateEarningsContent />
    </Suspense>
  );
}

function ActivateEarningsContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const [step, setStep] = useState<0 | 1 | 2 | 3>(() => searchParams.get('step') === 'payment' ? 2 : 0);
  const [nin, setNin] = useState('');
  const [isVerifyingNin, setIsVerifyingNin] = useState(false);
  const [verification, setVerification] = useState<NinVerificationResponse | null>(null);
  const [confirmationOpen, setConfirmationOpen] = useState(false);

  const verifyNin = async () => {
    const normalizedNin = nin.trim();
    if (!/^\d{11}$/.test(normalizedNin)) {
      toast.error('Enter your 11-digit NIN.');
      return;
    }
    setIsVerifyingNin(true);
    try {
      const result = await fetchApi<NinVerificationResponse>('/api/v1/kyc/profile/verify-nin', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ nin: normalizedNin }),
      });
      setVerification(result);
      setConfirmationOpen(true);
    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'Unable to verify your NIN.');
    } finally {
      setIsVerifyingNin(false);
    }
  };

  const saveDocuments = async (data: {
    idType: string;
    ninNumber: string;
    identityDocument: File;
    proofOfAddress: File;
  }) => {
    const submission = await saveKycActivationSubmission({
      idType: data.idType,
      identityNumber: data.ninNumber,
      identityDocument: data.identityDocument,
      proofOfAddress: data.proofOfAddress,
    });
    if (submission.profile?.status === 2) {
      toast.success('Your KYC application has been resubmitted for review.');
      setStep(3);
      return;
    }
    toast.success('KYC documents saved successfully. Continue to payment.');
    setStep(2);
  };

  const payActivationFee = async () => {
    try {
      const checkout = await initializeKycActivation();
      const { default: PaystackPop } = await import('@paystack/inline-js');
      new PaystackPop().newTransaction({
        key: checkout.publicKey,
        email: checkout.email,
        amount: checkout.amount,
        reference: checkout.reference,
        onSuccess: async ({ reference }) => {
          try {
            await verifyKycActivation(reference);
            toast.success('Payment verified. Your KYC application is now under review.');
            setStep(3);
          } catch (error) {
            toast.error(error instanceof Error ? error.message : 'Unable to verify the payment.');
          } finally {
          }
        },
        onCancel: () => {
          toast.message('Activation payment cancelled.');
        },
      });
    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'Unable to start payment.');
    }
  };

  const currentStep = step === 0 ? 1 : step === 1 ? 2 : step === 2 ? 3 : 4;

  return (
    <div className="mx-auto max-w-2xl space-y-6 py-2">
      <Link href="/portal/kyc" className="inline-flex items-center gap-2 text-sm font-medium text-text-muted hover:text-text"><ArrowLeft className="h-4 w-4" />Back to KYC</Link>
      <div>
        <p className="text-sm font-semibold text-brand-600">Referral programme</p>
        <h1 className="mt-1 text-2xl font-bold text-text">Activate earnings</h1>
        <p className="mt-1 text-sm text-text-muted">Complete the steps below to unlock your referral earning account.</p>
      </div>

      <ol className="grid grid-cols-4 gap-2 text-center text-xs font-medium text-text-muted">
        {['Verify NIN', 'Documents', 'Activation fee', 'Review'].map((label, index) => <li key={label} className={currentStep >= index + 1 ? 'text-brand-700' : ''}><span className={`mx-auto mb-1 flex h-7 w-7 items-center justify-center rounded-full ${currentStep >= index + 1 ? 'bg-brand-600 text-white' : 'bg-surface-2'}`}>{currentStep > index + 1 ? <CheckCircle2 className="h-4 w-4" /> : index + 1}</span>{label}</li>)}
      </ol>

      <section className="rounded-2xl border border-border bg-white p-5 shadow-sm sm:p-6">
        {step === 0 && <div className="space-y-5">
          <div className="flex items-start gap-3"><span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-brand-50 text-brand-600"><ShieldCheck className="h-5 w-5" /></span><div><h2 className="font-bold text-text">Verify your NIN</h2><p className="mt-1 text-sm text-text-muted">We will retrieve your registered identity and address details for you to confirm.</p></div></div>
          <label className="block text-sm font-medium">NIN <span className="text-error">*</span><input inputMode="numeric" autoComplete="off" maxLength={11} value={nin} onChange={(event) => setNin(event.target.value.replace(/\D/g, ''))} placeholder="Enter your 11-digit NIN" className="mt-1 h-10 w-full rounded-md border border-border px-3" /></label>
          <Button onClick={() => void verifyNin()} disabled={isVerifyingNin}>{isVerifyingNin && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}{isVerifyingNin ? 'Verifying…' : 'Verify NIN'}</Button>
        </div>}

        {step === 1 && <ReferralKycStep verifiedNin={nin} onContinue={saveDocuments} onCancel={() => router.push('/portal/kyc')} />}
        {step === 2 && <ReferralPaymentStep onPay={payActivationFee} onBack={() => setStep(1)} />}
        {step === 3 && <ReferralSuccessStep onClose={() => router.push('/portal/kyc')} />}
      </section>

      <Dialog open={confirmationOpen} onOpenChange={setConfirmationOpen}>
        <DialogContent className="sm:max-w-lg"><DialogHeader><DialogTitle>Confirm your identity details</DialogTitle><DialogDescription>These details were returned from NIN verification. Confirm they belong to you before continuing.</DialogDescription></DialogHeader>
          {verification && <dl className="grid gap-3 rounded-xl border border-border bg-surface-1 p-4 text-sm sm:grid-cols-2"><Detail label="First name" value={verification.identity.first_name} /><Detail label="Middle name" value={verification.identity.middle_name} /><Detail label="Last name" value={verification.identity.last_name} /><Detail label="Date of birth" value={verification.identity.date_of_birth} /><Detail label="Gender" value={verification.identity.gender} /><Detail label="Residential address" value={verification.identity.residence_address_line_1} className="sm:col-span-2" /></dl>}
          <DialogFooter><Button variant="outline" onClick={() => setConfirmationOpen(false)}>They are not mine</Button><Button onClick={() => { setConfirmationOpen(false); setStep(1); }}>Confirm and continue</Button></DialogFooter>
        </DialogContent>
      </Dialog>
      </div>
  );
}

function Detail({ label, value, className = '' }: { label: string; value?: string | null; className?: string }) {
  return <div className={className}><dt className="text-xs font-medium text-text-muted">{label}</dt><dd className="mt-1 font-medium text-text">{value || 'Not provided'}</dd></div>;
}
