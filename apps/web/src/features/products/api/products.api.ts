import { API_MODE, fetchApi } from '@/lib/api';
import { toast } from 'sonner';
import { mockShopProducts } from '@/features/shop/mocks';
import { CreateProductInput } from '../schemas';
import { Product, ProductVariant } from '../types';

const delay = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));
const MOCK_PRODUCTS = mockShopProducts;

type BackendVariant = {
  id: number | string;
  name: string;
  sku: string;
  barcode?: string | null;
  price: string | number;
  cost_price?: string | number | null;
  variant_cost_price?: string | number | null;
  is_active: boolean;
  attributes?: Record<string, string> | null;
  stock_quantity?: number;
};

type BackendProduct = {
  id: number | string;
  name: string;
  slug: string;
  description?: string | null;
  brand?: { id: number; name: string } | string | null;
  base_cost_price?: string | number | null;
  base_selling_price?: string | number | null;
  base_unit_of_measurement?: string | null;
  type?: Product['type'] | number | null;
  condition?: number | null;
  reorder_level?: number;
  reorder_quantity?: number;
  is_active: boolean;
  category_id?: number | string | null;
  listing_status?: Product['listingStatus'];
  listing_rejection_reason?: string | null;
  subcategory_id?: number | string | null;
  brand_id?: number | null;
  category?: { id: number; name: string; slug?: string } | null;
  subcategory?: { id: number; name: string; slug?: string } | null;
  merchant?: { id: number; business_name: string } | null;
  images?: Array<{ id: number; url: string; original_name?: string } | string>;
  variants?: BackendVariant[];
  updatedAt?: string;
  updated_at?: string;
  total_stock?: number;
  cart_users_count?: number;
  orders_count?: number;
  ratings?: string | number;
  reviewCount?: string | number;
};

type PaginatedProducts = { data: BackendProduct[] };

export type ProductBrandOption = {
  id: number;
  name: string;
  slug: string;
  is_verified: boolean;
};

export type ProductOverview = {
  totalProducts: number;
  activeProducts: number;
  lowStock: number;
  outOfStock: number;
};

const numberValue = (value?: string | number | null) =>
  value === null || value === undefined ? 0 : Number(value);
const nairaToKobo = (value?: string | number | null) =>
  Math.round(numberValue(value) * 100);

function toVariant(variant: BackendVariant): ProductVariant {
  return {
    id: String(variant.id),
    name: variant.name,
    sku: variant.sku,
    barcode: variant.barcode ?? undefined,
    price: nairaToKobo(variant.price),
    cost: nairaToKobo(variant.cost_price ?? variant.variant_cost_price),
    reorderLevel: 0,
    images: [],
    isActive: variant.is_active,
    stockCount: variant.stock_quantity ?? 0,
    attributes: variant.attributes
      ? Object.entries(variant.attributes).map(([name, value]) => ({
          name,
          type: name.toLowerCase() === 'color' || name.toLowerCase() === 'colour' ? 'colour' as const : 'text' as const,
          value,
          ...(name.toLowerCase() === 'color' || name.toLowerCase() === 'colour' ? { swatch: value } : {}),
        }))
      : undefined,
  };
}

