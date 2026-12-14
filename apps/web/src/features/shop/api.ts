import { API_MODE, ApiError, fetchApi } from '@/lib/api';
import { mockShopMerchants, mockShopProducts } from './mocks';
import { Merchant } from '../merchants/types';
import { Category } from '../category/types';
import { Product } from '../products/types';
import { mockShopCategories } from '../category/mocks';
import { DirectoryMerchant, DirectoryParams, DirectoryResult } from '../merchants/types';
import { queryDirectory } from '../merchants/directory';
import { storefrontConfig } from '@/config/storefront';
import { maybeInjectMockError } from '@/lib/mockErrors';
import { toProduct } from '../products/api/products.api';
import { BackendCategory, mapBackendCategories } from '../category/api';

const delay = (ms: number) => new Promise(resolve => setTimeout(resolve, ms));

export type StorefrontSearchResult = {
  query: string;
  products: Array<{
    id: number;
    name: string;
    slug: string;
    price: string | null;
    image: { id: number; url: string; original_name: string } | null;
    merchant: { id: number; businessName: string } | null;
    brand: { id: number; name: string; slug: string } | null;
  }>;
  merchants: Array<{
    id: number;
    businessName: string;
    website: string | null;
    avatar: { id: number; url: string; original_name: string } | null;
  }>;
  categories: Array<{
    id: number;
    name: string;
    slug: string;
    type: 'category' | 'subcategory';
    categorySlug: string | null;
  }>;
  brands: Array<{ id: number; name: string; slug: string }>;
};

export type PopularBrand = {
  id: number;
  name: string;
  slug: string;
  isVerified: boolean;
  productCount: number;
  orderedQuantity: number;
};

export type RelatedSearch = {
  id: number;
  label: string;
  query: string;
  type: 'category' | 'subcategory' | 'brand';
};

export async function searchStorefront(query: string): Promise<StorefrontSearchResult> {
  const trimmedQuery = query.trim();
  if (!trimmedQuery) {
    return { query: '', products: [], merchants: [], categories: [], brands: [] };
  }
  return fetchApi<StorefrontSearchResult>(
    `/api/v1/storefront/search?q=${encodeURIComponent(trimmedQuery)}&limit=5`,
  );
}

export async function getPopularBrands(): Promise<PopularBrand[]> {
  if (API_MODE === 'mock') return [];
  return fetchApi<PopularBrand[]>('/api/v1/storefront/popular-brands');
}

export async function getRelatedSearches(): Promise<RelatedSearch[]> {
  if (API_MODE === 'mock') return [];
  return fetchApi<RelatedSearch[]>('/api/v1/storefront/related-searches');
}

export async function getShopCategories(): Promise<{ data: Category[] }> {
  if (API_MODE !== 'mock') {
    const response = await fetchApi<{ data: BackendCategory[] }>(
      '/api/v1/product-categories?limit=100&isActive=true&includeCounts=true',
    );
    return {
      data: mapBackendCategories(response.data),
    };
  }
  await delay(400);
  return { data: mockShopCategories };
}

export async function getShopMerchants(): Promise<{ data: Merchant[] }> {
  if (API_MODE !== 'mock') {
    const merchants = await fetchApi<Array<{
      id: number;
      businessName: string;
      website?: string | null;
      productCount?: string | number;
    }>>('/api/v1/storefront/merchants-spotlight');
    return {
      data: merchants.map((merchant) => ({
        id: String(merchant.id),
        name: merchant.businessName,
        legalName: merchant.businessName,
        merchantNo: `MER-${merchant.id}`,
        type: 'Own outlet',
        ownerName: merchant.businessName,
        address: '',
        city: '',
        state: '',
        phone: '',
        email: '',
        website: merchant.website ?? undefined,
        isVerified: true,
        status: 'Active',
        onboardedAt: '',
        settlementBank: { bankName: '', accountNumber: '', accountName: '' },
        settlementFrequency: 'Weekly',
        priceList: 'Default',
        discountLimit: 0,
        creditLimit: 0,
        salesPeriod: 0,
        ordersCount: 0,
        stockValue: 0,
        outstandingBalance: 0,
      })),
    };
  }
  await delay(400);
  // Storefront only lists active merchants (REQ-06-266).
  return { data: mockShopMerchants.filter(m => m.status === 'Active') };
}

