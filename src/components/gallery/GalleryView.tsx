import React, { useMemo, useState } from 'react';
import { Images, Search } from 'lucide-react';
import type {
  Category,
  CommercialTag,
  Product,
  ProductImage,
  ProductVariant,
} from '../../types/cms';
import { getCategoryPathLabel, getProductTotalStock } from '../../utils/cmsLogic';
import { cardClassName, EmptyState, inputClassName } from '../ui/Primitives';
import { PublicProductCard } from '../products/PublicProductCard';

interface GalleryViewProps {
  products: Product[];
  images: ProductImage[];
  variants: ProductVariant[];
  categories: Category[];
  tags: CommercialTag[];
  currencySymbol: string;
  whatsappNumber: string;
  showStock: boolean;
  onRegisterWhatsappInquiry: (payload: {
    productId: string;
    productName: string;
    customerName: string;
    phone: string;
    color: string;
    size: string;
    message: string;
  }) => void;
}

export function GalleryView({
  products,
  images,
  variants,
  categories,
  tags,
  currencySymbol,
  whatsappNumber,
  showStock,
  onRegisterWhatsappInquiry,
}: GalleryViewProps) {
  const [selectedCategory, setSelectedCategory] = useState<string>('all');
  const [appliedCategory, setAppliedCategory] = useState<string>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [appliedQuery, setAppliedQuery] = useState('');

  const categoryOptions = useMemo(() => {
    const roots = categories
      .filter((c) => !c.parentId)
      .sort((a, b) => a.sortOrder - b.sortOrder);
    const ordered: Array<{ id: string; label: string }> = [];
    for (const root of roots) {
      ordered.push({ id: root.id, label: root.name });
      const children = categories
        .filter((c) => c.parentId === root.id)
        .sort((a, b) => a.sortOrder - b.sortOrder);
      for (const child of children) {
        ordered.push({ id: child.id, label: `— ${child.name}` });
      }
    }
    return ordered;
  }, [categories]);

  const filteredProducts = useMemo(() => {
    const q = appliedQuery.trim().toLowerCase();
    return products.filter((p) => {
      const matchesCat =
        appliedCategory === 'all' ||
        p.categoryId === appliedCategory ||
        p.subcategoryId === appliedCategory;
      if (!matchesCat) return false;
      if (!q) return true;
      return (
        p.name.toLowerCase().includes(q) ||
        p.sku.toLowerCase().includes(q) ||
        p.brand.toLowerCase().includes(q)
      );
    });
  }, [products, appliedCategory, appliedQuery]);

  const handleSearch = (e: React.FormEvent) => {
    e.preventDefault();
    setAppliedCategory(selectedCategory);
    setAppliedQuery(searchQuery);
  };

  const hasActiveFilters = appliedCategory !== 'all' || appliedQuery.trim() !== '';

  const handleResetFilters = () => {
    setSelectedCategory('all');
    setAppliedCategory('all');
    setSearchQuery('');
    setAppliedQuery('');
  };

  const activeCategoryLabel =
    appliedCategory === 'all'
      ? 'Todas las categorías'
      : getCategoryPathLabel(appliedCategory, categories);

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-2">
        <div>
          <p className="text-xs text-[#6B7280] dark:text-[#9CA3AF] tabular-nums">
            {filteredProducts.length}{' '}
            {filteredProducts.length === 1 ? 'producto' : 'productos'} · {activeCategoryLabel}
            {appliedQuery.trim() ? ` · "${appliedQuery.trim()}"` : ''}
          </p>
          <h2 className="font-display text-2xl font-bold text-[#111827] dark:text-[#F1F5F2] tracking-tight mt-0.5">
            Galería
          </h2>
        </div>

        {hasActiveFilters && (
          <button
            type="button"
            onClick={handleResetFilters}
            className="self-start sm:self-auto text-xs font-medium text-[#1F6A27] dark:text-[#95F09B] hover:underline"
          >
            Limpiar filtros
          </button>
        )}
      </div>

      {/* Full-width filter & search bar matching the previous card width */}
      <form
        onSubmit={handleSearch}
        className={`${cardClassName} p-4 grid grid-cols-1 md:grid-cols-12 gap-3 items-center`}
      >
        <div className="md:col-span-5 relative">
          <label htmlFor="gallery-product-search" className="sr-only">
            Buscar producto por nombre o SKU
          </label>
          <Search className="w-4 h-4 text-[#8A929A] pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            id="gallery-product-search"
            type="search"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Buscar producto por nombre, marca o SKU..."
            className={`${inputClassName} pl-10`}
          />
        </div>
        <div className="md:col-span-5">
          <label htmlFor="gallery-category-select" className="sr-only">
            Filtrar por categoría
          </label>
          <select
            id="gallery-category-select"
            value={selectedCategory}
            onChange={(e) => setSelectedCategory(e.target.value)}
            className={inputClassName}
          >
            <option value="all">Todas las categorías</option>
            {categoryOptions.map((opt) => (
              <option key={opt.id} value={opt.id}>
                {opt.label}
              </option>
            ))}
          </select>
        </div>
        <div className="md:col-span-2">
          <button
            type="submit"
            className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-[#95F09B] hover:bg-[#7AE682] text-[#122915] text-sm font-semibold transition-colors whitespace-nowrap"
          >
            <Search className="w-4 h-4" />
            Buscar
          </button>
        </div>
      </form>

      {filteredProducts.length === 0 ? (
        <EmptyState
          icon={<Images className="w-6 h-6" />}
          title="No se encontraron productos"
          description="Prueba con otro nombre o categoría y pulsa Buscar."
          actionLabel={hasActiveFilters ? 'Ver todos' : undefined}
          onAction={hasActiveFilters ? handleResetFilters : undefined}
        />
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-2 2xl:grid-cols-3 gap-5 auto-rows-fr">
          {filteredProducts.map((product) => {
            const productImgs = images.filter((img) => img.productId === product.id);
            const totalStock = getProductTotalStock(product, variants);
            const categoryLabel = getCategoryPathLabel(
              product.subcategoryId || product.categoryId,
              categories
            );

            return (
              <div key={product.id} className="flex flex-col h-full gap-2">
                <div className="flex-1 flex flex-col min-h-0">
                  <PublicProductCard
                    product={product}
                    categoryLabel={categoryLabel}
                    images={productImgs}
                    tags={tags}
                    currencySymbol={currencySymbol}
                    whatsappNumber={whatsappNumber}
                    viewMode="detail"
                    deviceMode="desktop"
                    totalStock={totalStock}
                    showStock={showStock}
                    onSimulateInquiry={(payload) =>
                      onRegisterWhatsappInquiry({
                        productId: product.id,
                        productName: product.name,
                        ...payload,
                      })
                    }
                  />
                </div>
                <div className="flex items-center justify-between px-1 text-[11px] text-[#6B7280] dark:text-[#9CA3AF] shrink-0">
                  <span className="font-mono">{product.sku}</span>
                  <span>
                    {product.status === 'published'
                      ? 'Publicado'
                      : product.status === 'archived'
                      ? 'Archivado'
                      : 'Borrador'}
                  </span>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