export function toProduct(product: BackendProduct): Product {
  const variants = product.variants?.map(toVariant) ?? [];
  const sellingPrice =
    nairaToKobo(product.base_selling_price) || variants[0]?.price || 0;
  const price =
    nairaToKobo(product.base_cost_price) || variants[0]?.cost || 0;
  const resolvedCategoryId = product.category?.id ?? product.category_id;
  const resolvedSubcategoryId = product.subcategory?.id ?? product.subcategory_id;

  return {
    id: String(product.id),
    slug: product.slug,
    name: product.name,
    // The backend catalog does not yet persist a base-product SKU or price.
    sku: product.slug.toUpperCase(),
    type: typeof product.type === 'number'
      ? (['Finished good', 'Raw material', 'Service', 'Bundle'] as const)[product.type - 1] ?? 'Finished good'
      : product.type ?? 'Finished good',
    categoryName: product.category?.name ?? 'Uncategorized',
    category: resolvedCategoryId != null
      ? {
          id: String(resolvedCategoryId),
          name: product.category?.name ?? 'Uncategorized',
          slug: product.category?.slug ?? '',
        } as Product['category']
      : undefined,
    subcategoryId: resolvedSubcategoryId != null ? String(resolvedSubcategoryId) : undefined,
    subcategoryName: product.subcategory?.name,
    brandId: product.brand_id != null ? String(product.brand_id)
      : typeof product.brand === 'object' && product.brand ? String(product.brand.id) : undefined,
    brand: typeof product.brand === 'string' ? product.brand : product.brand?.name,
    description: product.description ?? undefined,
    condition: product.condition === 2 ? 2 : 1,
    unitOfMeasure: product.base_unit_of_measurement ?? 'unit',
    status: product.is_active ? 'Active' : 'Draft',
    listingStatus: product.listing_status,
    listingRejectionReason: product.listing_rejection_reason,
    images: (product.images ?? []).map((image) =>
      typeof image === 'string' ? image : image.url,
    ),
    price,
    sellingPrice,
    priceIncludesTax: true,
    hasVariants: variants.length > 0,
    variants,
    trackInventory: false,
    reorderLevel: product.reorder_level ?? 0,
    reorderQuantity: product.reorder_quantity ?? 0,
    allowBackorder: false,
    isCommissionable: false,
    totalStock: product.total_stock ?? variants.reduce((total, variant) => total + variant.stockCount, 0),
    cartUsersCount: Number(product.cart_users_count ?? 0),
    ordersCount: Number(product.orders_count ?? 0),
    totalSold: Number(product.orders_count ?? 0),
    updatedAt: product.updatedAt ?? product.updated_at ?? new Date().toISOString(),
    rating: numberValue(product.ratings),
    reviewCount: Number(product.reviewCount ?? 0),
    merchant: product.merchant
      ? ({
          id: String(product.merchant.id),
          name: product.merchant.business_name,
        } as Product['merchant'])
      : undefined,
  };
}

export const getProducts = async (): Promise<{ data: Product[] }> => {
  return getProductsForMerchant();
};

export const getProductsForMerchant = async (merchantId?: string, listingStatus?: Product['listingStatus']): Promise<{ data: Product[] }> => {
  if (API_MODE !== 'mock') {
    const query = new URLSearchParams({ limit: '100', includeVariants: 'true' });
    if (merchantId) query.set('merchantId', merchantId);
    if (listingStatus) query.set('listingStatus', listingStatus);
    const response = await fetchApi<PaginatedProducts>(`/api/v1/products?${query.toString()}`);
    return { data: response.data.map(toProduct) };
  }

  await delay(500);
  return {
    data: merchantId
      ? MOCK_PRODUCTS.filter((product) => product.merchant?.id === merchantId)
      : MOCK_PRODUCTS,
  };
};

export function reviewProductListing(id: string, decision: 'approved' | 'rejected', reason?: string) {
  return fetchApi<{ listingStatus: Product['listingStatus'] }>(`/api/v1/products/${encodeURIComponent(id)}/listing-review`, {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ decision, reason }),
  });
}

export function resubmitProductListing(id: string) {
  return fetchApi<{ listingStatus: Product['listingStatus'] }>(`/api/v1/products/${encodeURIComponent(id)}/listing-resubmit`, { method: 'PATCH' });
}

export const getProductBrands = async (): Promise<{ data: ProductBrandOption[] }> => {
  if (API_MODE !== 'mock') {
    return fetchApi<{ data: ProductBrandOption[] }>('/api/v1/product-brands?limit=100');
  }

  return { data: [] };
};

export const getProductOverview = async (): Promise<ProductOverview> => {
  if (API_MODE !== 'mock') {
    return fetchApi<ProductOverview>('/api/v1/products/overview');
  }

  await delay(250);
  return {
    totalProducts: MOCK_PRODUCTS.length,
    activeProducts: MOCK_PRODUCTS.filter((product) => product.status === 'Active').length,
    lowStock: MOCK_PRODUCTS.filter(
      (product) => product.totalStock > 0 && product.totalStock <= product.reorderLevel,
    ).length,
    outOfStock: MOCK_PRODUCTS.filter((product) => product.totalStock === 0).length,
  };
};