/** `GET /merchants/directory` : search, filters, sort and pagination of 24 (Doc 06 §6.2). */
export async function getDirectoryMerchants(params: DirectoryParams = {}): Promise<DirectoryResult> {
  if (API_MODE !== 'mock') {
    const search = new URLSearchParams({
      page: String(params.page ?? 1),
      limit: String(params.pageSize ?? storefrontConfig.merchantDirectory.pageSize),
    });
    if (params.q) search.set('search', params.q);
    if (params.sort === 'newest') search.set('orderBy', 'createdAt:DESC');
    if (params.sort === 'newest') search.set('orderBy', 'createdAt:DESC');

    const response = await fetchApi<{
      data: Array<{
        id: number;
        business_name: string;
        business_address?: string | null;
        website?: string | null;
        bio?: string | null;
        merchant_type: 1 | 2 | 3;
        verified_at?: string | null;
        createdAt?: string;
        avatar?: { url: string } | null;
        banner?: { url: string } | null;
        rating?: number;
        reviewCount?: number;
        location?: { street_address: string; city: string; state: string; lga?: string | null } | null;
      }>;
      meta: {
        totalItems: number;
        totalPages: number;
        currentPage: number;
      };
    }>(`/api/v1/storefront/merchants?${search.toString()}`);

    return {
      data: response.data.map((merchant) => ({
        id: String(merchant.id),
        merchantNo: `MER-${merchant.id}`,
        name: merchant.business_name,
        legalName: merchant.business_name,
        type: merchant.merchant_type === 1 ? 'Own outlet' : merchant.merchant_type === 2 ? 'Franchise' : 'Partner',
        description: merchant.bio ?? undefined,
        isVerified: Boolean(merchant.verified_at),
        ownerName: '',
        phone: '',
        email: '',
        website: merchant.website ?? undefined,
        address: merchant.location?.street_address ?? merchant.business_address ?? '',
        city: merchant.location?.city ?? '',
        state: merchant.location?.state ?? '',
        lga: merchant.location?.lga ?? undefined,
        logoUrl: merchant.avatar?.url,
        bannerImage: merchant.banner?.url,
        settlementBank: { bankName: '', accountNumber: '', accountName: '' },
        settlementFrequency: 'Weekly',
        priceList: 'Default',
        discountLimit: 0,
        creditLimit: 0,
        status: 'Active',
        onboardedAt: merchant.createdAt ?? new Date().toISOString(),
        salesPeriod: 0,
        ordersCount: 0,
        stockValue: 0,
        outstandingBalance: 0,
        rating: Number(merchant.rating ?? 0),
        reviewCount: Number(merchant.reviewCount ?? 0),
        categoryPaths: [],
        spotlightScore: 0,
        isFeatured: false,
      })),
      meta: {
        page: response.meta.currentPage,
        total: response.meta.totalItems,
        totalPages: response.meta.totalPages,
      },
      facets: { states: [] },
    };
  }
  await delay(500);
  maybeInjectMockError('directory');
  return queryDirectory(mockShopMerchants, params, {
    pageSize: storefrontConfig.merchantDirectory.pageSize,
    defaultOrder: storefrontConfig.merchantDirectory.defaultOrder,
    spotlight: storefrontConfig.spotlight,
  });
}

/** `GET /merchants/meet-businesses` : spotlight-ordered merchants for the shop landing carousel (Doc 06 §6.1). */
export async function getMeetBusinesses(): Promise<{ data: DirectoryMerchant[] }> {
  const res = await getDirectoryMerchants({ sort: 'recommended', pageSize: storefrontConfig.meetBusinesses.limit });
  return { data: res.data };
}

export type ShopProductFilters = {
  categorySlug?: string;
  categoryId?: number;
  subcategoryId?: number;
  merchantId?: string;
  q?: string;
  minRating?: number;
  inStockOnly?: boolean;
  onSaleOnly?: boolean;
  sort?: 'recommended' | 'newest' | 'price-asc' | 'price-desc' | 'rating';
};

