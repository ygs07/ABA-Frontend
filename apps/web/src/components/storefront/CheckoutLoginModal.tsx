'use client';

import Link from 'next/link';
import { LogIn, UserPlus } from 'lucide-react';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';

export function CheckoutLoginModal({
  open,
  onOpenChange,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  const next = encodeURIComponent('/checkout');

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Sign in to checkout</DialogTitle>
          <DialogDescription>
            Your items are saved in this browser. Sign in or create an account
            to provide delivery details and complete your order.
          </DialogDescription>
        </DialogHeader>
        <DialogFooter>
          <Button variant="outline" asChild>
            <Link href={`/auth/register?next=${next}`}>
              <UserPlus className="mr-2 h-4 w-4" /> Create account
            </Link>
          </Button>
          <Button asChild>
            <Link href={`/auth/login?next=${next}`}>
              <LogIn className="mr-2 h-4 w-4" /> Sign in
            </Link>
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
