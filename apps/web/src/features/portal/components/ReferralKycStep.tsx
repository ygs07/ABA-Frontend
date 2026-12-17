'use client';

import React, { useState } from 'react';
import { UserCheck, Upload, CheckCircle2, FileText } from 'lucide-react';
import { Button } from '@/components/ui/button';

const identityFieldConfig: Record<string, { label: string; placeholder: string; minLength: number; maxLength: number }> = {
  'National Identity Number (NIN)': { label: 'NIN', placeholder: '11-digit NIN', minLength: 11, maxLength: 11 },
  "Voter's Card": { label: 'Voter’s Card Number', placeholder: 'Enter your voter’s card number', minLength: 8, maxLength: 25 },
  "Driver's License": { label: 'Driver’s Licence Number', placeholder: 'Enter your licence number', minLength: 8, maxLength: 30 },
  'International Passport': { label: 'Passport Number', placeholder: 'Enter your passport number', minLength: 6, maxLength: 20 },
};

interface ReferralKycStepProps {
  verifiedNin?: string;
  onContinue: (data: {
    idType: string;
    ninNumber: string;
    idDocumentName: string;
    proofOfAddressName: string;
    identityDocument: File;
    proofOfAddress: File;
  }) => Promise<void>;
  onCancel: () => void;
}

