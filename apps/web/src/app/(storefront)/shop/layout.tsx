import type { Metadata } from 'next';
import { brand } from '@/config/brand';

export const metadata: Metadata = {
  title: 'Shop Marketplace',
  description: `Shop Made-in-Nigeria products across verified local merchants on ${brand.name}. ${brand.tagline}`,
};

export default function ShopLayout({ children }: { children: React.ReactNode }) {
  return children;
}
