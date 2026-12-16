'use client';

import Link from 'next/link';
import { FormEvent, useState } from 'react';
import { AlertCircle, LogIn, Mail, UserPlus } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { PasswordInput } from '@/components/ui/password-input';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { login as loginRequest, persistAuthSession } from '@/features/auth/api/auth.api';
import { useAuthStore } from '@/features/auth/store';
import { useRouter } from 'next/navigation';

export function CheckoutLoginModal({
  open,
  onOpenChange,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  const router = useRouter();
  const login = useAuthStore((state) => state.login);
  const [identifier, setIdentifier] = useState('');
  const [password, setPassword] = useState('');
  const [rememberMe, setRememberMe] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const next = encodeURIComponent('/checkout');

  const handleLogin = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setIsSubmitting(true);
    setError(null);
    try {
      const response = await loginRequest({ identifier: identifier.trim(), password, rememberMe });
      const role = response.user.roles.includes('Analytics')
        ? 'Analytics'
        : response.user.roles.includes('Read Only Administrator')
          ? 'Read Only Administrator'
          : response.user.userType ?? response.user.roles[0];
      if (!role) throw new Error('This user does not have an assigned user type or role.');
      await persistAuthSession(response.token, role, rememberMe);
      login(response.user, role);
      onOpenChange(false);
      router.push('/checkout');
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Unable to sign in.');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[calc(100vh-2rem)] overflow-y-auto sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Sign in to checkout</DialogTitle>
          <DialogDescription>
            Your items are saved in this browser. Sign in or create an account
            to provide delivery details and complete your order.
          </DialogDescription>
        </DialogHeader>
        {error && <div role="alert" className="flex gap-2 rounded-lg border border-error/30 bg-error/10 p-3 text-sm text-error"><AlertCircle className="mt-0.5 h-4 w-4 shrink-0" /><p>{error}</p></div>}
        <form className="space-y-4" onSubmit={handleLogin}>
          <label className="block text-sm font-medium text-text">Email address or username <span className="text-error">*</span>
            <span className="relative mt-1 block"><Mail className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-text-muted" /><input required autoComplete="username" value={identifier} onChange={(event) => setIdentifier(event.target.value)} className="h-10 w-full rounded-md border border-border bg-white py-2 pl-9 pr-3 text-sm" placeholder="you@example.com or username" /></span>
          </label>
          <div>
            <div className="mb-1 flex items-center justify-between"><label className="text-sm font-medium text-text">Password <span className="text-error">*</span></label><Link href="/forgot-password" className="text-xs font-medium text-brand-600 hover:underline">Forgot password?</Link></div>
            <PasswordInput required autoComplete="current-password" value={password} onChange={(event) => setPassword(event.target.value)} placeholder="••••••••" />
          </div>
          <label className="flex items-center gap-2 text-sm text-text-muted"><input type="checkbox" checked={rememberMe} onChange={(event) => setRememberMe(event.target.checked)} className="h-4 w-4 rounded border-border" />Remember me on this device</label>
          <Button type="submit" className="w-full" disabled={isSubmitting || !identifier.trim() || !password}>{isSubmitting ? 'Signing in…' : <><LogIn className="mr-2 h-4 w-4" />Sign in and checkout</>}</Button>
        </form>
        <DialogFooter>
          <Button variant="outline" asChild>
            <Link href={`/auth/register?next=${next}`}><UserPlus className="mr-2 h-4 w-4" /> Create account</Link>
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
