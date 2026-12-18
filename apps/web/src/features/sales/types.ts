export type OrderStatus = 'Draft' | 'Awaiting Approval' | 'Pending' | 'Processing' | 'Shipped / Ready for pickup' | 'Out for Delivery' | 'Completed' | 'Cancelled' | 'Refunded' | 'Partially Refunded';
export type PaymentStatus = 'Unpaid' | 'Partially Paid' | 'Paid' | 'Overdue' | 'Refunded' | 'Partially Refunded' | 'Failed';
export type SalesChannel = 'Admin' | 'POS' | 'Web' | 'Portal';

export interface OrderLine {
  id: string;
  productId: string;
  productName: string;
  sku: string;
  quantity: number;
  unitPrice: number; // in minor units
  discount: number; // in minor units
  tax: number; // in minor units
  lineTotal: number;
  status?: string;
}

export interface Order {
  id: string;
  orderNumber: string;
  createdAt: string;
  updatedAt: string;
  
  customerId?: string;
  customerName: string;
  customerPhone?: string;
  merchantId: string;
  merchantName: string;
  merchantNames?: string[];
  
  channel: SalesChannel;
  status: OrderStatus;
  paymentStatus: PaymentStatus;
  paymentMethod?: string;
  
  lines: OrderLine[];
  
  subtotal: number;
  discountTotal: number;
  taxTotal: number;
  deliveryFee: number;
  transactionFee: number;
  totalAmount: number;
  amountPaid: number;
  balanceDue: number;
  amountRefunded: number;
  
  deliveryMethod: 'Pickup' | 'Delivery';
  deliveryAddress?: string;
  expectedDeliveryDate?: string;
  
  internalNotes?: string;
  customerNotes?: string;
  notes?: string;
  
  referrerId?: string; // Links to commission
}
