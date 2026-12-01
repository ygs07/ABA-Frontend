'use client';

import React, { useState } from 'react';
import { ChevronDown, ChevronUp, ShieldCheck } from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import { AmountText } from '@/components/patterns/AmountText';

interface CartSummaryItem {
  id: string;
  productName: string;
  productImage?: string;
  quantity: number;
  price: number;
}

interface CheckoutSummarySidebarProps {
  items: CartSummaryItem[];
  subtotal: number;
  deliveryFee: number;
  shoppingCreditApplied: number;
  checkoutTotal: number;
}

export function CheckoutSummarySidebar({
  items,
  subtotal,
  deliveryFee,
  shoppingCreditApplied,
  checkoutTotal,
}: CheckoutSummarySidebarProps) {
  const [mobileExpanded, setMobileExpanded] = useState(false);

  return (
    <div className="w-full lg:w-[380px] shrink-0">
      {/* Mobile collapsible summary toggle */}
      <button
        type="button"
        onClick={() => setMobileExpanded((prev) => !prev)}
        className="lg:hidden w-full mb-3 px-4 py-3 rounded-xl border border-border bg-white shadow-sm flex items-center justify-between"
      >
        <span className="text-sm font-semibold text-text flex items-center gap-1.5">
          Order Summary ({items.length})
          {mobileExpanded ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
        </span>
        <span className="text-base font-bold text-brand-600 tabular">
          <AmountText amountInKobo={checkoutTotal} />
        </span>
      </button>

      <div className={`${mobileExpanded ? 'block' : 'hidden'} lg:block bg-white rounded-xl border border-border shadow-sm p-6 sticky top-24`}>
        <h2 className="text-lg font-bold text-text mb-4">Summary</h2>

        <div className="max-h-60 overflow-y-auto mb-4 divide-y divide-border pr-2">
          {items.map((item) => (
            <div key={item.id} className="py-3 flex gap-3">
              <div className="w-12 h-12 rounded border border-border shrink-0 overflow-hidden bg-surface-1">
                {item.productImage ? (
                  <img src={item.productImage} alt={item.productName} className="w-full h-full object-cover" />
                ) : null}
              </div>
              <div className="flex-1 min-w-0">
                <p className="text-sm font-medium text-text line-clamp-1">{item.productName}</p>
                <div className="flex justify-between items-center mt-1">
                  <span className="text-xs text-text-muted">Qty: {item.quantity}</span>
                  <span className="text-sm font-bold text-text tabular">
                    <AmountText amountInKobo={item.price * item.quantity} />
                  </span>
                </div>
              </div>
            </div>
          ))}
        </div>

        <div className="space-y-3 text-sm mb-6 border-t border-border pt-4">
          <div className="flex justify-between">
            <span className="text-text-muted">Subtotal</span>
            <span className="font-medium text-text tabular"><AmountText amountInKobo={subtotal} /></span>
          </div>

          <AnimatePresence>
            {shoppingCreditApplied > 0 && (
              <motion.div
                initial={{ opacity: 0, height: 0 }}
                animate={{ opacity: 1, height: 'auto' }}
                exit={{ opacity: 0, height: 0 }}
                className="flex justify-between text-success-dark overflow-hidden"
              >
                <span>Shopping credits</span>
                <span className="font-medium tabular">−<AmountText amountInKobo={shoppingCreditApplied} /></span>
              </motion.div>
            )}
          </AnimatePresence>

          <div className="flex justify-between">
            <span className="text-text-muted">Delivery</span>
            <span className="font-medium text-text tabular"><AmountText amountInKobo={deliveryFee} /></span>
          </div>

          <div className="border-t border-border pt-3 mt-2">
            <div className="flex justify-between items-center">
              <span className="font-bold text-text text-base">Total</span>
              <motion.span
                key={checkoutTotal}
                initial={{ scale: 1.06, color: 'var(--brand-700)' }}
                animate={{ scale: 1, color: 'var(--brand-600)' }}
                transition={{ duration: 0.25 }}
                className="font-bold text-xl tabular"
              >
                <AmountText amountInKobo={checkoutTotal} />
              </motion.span>
            </div>
          </div>
        </div>

        <div className="flex items-center gap-2 text-xs text-text-muted justify-center bg-surface-1 p-2 rounded">
          <ShieldCheck className="w-4 h-4 text-success-main" />
          <span>SSL Secured Payment</span>
        </div>
      </div>
    </div>
  );
}