export async function getShopProducts(params?: ShopProductFilters): Promise<{ data: Product[] }> {
  const leafSlug = params?.categorySlug?.split('/').filter(Boolean).pop();

  if (API_MODE !== 'mock') {
    const search = new URLSearchParams({ limit: '100', includeVariants: 'true' });
    if (leafSlug && !params?.categoryId && !params?.subcategoryId) {
      search.set('categorySlug', leafSlug);
    }
    if (params?.merchantId) search.set('merchantId', params.merchantId);
    if (params?.categoryId) search.set('categoryId', String(params.categoryId));
    if (params?.subcategoryId) search.set('subcategoryId', String(params.subcategoryId));
    if (params?.q) search.set('search', params.q);
    if (params?.sort === 'rating') search.set('orderBy', 'ratings:DESC');
    if (params?.sort === 'newest') search.set('orderBy', 'createdAt:DESC');
    const response = await fetchApi<{ data: Parameters<typeof toProduct>[0][] }>(
      `/api/v1/storefront/products?${search.toString()}`,
    );
    let products = response.data.map(toProduct);
    if (params?.subcategoryId && products.some((p) => p.subcategoryId !== undefined)) {
      products = products.filter((p) => Number(p.subcategoryId) === params.subcategoryId);
    } else if (params?.categoryId && products.some((p) => p.category?.id !== undefined)) {
      products = products.filter((p) => Number(p.category?.id) === params.categoryId);
    } else if (leafSlug && products.some((p) => Boolean(p.category?.slug))) {
      products = products.filter((p) => p.category?.slug === leafSlug);
    }
    return { data: products };
  }
  await delay(600);
  let products = [...mockShopProducts];

  if (params?.subcategoryId) {
    products = products.filter((p) => Number(p.subcategoryId?.replace(/^sub-/, '')) === params.subcategoryId);
  } else if (params?.categoryId) {
    products = products.filter((p) => Number(p.category?.id) === params.categoryId);
  } else if (leafSlug) {
    const matchedCat = mockShopCategories.find((c) => c.slug === leafSlug);
    const childIds = matchedCat
      ? mockShopCategories.filter((c) => c.parentId === matchedCat.id).map((c) => c.id)
      : [];
    products = products.filter((p) => {
      if (p.category?.slug === leafSlug) return true;
      if (matchedCat && p.category?.id === matchedCat.id) return true;
      if (matchedCat && p.subcategoryId === matchedCat.id) return true;
      if (p.subcategoryId && childIds.includes(p.subcategoryId)) return true;
      return false;
    });
  }
  if (params?.merchantId) {
    products = products.filter(p => p.merchant?.id === params.merchantId);
  }
  if (params?.q) {
    const q = params.q.toLowerCase();
    products = products.filter(p => p.name.toLowerCase().includes(q) || p.description?.toLowerCase().includes(q));
  }
  if (params?.minRating) {
    products = products.filter(p => p.rating >= params.minRating!);
  }
  if (params?.inStockOnly) {
    products = products.filter(p => p.totalStock > 0);
  }
  if (params?.onSaleOnly) {
    products = products.filter(p => p.originalPrice && p.originalPrice > p.sellingPrice);
  }

  if (params?.sort) {
    products.sort((a, b) => {
      switch (params.sort) {
        case 'price-asc': return a.sellingPrice - b.sellingPrice;
        case 'price-desc': return b.sellingPrice - a.sellingPrice;
        case 'rating': return (b.rating || 0) - (a.rating || 0);
        case 'newest': return new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime();
        default: return 0;
      }
    });
  }

  return { data: products };
}

export async function getMerchantShopProducts(
  merchantId: string,
  params?: Omit<ShopProductFilters, 'merchantId'>,
): Promise<{ data: Product[] }> {
  if (API_MODE === 'mock') {
    return getShopProducts({ ...params, merchantId });
  }

  const search = new URLSearchParams({ limit: '100', includeVariants: 'true' });
  if (params?.q) search.set('search', params.q);
  if (params?.categoryId) search.set('categoryId', String(params.categoryId));
  if (params?.subcategoryId) search.set('subcategoryId', String(params.subcategoryId));
  if (params?.sort === 'rating') search.set('orderBy', 'ratings:DESC');
  if (params?.sort === 'newest') search.set('orderBy', 'createdAt:DESC');
  const response = await fetchApi<{ data: Parameters<typeof toProduct>[0][] }>(
    `/api/v1/storefront/merchants/${encodeURIComponent(merchantId)}/products?${search.toString()}`,
  );
  return { data: response.data.map(toProduct) };
}

export async function getShopProductBySlug(slug: string): Promise<{ data: Product }> {
  await delay(400);
  const product = mockShopProducts.find(p => p.slug === slug);
  if (!product) {
    throw new ApiError(404, 'Product not found', 'NOT_FOUND');
  }
  return { data: product };
}
