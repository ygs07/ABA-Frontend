"use client";

import { useEffect, useState } from "react";
import { AlertTriangle, Loader2, ShieldCheck } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { fetchApi } from "@/lib/api";
import { useAuthStore } from "@/features/auth/store";
import { ReferralActivationCard } from "@/features/portal/components/ReferralActivationCard";
import { useQuery } from "@tanstack/react-query";
import { getReferralStats } from "@/features/portal/api";

type KycDocument = {
  id: number;
  document_type: number;
  document_reference?: string | null;
  media: { id: number; url: string; original_name: string };
};

type KycProfile = {
  id: number;
  status: number;
  date_of_birth?: string | null;
  nationality?: string | null;
  residential_address?: string | null;
  city?: string | null;
  state?: string | null;
  lga?: string | null;
  submitted_at?: string | null;
  rejection_reason?: string | null;
  documents: KycDocument[];
};

const statusLabels: Record<number, string> = {
  1: "Draft",
  2: "Under review",
  3: "Approved",
  4: "Rejected",
};

export default function PortalKycPage() {
  const isAuthenticated = useAuthStore((state) => state.isAuthenticated);
  const [profile, setProfile] = useState<KycProfile | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [isReferralInfoOpen, setIsReferralInfoOpen] = useState(false);

  const { data: referralData, isLoading: isReferralLoading, error } = useQuery({
    queryKey: ['portal_referrals_page'],
    queryFn: async () => {
      const res = await getReferralStats();
      return res.data;
    },
  });
  const referralCode = referralData?.referralCode ?? '';

  const loadProfile = async () => {
    setIsLoading(true);
    try {
      const nextProfile = await fetchApi<KycProfile>("/api/v1/kyc/profile");
      setProfile(nextProfile);
    } catch (error) {
      if (
        !(error instanceof Error) ||
        !error.message.toLowerCase().includes("not found")
      ) {
        toast.error(
          error instanceof Error
            ? error.message
            : "Unable to load KYC profile.",
        );
      }
      setProfile(null);
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    if (isAuthenticated) void loadProfile();
    else setIsLoading(false);
  }, [isAuthenticated]);

  if (!isAuthenticated)
    return (
      <div className="rounded-xl border border-border bg-white p-6">
        Please sign in to manage your KYC profile.
      </div>
    );
  if (isLoading || isReferralLoading)
    return (
      <div className="flex h-64 items-center justify-center">
        <Loader2 className="animate-spin text-brand-600" />
      </div>
    );

  const isRejected = profile?.status === 4;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
        <h1 className="text-2xl font-bold text-text">KYC Profile</h1>
        <p className="mt-1 text-sm text-text-muted">
          Your identity details are securely retrieved through NIN verification.
        </p>
        </div>
        <Button type="button" variant="outline" onClick={() => setIsReferralInfoOpen(true)}>Why KYC is required</Button>
      </div>

        <section className="rounded-xl border border-border bg-white p-5">
        <div className="flex items-center gap-3">
          <ShieldCheck className="h-6 w-6 text-brand-600" />
          <div>
            <p className="font-semibold">Verification status</p>
            <p className="text-sm text-text-muted">
              {statusLabels[profile?.status ?? 1]}
            </p>
          </div>
        </div>
        {isRejected && (
          <div
            role="alert"
            className="mt-4 rounded-xl border border-error/30 bg-error/10 p-4 text-sm text-error space-y-2"
          >
            <div className="flex items-center gap-2 font-semibold">
              <AlertTriangle className="h-4 w-4 shrink-0" />
              Your KYC application was rejected
            </div>
            {profile?.rejection_reason && (
              <p className="text-xs leading-relaxed">
                <strong>Reason:</strong> {profile.rejection_reason}
              </p>
            )}
            <p className="text-xs text-text-muted">
              Verify your NIN again to refresh the information used for your KYC application, then resubmit for review.
            </p>
          </div>
        )}
      </section>

      {/* Referral Activation Notice & KYC/Fee Payment Card */}
      <ReferralActivationCard referralCode={referralCode} />

      <Dialog open={isReferralInfoOpen} onOpenChange={setIsReferralInfoOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>KYC and the referrals programme</DialogTitle>
            <DialogDescription>
              KYC protects the marketplace and verifies that referral earnings and withdrawals go to the right person. Once your profile is approved and the activation requirement is complete, you can share a referral code, earn qualifying commissions, receive shopping credits, and manage wallet withdrawals.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter><Button onClick={() => setIsReferralInfoOpen(false)}>I understand</Button></DialogFooter>
        </DialogContent>
      </Dialog>

    

    </div>
  );
}
