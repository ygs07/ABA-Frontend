'use client';

import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { useRouter } from 'next/navigation';
import { useForm, Resolver } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { createProductSchema, CreateProductInput } from '@/features/products/schemas';
import { createProduct, createProductVariant, getProductBrands, updateProduct } from '@/features/products/api/products.api';
import { VARIANT_SIZE_UNITS } from '../variant-attribute-options';
import { PageHeader } from '@/components/patterns/PageHeader';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { toast } from 'sonner';
import { getCategoryHierarchy } from '@/features/category/api';
import { getMerchants } from '@/features/merchant/api';
import { useAuthStore } from '@/features/auth/store';
import { ProductImagesSection } from '@/features/products/components/ProductImagesSection';
import { ProductPricingSection } from '@/features/products/components/ProductPricingSection';
import { ProductVariantsSection } from '@/features/products/components/ProductVariantsSection';

export function ProductForm({ product }: { product?: import('../types').Product }) {
  const router = useRouter();
  const [isSubmitting, setIsSubmitting] = useState(false);
  const activeRole = useAuthStore((state) => state.activeRole);
  const canSelectVendor = !product && (activeRole === 'Admin' || activeRole === 'Super Admin');
  const { data: categoriesData } = useQuery({ queryKey: ['product-category-hierarchy'], queryFn: getCategoryHierarchy });
  const { data: brandsData } = useQuery({ queryKey: ['product-brands'], queryFn: getProductBrands });
  const { data: vendorsData } = useQuery({ queryKey: ['vendors'], queryFn: getMerchants, enabled: canSelectVendor });

  const { register, control, handleSubmit, watch, setValue, formState: { errors, dirtyFields } } = useForm<CreateProductInput>({
    resolver: zodResolver(createProductSchema) as Resolver<CreateProductInput>,
    defaultValues: {
      type: 'Finished good',
      condition: 1,
      status: activeRole === 'Merchant' ? 'Active' : 'Draft',
      cost: 0,
      sellingPrice: 0,
      images: [],
      hasVariants: false,
      trackInventory: true,
      priceIncludesTax: true,
      ...(product && {
        name: product.name, description: product.description ?? '', type: product.type,
        condition: product.condition, status: product.status, categoryId: product.category?.id ?? '',
        subcategoryId: product.subcategoryId ?? '', brandId: product.brandId ?? '',
        unitOfMeasure: product.unitOfMeasure, cost: product.price / 100,
        sellingPrice: product.sellingPrice / 100, reorderLevel: product.reorderLevel,
        reorderQuantity: product.reorderQuantity,
        hasVariants: Boolean(product.variants?.length),
        variants: product.variants?.map((variant) => {
          const size = variant.attributes?.find(({ name }) => /^size$/i.test(name))?.value ?? '';
          const sizeUnit = VARIANT_SIZE_UNITS.find((unit) => size.endsWith(' ' + unit)) ?? '';
          return {
            variantId: variant.id,
            name: variant.name,
            sku: variant.sku,
            barcode: variant.barcode ?? '',
            size: sizeUnit ? size.slice(0, -sizeUnit.length - 1) : size,
            sizeUnit,
            color: variant.attributes?.find(({ name }) => /^(color|colour)$/i.test(name))?.value ?? '',
            cost: (variant.cost ?? 0) / 100,
            price: variant.price / 100,
            isActive: variant.isActive,
            reorderLevel: variant.reorderLevel,
          };
        }),
      }),
    }
  });

  const type = watch('type');
  const hasVariants = watch('hasVariants');
  const cost = watch('cost');
  const sellingPrice = watch('sellingPrice');
  const images = watch('images') || [];
  const selectedCategoryId = watch('categoryId');
  const selectedCategory = categoriesData?.data.find((category) => String(category.id) === selectedCategoryId);

  const onSubmit = async (data: CreateProductInput) => {
    setIsSubmitting(true);
    try {
      const newProduct = product
        ? await updateProduct(product.id, {
            name: data.name, description: data.description, condition: data.condition === 2 ? 2 : 1,
            categoryId: Number(data.categoryId), subcategoryId: Number(data.subcategoryId) || null,
            brandId: Number(data.brandId) || null, baseCostPrice: data.cost,
            baseSellingPrice: data.sellingPrice, baseUnitOfMeasurement: data.unitOfMeasure,
            type: data.type, reorderLevel: data.reorderLevel, reorderQuantity: data.reorderQuantity,
            isActive: data.status === 'Active',
          }, await Promise.all((data.images ?? []).map(async (url) => (await fetch(url)).blob())))
        : await createProduct(data);
      if (product) {
        setValue('images', []);
        for (const [index, variant] of (data.hasVariants ? data.variants ?? [] : []).entries()) {
          if (variant.variantId && !dirtyFields.variants?.[index]) continue;
          const existing = product.variants?.find(({ id }) => id === variant.variantId);
          const saved = await createProductVariant(product.id, {
            ...variant,
            costPrice: variant.cost,
            existingAttributes: Object.fromEntries((existing?.attributes ?? [])
              .filter(({ name }) => !/^(size|color|colour)$/i.test(name))
              .map(({ name, value }) => [name, value])),
          }, variant.variantId);
          setValue(`variants.${index}.variantId`, saved.id);
        }
      }
      toast.success(product ? 'Product updated successfully' : 'Product created successfully');
      router.push(`/erp/products/${newProduct.id}`);
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Failed to create product';
      toast.error(msg);
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="space-y-6 max-w-5xl pb-20">
      <PageHeader
        title={product ? 'Edit Product' : 'Add Product'}
        description={product ? 'Update your catalogue item.' : 'Create a new item in the catalogue.'}
        backHref="/erp/products"
      />

      <form onSubmit={handleSubmit(onSubmit)} className="space-y-8">

        {/* A. Basic Information */}
        <div className="bg-surface rounded-xl border border-border overflow-hidden">
          <div className="bg-surface-2 px-6 py-4 border-b border-border">
            <h3 className="font-medium text-lg">Basic Information</h3>
          </div>
          <div className="p-6 space-y-6">
            <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
              <div className="space-y-2">
                <label className="text-sm font-medium">Product Type <span className="text-error">*</span></label>
                <select {...register('type')} className="w-full flex h-10 rounded-md border border-border bg-surface px-3 py-2 text-sm focus-visible:outline-none">
                  <option value="Finished good">Finished good</option>
                  <option value="Raw material">Raw material</option>
                  <option value="Service">Service</option>
                  <option value="Bundle">Bundle</option>
                </select>
              </div>
              <div className="space-y-2">
                <label className="text-sm font-medium">Status <span className="text-error">*</span></label>
                <select {...register('status')} className="w-full flex h-10 rounded-md border border-border bg-surface px-3 py-2 text-sm focus-visible:outline-none">
                  <option value="Draft">Draft</option>
                  <option value="Active">Active</option>
                </select>
              </div>
              <div className="space-y-2">
                <label className="text-sm font-medium">Condition <span className="text-error">*</span></label>
                <select {...register('condition', { valueAsNumber: true })} className="w-full flex h-10 rounded-md border border-border bg-surface px-3 py-2 text-sm focus-visible:outline-none">
                  <option value={1}>Brand New</option>
                  <option value={2}>Used</option>
                </select>
                {errors.condition?.message && <p className="text-sm text-error">{errors.condition.message}</p>}
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              <div className="space-y-2">
                <label className="text-sm font-medium">Product Name <span className="text-error">*</span></label>
                <Input {...register('name')} placeholder="e.g. Premium Cotton T-Shirt" error={errors.name?.message} />
              </div>
              {canSelectVendor && (
                <div className="space-y-2">
                  <label className="text-sm font-medium">Vendor</label>
                  <select {...register('vendorId')} className="w-full flex h-10 rounded-md border border-border bg-surface px-3 py-2 text-sm">
                    <option value="">Select a vendor</option>
                    {vendorsData?.data.map((vendor) => <option key={vendor.id} value={vendor.id}>{vendor.name}</option>)}
                  </select>
                </div>
              )}
            </div>

            <div className="grid grid-cols-1 md:grid-cols-4 gap-6">
              <div className="space-y-2">
                <label className="text-sm font-medium">Category <span className="text-error">*</span></label>
                <select {...register('categoryId', { onChange: () => setValue('subcategoryId', '') })} value={selectedCategoryId ?? ''} className="w-full flex h-10 rounded-md border border-border bg-surface px-3 py-2 text-sm">
                  <option value="">Select a category</option>
                  {categoriesData?.data.map((category) => <option key={category.id} value={category.id}>{category.name}</option>)}
                </select>
                {errors.categoryId?.message && <p className="text-sm text-error">{errors.categoryId.message}</p>}
              </div>
              <div className="space-y-2">
                <label className="text-sm font-medium">Subcategory <span className="text-text-muted">(Optional)</span></label>
                <select
                  {...register('subcategoryId')}
                  value={watch('subcategoryId') ?? ''}
                  disabled={!selectedCategory}
                  className="w-full flex h-10 rounded-md border border-border bg-surface px-3 py-2 text-sm disabled:cursor-not-allowed disabled:opacity-60"
                >
                  <option value="">{selectedCategory ? 'Select a subcategory' : 'Select a category first'}</option>
                  {selectedCategory?.subcategories.map((subcategory) => (
                    <option key={subcategory.id} value={subcategory.id}>{subcategory.name}</option>
                  ))}
                </select>
                {errors.subcategoryId?.message && <p className="text-sm text-error">{errors.subcategoryId.message}</p>}
              </div>
              <div className="space-y-2">
                <label className="text-sm font-medium">Unit of Measure <span className="text-error">*</span></label>
                <select {...register('unitOfMeasure')} className="w-full flex h-10 rounded-md border border-border bg-surface px-3 py-2 text-sm">
                  <option value="">Select a unit</option>
                  {product?.unitOfMeasure && !['piece', 'pair', 'pack', 'box', 'set', 'dozen', 'kg', 'g', 'litre', 'ml', 'metre', 'cm'].includes(product.unitOfMeasure) && (
                    <option value={product.unitOfMeasure}>{product.unitOfMeasure}</option>
                  )}
                  <option value="piece">Piece</option>
                  <option value="pair">Pair</option>
                  <option value="pack">Pack</option>
                  <option value="box">Box</option>
                  <option value="set">Set</option>
                  <option value="dozen">Dozen</option>
                  <option value="kg">Kilogram (kg)</option>
                  <option value="g">Gram (g)</option>
                  <option value="litre">Litre</option>
                  <option value="ml">Millilitre (ml)</option>
                  <option value="metre">Metre</option>
                  <option value="cm">Centimetre (cm)</option>
                </select>
                {errors.unitOfMeasure?.message && <p className="text-sm text-error">{errors.unitOfMeasure.message}</p>}
              </div>
              <div className="space-y-2">
                <label className="text-sm font-medium">Brand (Optional)</label>
                <select {...register('brandId')} value={watch('brandId') ?? ''} className="w-full flex h-10 rounded-md border border-border bg-surface px-3 py-2 text-sm">
                  <option value="">No brand</option>
                  {brandsData?.data.map((productBrand) => (
                    <option key={productBrand.id} value={productBrand.id}>
                      {productBrand.name}{productBrand.is_verified ? ' ✓' : ''}
                    </option>
                  ))}
                </select>
                {errors.brandId?.message && <p className="text-sm text-error">{errors.brandId.message}</p>}
              </div>
            </div>
          </div>
        </div>

        <label className="block space-y-2 text-sm font-medium">
          <span>Description</span>
          <textarea {...register('description')} maxLength={2000} className="min-h-28 w-full rounded-md border border-border bg-surface p-3" />
          {errors.description?.message && <span className="text-error">{errors.description.message}</span>}
        </label>

        {/* B. Product Images & Media */}
        <ProductImagesSection
          existingImages={product?.images}
          optional={Boolean(product)}
          images={images}
          onChange={(newImages) => setValue('images', newImages)}
          disabled={isSubmitting}
        />

        {/* C. Pricing */}
        <ProductPricingSection
          type={type}
          cost={cost}
          sellingPrice={sellingPrice}
          register={register}
          errors={errors}
        />

        {/* D. Variants */}
        <ProductVariantsSection
          editing={Boolean(product)}
          type={type}
          hasVariants={hasVariants}
          cost={cost}
          sellingPrice={sellingPrice}
          register={register}
          control={control}
        />

        {/* E. Inventory Settings */}
        {type !== 'Service' && (
          <div className="bg-surface rounded-xl border border-border overflow-hidden">
            <div className="bg-surface-2 px-6 py-4 border-b border-border">
              <h3 className="font-medium text-lg">Inventory Settings</h3>
            </div>
            <div className="p-6 space-y-6">
              <label className="flex items-center gap-2 cursor-pointer">
                <input type="checkbox" {...register('trackInventory')} className="rounded border-border text-primary focus:ring-primary" />
                <span className="text-sm font-medium">Track inventory for this product</span>
              </label>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                <div className="space-y-2">
                  <label className="text-sm font-medium">Reorder Level</label>
                  <Input type="number" {...register('reorderLevel')} min="0" error={errors.reorderLevel?.message} />
                  <p className="text-xs text-text-muted">System will warn when stock drops below this level.</p>
                </div>
                <div className="space-y-2">
                  <label className="text-sm font-medium">Reorder Quantity</label>
                  <Input type="number" {...register('reorderQuantity')} min="0" error={errors.reorderQuantity?.message} />
                </div>
              </div>
            </div>
          </div>
        )}

        <div className="flex items-center gap-4 border-t border-border pt-6">
          <Button type="button" variant="outline" onClick={() => router.push('/erp/products')} disabled={isSubmitting}>
            Cancel
          </Button>
          <Button type="submit" disabled={isSubmitting}>
            {isSubmitting ? 'Saving...' : 'Save Product'}
          </Button>
        </div>

      </form>
    </div>
  );
}