export function ReferralKycStep({ verifiedNin, onContinue, onCancel }: ReferralKycStepProps) {
  const [idType, setIdType] = useState('National Identity Number (NIN)');
  const [ninNumber, setNinNumber] = useState(verifiedNin ?? '');
  const [idUploaded, setIdUploaded] = useState(false);
  const [addressUploaded, setAddressUploaded] = useState(false);
  const [idFileName, setIdFileName] = useState<string | null>(null);
  const [addressFileName, setAddressFileName] = useState<string | null>(null);
  const [identityDocument, setIdentityDocument] = useState<File | null>(null);
  const [proofOfAddress, setProofOfAddress] = useState<File | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const identityField = identityFieldConfig[idType];

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (ninNumber.trim().length < identityField.minLength) {
      setError(`Please provide a valid ${identityField.label}.`);
      return;
    }
    if (!identityDocument || !proofOfAddress) {
      setError('Please select both your identity document and proof of address.');
      return;
    }
    setError(null);
    setIsSubmitting(true);
    try {
      await onContinue({
        idType,
        ninNumber: ninNumber.trim(),
        idDocumentName: idFileName ?? identityDocument.name,
        proofOfAddressName: addressFileName ?? proofOfAddress.name,
        identityDocument,
        proofOfAddress,
      });
    } catch (submissionError) {
      setError(
        submissionError instanceof Error
          ? submissionError.message
          : 'Unable to save your KYC documents. Please try again.',
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      <div className="flex items-center gap-3 pb-3 border-b border-border">
        <div className="w-10 h-10 rounded-full bg-brand-50 flex items-center justify-center text-brand-600">
          <UserCheck className="w-5 h-5" />
        </div>
        <div>
          <h3 className="text-lg font-bold text-text">Step 2 of 3: Supporting documents</h3>
          <p className="text-xs text-text-muted">
            Upload the remaining documents needed to activate commission earning.
          </p>
        </div>
      </div>

      <div className="space-y-3">
        {!verifiedNin && <div>
          <label className="block text-xs font-semibold text-text uppercase tracking-wider mb-1">
            Identification Document Type <span className="text-error">*</span>
          </label>
          <select
            value={idType}
            onChange={(e) => {
              setIdType(e.target.value);
              setNinNumber('');
              setError(null);
            }}
            className="w-full h-10 px-3 rounded-lg border border-border bg-white text-sm focus:border-brand-500 focus:ring-1 focus:ring-brand-500 outline-none"
          >
            <option value="National Identity Number (NIN)">National Identity Number (NIN)</option>
            <option value="Voter's Card">Voter&apos;s Card</option>
            <option value="Driver's License">Driver&apos;s License</option>
            <option value="International Passport">International Passport</option>
          </select>
        </div>}

        {!verifiedNin ? <div>
          <label className="block text-xs font-semibold text-text uppercase tracking-wider mb-1">
            {identityField.label} <span className="text-error">*</span>
          </label>
          <input
            type="text"
            value={ninNumber}
            minLength={identityField.minLength}
            maxLength={identityField.maxLength}
            onChange={(e) => setNinNumber(e.target.value)}
            placeholder={identityField.placeholder}
            className="w-full h-10 px-3 rounded-lg border border-border bg-white text-sm focus:border-brand-500 focus:ring-1 focus:ring-brand-500 outline-none"
          />
          {error && <p className="text-error text-xs mt-1">{error}</p>}
        </div> : <div className="rounded-lg border border-success-main/40 bg-success-50 p-3 text-sm text-success-dark"><strong>NIN verified:</strong> •••••••{verifiedNin.slice(-4)}</div>}

        {/* Proof of Identity Upload */}
        <input
          id="kyc-identity-document"
          type="file"
          accept=".pdf,.jpg,.jpeg,.png"
          onChange={(e) => {
            const f = e.target.files?.[0];
            if (f) {
              setIdFileName(f.name);
              setIdentityDocument(f);
              setIdUploaded(true);
            }
          }}
          className="sr-only"
          aria-label="Upload proof of identity"
        />
        <label
          htmlFor="kyc-identity-document"
          className={`p-3 rounded-lg border flex items-center justify-between cursor-pointer transition-colors ${
            idUploaded ? 'bg-success-50 border-success-main/40' : 'bg-surface-1 border-border hover:bg-surface-2'
          }`}
        >
          <div className="flex items-center gap-3">
            <FileText className={`w-5 h-5 ${idUploaded ? 'text-success-main' : 'text-text-muted'}`} />
            <div>
              <p className="text-sm font-semibold text-text">Proof of Identity (Government ID)</p>
              <p className="text-xs text-text-muted">
                {idFileName ? `${idFileName} (Selected)` : 'Click to select document'}
              </p>
            </div>
          </div>
          {idUploaded ? (
            <CheckCircle2 className="w-5 h-5 text-success-main" />
          ) : (
            <Upload className="w-4 h-4 text-text-muted" />
          )}
        </label>

        {/* Proof of Address Upload */}
        <input
          id="kyc-proof-of-address"
          type="file"
          accept=".pdf,.jpg,.jpeg,.png"
          onChange={(e) => {
            const f = e.target.files?.[0];
            if (f) {
              setAddressFileName(f.name);
              setProofOfAddress(f);
              setAddressUploaded(true);
            }
          }}
          className="sr-only"
          aria-label="Upload proof of address"
        />
        <label
          htmlFor="kyc-proof-of-address"
          className={`p-3 rounded-lg border flex items-center justify-between cursor-pointer transition-colors ${
            addressUploaded ? 'bg-success-50 border-success-main/40' : 'bg-surface-1 border-border hover:bg-surface-2'
          }`}
        >
          <div className="flex items-center gap-3">
            <FileText className={`w-5 h-5 ${addressUploaded ? 'text-success-main' : 'text-text-muted'}`} />
            <div>
              <p className="text-sm font-semibold text-text">Proof of Address (Utility Bill)</p>
              <p className="text-xs text-text-muted">
                {addressFileName ? `${addressFileName} (Selected)` : 'Click to select document'}
              </p>
            </div>
          </div>
          {addressUploaded ? (
            <CheckCircle2 className="w-5 h-5 text-success-main" />
          ) : (
            <Upload className="w-4 h-4 text-text-muted" />
          )}
        </label>
      </div>

      <div className="flex items-center justify-end gap-3 pt-3 border-t border-border">
        <Button type="button" variant="outline" onClick={onCancel}>
          Cancel
        </Button>
        <Button type="submit" disabled={isSubmitting}>
          {isSubmitting ? 'Saving documents…' : 'Continue to Fee Payment'}
        </Button>
      </div>
    </form>
  );
}
