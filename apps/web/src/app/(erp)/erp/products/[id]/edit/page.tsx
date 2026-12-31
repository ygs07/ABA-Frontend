'use client';

import { useEffect, useState } from 'react';
import { useParams, useRouter } from 'next/navigation';
import { Loader2 } from 'lucide-react';
import { ProductForm } from '@/features/products/components/ProductForm';
import { getProductById } from '@/features/products/api/products.api';
import { Product } from '@/features/products/types';
import { toast } from 'sonner';

export default function EditProductPage() {
  const params = useParams();
  const router = useRouter();
  const id = params.id as string;
  const [product, setProduct] = useState<Product | null>(null);

  useEffect(() => {
    getProductById(id).then((product) => { setProduct(product); }).catch(() => {
      toast.error('Product not found.');
      router.replace('/erp/products');
    });
  }, [id, router]);

  if (!product) return <div className="flex justify-center p-12"><Loader2 className="h-6 w-6 animate-spin text-brand-600" /></div>;
  return <ProductForm key={product.id} product={product} />;
}