export const getProductById = async (id: string): Promise<Product> => {
  if (API_MODE !== 'mock') {
    const product = await fetchApi<BackendProduct>(`/api/v1/products/${encodeURIComponent(id)}`);
    return toProduct(product);
  }

  await delay(500);
  const product = MOCK_PRODUCTS.find((item) => item.id === id);
  if (!product) throw new Error('Product not found');
  return product;
};

export const duplicateProduct = async (id: string): Promise<Product> => {
  const product = await fetchApi<BackendProduct>(
    `/api/v1/products/${encodeURIComponent(id)}/duplicate`,
    { method: 'POST' },
  );
  return toProduct(product);
};

export type UpdateProductInput = {
  categoryId?: number;
  subcategoryId?: number | null;
  brandId?: number | null;
  name: string;
  description?: string;
  condition: 1 | 2;
  baseCostPrice: number;
  baseSellingPrice: number;
  baseUnitOfMeasurement: string;
  type: Product['type'];
  reorderLevel: number;
  reorderQuantity: number;
  isActive: boolean;
};

export const updateProduct = async (id: string, input: UpdateProductInput, images: Blob[] = []): Promise<Product> => {
  const productTypeMap: Record<Product['type'], number> = {
    'Finished good': 1,
    'Raw material': 2,
    Service: 3,
    Bundle: 4,
  };
  const fields = {
      name: input.name,
      description: input.description,
      categoryId: input.categoryId,
      subcategoryId: input.subcategoryId,
      brandId: input.brandId,
      condition: input.condition,
      baseCostPrice: String(input.baseCostPrice),
      baseSellingPrice: String(input.baseSellingPrice),
      baseUnitOfMeasurement: input.baseUnitOfMeasurement,
      type: productTypeMap[input.type],
      reorderLevel: input.reorderLevel,
      reorderQuantity: input.reorderQuantity,
      isActive: input.isActive,
  };
  let body: FormData | string = JSON.stringify(fields);
  if (images.length) {
    const form = new FormData();
    for (const [key, value] of Object.entries(fields)) {
      if (value !== undefined) form.append(key, value === null ? '' : String(value));
    }
    await appendRefinedProductImages(form, images);
    body = form;
  }
  const product = await fetchApi<BackendProduct>(`/api/v1/products/${encodeURIComponent(id)}`, {
    method: 'PATCH',
    headers: typeof body === 'string' ? { 'Content-Type': 'application/json' } : undefined,
    body,
  });
  return toProduct(product);
};

export type CreateProductVariantInput = {
  name: string;
  sku?: string;
  barcode?: string;
  sizeUnit?: string;
  size?: string;
  color?: string;
  price: number;
  costPrice?: number;
  isActive?: boolean;
  existingAttributes?: Record<string, string>;
};

export async function createProductVariant(
  productId: string,
  input: CreateProductVariantInput,
  variantId?: string,
): Promise<ProductVariant> {
  const attributes = variantAttributes(input);
  const variant = await fetchApi<BackendVariant>(
    variantId
      ? `/api/v1/product-variants/${encodeURIComponent(variantId)}`
      : `/api/v1/products/${encodeURIComponent(productId)}/variants`,
    {
      method: variantId ? 'PATCH' : 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        name: input.name,
        sku: input.sku || undefined,
        barcode: input.barcode || (variantId ? null : undefined),
        price: String(input.price),
        costPrice: input.costPrice === undefined ? undefined : String(input.costPrice),
        variantCostPrice: input.costPrice === undefined ? undefined : String(input.costPrice),
        variantSellingPrice: String(input.price),
        isActive: input.isActive ?? true,
        attributes: variantId ? { ...input.existingAttributes, ...attributes } : attributes,
      }),
    },
  );
  return toVariant(variant);
}

