'use client';
import { brand } from '@/config/brand';


import React, { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { Trash2, ShieldCheck, ArrowRight, Store, Loader2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { useCartStore } from '@/features/cart/store';
import { AmountText } from '@/components/patterns/AmountText';
import { getCartAvailability } from '@/features/cart/api';
import { useRouter } from 'next/navigation';
import { toast } from 'sonner';
import { useAuthStore } from '@/features/auth/store';
import { CheckoutLoginModal } from '@/components/storefront/CheckoutLoginModal';

const CHECKOUT_SELECTION_STORAGE_KEY = 'aba_checkout_cart_item_ids';

export default function CartPage() {
  const router = useRouter();
  const [mounted, setMounted] = useState(false);
  const [isLoginModalOpen, setIsLoginModalOpen] = useState(false);
  const [selectedItemIds, setSelectedItemIds] = useState<string[]>([]);
  const isAuthenticated = useAuthStore((state) => state.isAuthenticated);
  const { 
    items, 
    subtotal, 
    deliveryFee, 
    total, 
    updateQuantity, 
    removeFromCart, 
    syncWithServer,
    isSyncing 
  } = useCartStore();
  const selectedItems = useMemo(() => items.filter((item) => selectedItemIds.includes(item.id)), [items, selectedItemIds]);
  const selectedQuantity = selectedItems.reduce((sum, item) => sum + item.quantity, 0);
  const selectedSubtotal = selectedItems.reduce((sum, item) => sum + item.price * item.quantity, 0);
  const selectedDeliveryFee = selectedItems.length ? deliveryFee : 0;
  const selectedTotal = selectedSubtotal + selectedDeliveryFee;

  const validateAndCheckout = async () => {
    if (!selectedItems.length) {
      toast.error('Select at least one item before proceeding to checkout.');
      return;
    }
    if (!isAuthenticated) {
      setIsLoginModalOpen(true);
      return;
    }
    try {
      const availability = await getCartAvailability();
      const selectedAvailability = availability.items.filter((item) => selectedItemIds.includes(String(item.cart_item_id)));
      if (!selectedAvailability.every((item) => item.is_available)) {
        const unavailableItem = selectedAvailability.find((item) => !item.is_available);
        toast.error(
          unavailableItem
            ? `Only ${unavailableItem.available_quantity} item(s) are available for one of your cart items.`
            : 'One or more cart items are unavailable.',
        );
        return;
      }
      sessionStorage.setItem(CHECKOUT_SELECTION_STORAGE_KEY, JSON.stringify(selectedItemIds));
      router.push('/checkout');
    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'Unable to validate cart availability.');
    }
  };

  // Avoid hydration mismatch by only rendering after mount
  useEffect(() => {
    setMounted(true);
    if (isAuthenticated) {
      void syncWithServer();
    }
  }, [isAuthenticated, syncWithServer]);

  useEffect(() => {
    setSelectedItemIds((current) => {
      const visibleIds = new Set(items.map((item) => item.id));
      const retained = current.filter((id) => visibleIds.has(id));
      return retained.length || !items.length ? retained : items.map((item) => item.id);
    });
  }, [items]);

  const toggleItem = (itemId: string) => setSelectedItemIds((current) => current.includes(itemId) ? current.filter((id) => id !== itemId) : [...current, itemId]);
  const toggleAll = () => setSelectedItemIds(selectedItemIds.length === items.length ? [] : items.map((item) => item.id));

  if (!mounted) {
    return (
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-16 flex justify-center items-center h-64">
        <Loader2 className="w-8 h-8 animate-spin text-brand-600" />
      </div>
    );
  }

  if (items.length === 0) {
    return (
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-16 text-center mt-20">
        <div className="w-24 h-24 bg-surface-2 rounded-full flex items-center justify-center mx-auto mb-6">
          <Trash2 className="w-10 h-10 text-text-muted opacity-50" />
        </div>
        <h1 className="text-3xl font-bold text-text mb-4">Your cart is empty</h1>
        <p className="text-text-muted mb-8">Looks like you haven't added anything to your cart yet.</p>
        <Link href="/shop">
          <Button size="lg" className="rounded-full px-8">Start Shopping</Button>
        </Link>
      </div>
    );
  }

  // Group items by merchant for display
  const groupedItems = items.reduce((acc, item) => {
    if (!acc[item.merchantName]) acc[item.merchantName] = [];
    acc[item.merchantName].push(item);
    return acc;
  }, {} as Record<string, typeof items>);

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 mt-20">
      <h1 className="text-3xl font-bold text-text mb-8">Shopping Cart</h1>
      <label className="mb-4 inline-flex cursor-pointer items-center gap-3 text-sm font-medium text-text">
        <input type="checkbox" checked={selectedItemIds.length === items.length} onChange={toggleAll} className="h-4 w-4 rounded border-border text-brand-600 focus:ring-brand-500" />
        Select all items
      </label>

      <div className="flex flex-col lg:flex-row gap-8">
        {/* Cart Items */}
        <div className="flex-1 space-y-6">
          {Object.entries(groupedItems).map(([merchantName, merchantItems]) => (
            <div key={merchantName} className="bg-white rounded-xl border border-border shadow-sm overflow-hidden">
              <div className="bg-surface-1 px-6 py-3 border-b border-border flex items-center gap-2">
                <Store className="w-4 h-4 text-brand-600" />
                <span className="font-semibold text-text">{merchantName}</span>
              </div>
              <ul className="divide-y divide-border">
                {merchantItems.map(item => (
                  <li key={item.id} className="p-6 flex flex-col sm:flex-row gap-6">
                    <input type="checkbox" checked={selectedItemIds.includes(item.id)} onChange={() => toggleItem(item.id)} aria-label={`Select ${item.productName}`} className="mt-1 h-4 w-4 shrink-0 rounded border-border text-brand-600 focus:ring-brand-500" />
                    <div className="w-24 h-24 shrink-0 rounded-lg border border-border overflow-hidden bg-surface-1">
                      {item.productImage && (
                        <img src={item.productImage} alt={item.productName} className="w-full h-full object-cover" />
                      )}
                    </div>
                    
                    <div className="flex-1 flex flex-col justify-between">
                      <div className="flex justify-between items-start gap-4">
                        <div>
                          <h3 className="font-semibold text-text mb-1">{item.productName}</h3>
                          {item.attributes && (
                            <p className="text-sm text-text-muted mb-1">
                              {Object.entries(item.attributes).map(([k, v]) => `${k}: ${v}`).join(' | ')}
                            </p>
                          )}
                          <p className="text-sm text-success-main font-medium">In Stock</p>
                        </div>
                        <p className="font-bold text-lg text-text">
                          <AmountText amountInKobo={item.price * item.quantity} />
                        </p>
                      </div>
                      
                      <div className="flex justify-between items-center mt-4 sm:mt-0">
                        <div className="flex items-center border border-border rounded-md bg-surface-1 h-9 w-28 overflow-hidden">
                          <button 
                            onClick={() => updateQuantity(item.id, Math.max(1, item.quantity - 1))} 
                            className="flex-1 h-full text-lg hover:text-brand-600 hover:bg-surface-2 disabled:opacity-50"
                            disabled={isSyncing || item.quantity <= 1}
                          >
                            -
                          </button>
                          <span className="flex-1 text-center text-sm font-medium">
                            {item.quantity}
                          </span>
                          <button 
                            onClick={async () => {
                              try {
                                await updateQuantity(item.id, item.quantity + 1);
                              } catch (error) {
                                toast.error(error instanceof Error ? error.message : 'Unable to update cart quantity.');
                              }
                            }}
                            className="flex-1 h-full text-lg hover:text-brand-600 hover:bg-surface-2 disabled:opacity-50"
                            disabled={isSyncing}
                          >
                            +
                          </button>
                        </div>
                        
                        <button 
                          onClick={() => removeFromCart(item.id)} 
                          className="text-sm text-error hover:underline flex items-center gap-1 disabled:opacity-50"
                          disabled={isSyncing}
                        >
                          <Trash2 className="w-4 h-4" /> 
                          Remove
                        </button>
                      </div>
                    </div>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>

        {/* Order Summary */}
        <div className="w-full lg:w-[380px] shrink-0">
          <div className="bg-white rounded-xl border border-border shadow-sm p-6 sticky top-24">
            <h2 className="text-lg font-bold text-text mb-6">Order Summary</h2>
            
            <div className="space-y-4 text-sm mb-6">
              <div className="flex justify-between">
                <span className="text-text-muted">Subtotal ({selectedQuantity} selected items)</span>
                <span className="font-medium text-text"><AmountText amountInKobo={selectedSubtotal} /></span>
              </div>
              <div className="flex justify-between">
                <span className="text-text-muted flex items-center gap-1">Delivery Estimate</span>
                <span className="font-medium text-text"><AmountText amountInKobo={selectedDeliveryFee} /></span>
              </div>
              
              <div className="border-t border-border pt-4 mt-2">
                <div className="flex justify-between items-center">
                  <span className="font-bold text-text text-base">Total</span>
                  <span className="font-bold text-brand-600 text-xl"><AmountText amountInKobo={selectedTotal} /></span>
                </div>
                <p className="text-xs text-text-muted mt-1 text-right">Prices include VAT.</p>
              </div>
            </div>

            <Button size="lg" className="w-full rounded-full h-12 text-base" onClick={validateAndCheckout} disabled={isSyncing || !selectedItems.length}>
              Proceed to Checkout <ArrowRight className="w-5 h-5 ml-2" />
            </Button>

            <div className="mt-6 flex items-center gap-2 text-xs text-text-muted justify-center">
              <ShieldCheck className="w-4 h-4 text-success-main" />
              <span>Secure Checkout {brand.receiptFooter}</span>
            </div>
          </div>
        </div>
      </div>
      <CheckoutLoginModal open={isLoginModalOpen} onOpenChange={setIsLoginModalOpen} />
    </div>
  );
}