function variantAttributes(input: { sizeUnit?: string; size?: string; color?: string }): Record<string, string> | undefined {
  const size = input.size?.trim();
  const sizeUnit = input.sizeUnit?.trim();
  const entries = [
    ['size', size ? `${size}${sizeUnit ? ` ${sizeUnit}` : ''}` : undefined],
    ['color', input.color?.trim()],
  ].filter((entry): entry is [string, string] => Boolean(entry[1]));
  return entries.length ? Object.fromEntries(entries) : undefined;
}

async function appendRefinedProductImages(form: FormData, images: Blob[]) {
  let usedOriginal = false;
  for (const [index, original] of images.entries()) {
    let image = original;
    try {
      const result = await fetch('/api/v1/product-image-refinement', { method: 'POST', body: original });
      if (!result.ok) throw new Error('Refinement unavailable');
      image = await result.blob();
    } catch {
      usedOriginal = true;
    }
    const extension = image.type === 'image/png' ? 'png' : 'jpg';
    form.append('productImages', image, `product-image-${index + 1}.${extension}`);
  }
  if (usedOriginal) toast.info('Some photos could not be refined. Their originals will be uploaded.');
}

export const createProduct = async (data: CreateProductInput): Promise<Product> => {
  if (API_MODE !== 'mock') {
    const productTypeMap: Record<CreateProductInput['type'], number> = {
      'Finished good': 1,
      'Raw material': 2,
      Service: 3,
      Bundle: 4,
    };
    const productImages = data.images ?? [];
    if (!productImages.length) {
      throw new Error('Add at least one PNG or JPEG product image.');
    }

    const numericCategoryId = Number(String(data.categoryId).replace(/^sub-/, ''));
    if (!Number.isInteger(numericCategoryId) || numericCategoryId < 1) {
      throw new Error('Please select a valid category.');
    }

    const formData = new FormData();
    formData.append('categoryId', String(numericCategoryId));
    if (data.subcategoryId) {
      const numericSubcategoryId = Number(String(data.subcategoryId).replace(/^sub-/, ''));
      if (Number.isInteger(numericSubcategoryId) && numericSubcategoryId >= 1) {
        formData.append('subcategoryId', String(numericSubcategoryId));
      }
    }
    if (data.vendorId) formData.append('merchantId', data.vendorId);
    formData.append('name', data.name);
    if (data.description) formData.append('description', data.description);
    if (data.brandId) formData.append('brandId', data.brandId);
    formData.append('isActive', String(data.status === 'Active'));
    formData.append('baseCostPrice', String(data.cost));
    formData.append('baseSellingPrice', String(data.sellingPrice));
    formData.append('baseUnitOfMeasurement', data.unitOfMeasure);
    formData.append('type', String(productTypeMap[data.type]));
    formData.append('condition', String(data.condition));
    formData.append('reorderLevel', String(data.reorderLevel));
    formData.append('reorderQuantity', String(data.reorderQuantity));

    const images = await Promise.all(productImages.map(async (imageUrl) => {
      const response = await fetch(imageUrl);
      if (!response.ok) throw new Error('Unable to read a product image.');
      return response.blob();
    }));
    await appendRefinedProductImages(formData, images);

    const product = await fetchApi<BackendProduct>('/api/v1/products', {
      method: 'POST',
      body: formData,
    });

    if (data.hasVariants && data.variants?.length) {
      await Promise.all(data.variants.map((variant) =>
        createProductVariant(String(product.id), { ...variant, costPrice: variant.cost }),
      ));
    }

    return getProductById(String(product.id));
  }

  await delay(1000);
  const newProduct: Product = {
    id: `prod-${Date.now()}`,
    ...data,
    sku: `PRODUCT-${Date.now()}`,
    price: data.cost,
    variants: data.variants?.map((variant, index) => ({
      ...variant,
      id: `variant-${Date.now()}-${index}`,
      sku: `VAR-${Date.now()}-${index + 1}`,
      images: [],
      stockCount: 0,
    })) ?? [],
    images: data.images ?? [],
    totalStock: 0,
    updatedAt: new Date().toISOString(),
    categoryName: '',
    rating: 0,
    reviewCount: 0,
  };
  MOCK_PRODUCTS.unshift(newProduct);
  return newProduct;
};
