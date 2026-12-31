import React, { useMemo, useState } from 'react';
import {
  Plus,
  Search,
  Star,
  Pencil,
  Trash2,
  Copy,
  Eye,
  EyeOff,
  LayoutGrid,
  List,
  ShoppingBag,
} from 'lucide-react';
import type {
  Category,
  CommercialTag,
  Product,
  ProductImage,
  ProductStatus,
  ProductVariant,
} from '../../types/cms';
import {
  formatCurrency,
  getCategoryPathLabel,
  getProductTotalStock,
} from '../../utils/cmsLogic';
import {
  cardClassName,
  ConfirmDialog,
  EmptyState,
  inputClassName,
  SafeImage,
} from '../ui/Primitives';

interface ProductsViewProps {
  products: Product[];
  categories: Category[];
  tags: CommercialTag[];
  images: ProductImage[];
  variants: ProductVariant[];
  currencySymbol: string;
  showInventory: boolean;
  onCreate: () => void;
  onEdit: (productId: string) => void;
  onDuplicate: (productId: string) => void;
  onTogglePublish: (productId: string) => void;
  onToggleFeatured: (productId: string) => void;
  onDelete: (productId: string) => void;
}

export function ProductsView({
  products,
  categories,
  tags,
  images,
  variants,
  currencySymbol,
  showInventory,
  onCreate,
  onEdit,
  onDuplicate,
  onTogglePublish,
  onToggleFeatured,
  onDelete,
}: ProductsViewProps) {
  const [localSearch, setLocalSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | ProductStatus>('all');
  const [categoryFilter, setCategoryFilter] = useState<string>('all');
  const [viewMode, setViewMode] = useState<'table' | 'grid'>('table');
  const [deletingProduct, setDeletingProduct] = useState<Product | null>(null);

  const effectiveSearch = localSearch.trim().toLowerCase();

  const filtered = useMemo(() => {
    return products.filter((p) => {
      if (statusFilter !== 'all' && p.status !== statusFilter) return false;
      if (
        categoryFilter !== 'all' &&
        p.categoryId !== categoryFilter &&
        p.subcategoryId !== categoryFilter
      ) {
        return false;
      }
      if (effectiveSearch) {
        const hay = `${p.name} ${p.sku} ${p.brand} ${p.description}`.toLowerCase();
        if (!hay.includes(effectiveSearch)) return false;
      }
      return true;
    });
  }, [products, statusFilter, categoryFilter, effectiveSearch]);

  const getPrimaryImage = (productId: string) =>
    images.find((i) => i.productId === productId && i.isPrimary)?.url ??
    images.find((i) => i.productId === productId)?.url;

  return (
    <div className="space-y-5">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <p className="text-xs text-[#6B7280] dark:text-[#9CA3AF] tabular-nums">
            {products.length} productos ·{' '}
            {products.filter((p) => p.status === 'published').length} publicados ·{' '}
            {products.filter((p) => p.status === 'draft').length} en borrador
          </p>
          <h2 className="font-display text-2xl font-bold text-[#111827] dark:text-[#F1F5F2] tracking-tight mt-0.5">
            Catálogo de productos
          </h2>
        </div>

        <button
          type="button"
          onClick={onCreate}
          className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl text-sm font-semibold bg-[#95F09B] hover:bg-[#7AE682] text-[#122915] transition-colors whitespace-nowrap"
        >
          <Plus className="w-4 h-4" />
          Nuevo producto
        </button>
      </div>

      {/* Filters Toolbar */}
      <div className={`${cardClassName} p-4 flex flex-col lg:flex-row lg:items-center gap-3`}>
        <div className="relative flex-1 min-w-[200px]">
          <Search className="w-4 h-4 text-[#8A929A] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="search"
            value={localSearch}
            onChange={(e) => setLocalSearch(e.target.value)}
            placeholder="Filtrar por nombre, SKU o marca..."
            aria-label="Filtrar productos"
            className={`${inputClassName} pl-10`}
          />
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <div className="inline-flex items-center gap-1 p-1 rounded-xl bg-[#F2F3F4] dark:bg-[#1D2420]" role="tablist" aria-label="Estado de producto">
            {(
              [
                ['all', 'Todos'],
                ['published', 'Publicados'],
                ['draft', 'Borradores'],
              ] as const
            ).map(([key, label]) => (
              <button
                key={key}
                type="button"
                role="tab"
                aria-selected={statusFilter === key}
                onClick={() => setStatusFilter(key)}
                className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-colors whitespace-nowrap ${
                  statusFilter === key
                    ? 'bg-white dark:bg-[#121614] text-[#111827] dark:text-[#F1F5F2] shadow-xs'
                    : 'text-[#6B7280] hover:text-[#111827] dark:hover:text-[#F1F5F2]'
                }`}
              >
                {label}
              </button>
            ))}
          </div>

          <select
            value={categoryFilter}
            onChange={(e) => setCategoryFilter(e.target.value)}
            aria-label="Filtrar por categoría"
            className="rounded-xl bg-[#F2F3F4] dark:bg-[#1D2420] px-3 py-2 text-xs font-medium text-[#111827] dark:text-[#F1F5F2] max-w-[190px]"
          >
            <option value="all">Todas las categorías</option>
            {categories.map((c) => (
              <option key={c.id} value={c.id}>
                {c.parentId ? `— ${c.name}` : c.name}
              </option>
            ))}
          </select>

          <div className="inline-flex items-center gap-1 p-1 rounded-xl bg-[#F2F3F4] dark:bg-[#1D2420]">
            <button
              type="button"
              onClick={() => setViewMode('table')}
              aria-label="Vista tabla"
              className={`p-1.5 rounded-lg ${
                viewMode === 'table'
                  ? 'bg-white dark:bg-[#121614] text-[#111827] dark:text-[#F1F5F2] shadow-xs'
                  : 'text-[#6B7280]'
              }`}
            >
              <List className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={() => setViewMode('grid')}
              aria-label="Vista cuadrícula"
              className={`p-1.5 rounded-lg ${
                viewMode === 'grid'
                  ? 'bg-white dark:bg-[#121614] text-[#111827] dark:text-[#F1F5F2] shadow-xs'
                  : 'text-[#6B7280]'
              }`}
            >
              <LayoutGrid className="w-4 h-4" />
            </button>
          </div>
        </div>
      </div>

      {/* Empty state */}
      {filtered.length === 0 ? (
        <EmptyState
          icon={<ShoppingBag className="w-6 h-6" />}
          title={products.length === 0 ? 'Tu catálogo está vacío' : 'No hay coincidencias'}
          description={
            products.length === 0
              ? 'Crea tu primer producto para configurar fotografías, variantes y vista previa en tiempo real.'
              : 'Prueba cambiando los filtros de búsqueda, categoría o estado.'
          }
          actionLabel={products.length === 0 ? 'Crear primer producto' : undefined}
          onAction={products.length === 0 ? onCreate : undefined}
        />
      ) : viewMode === 'table' ? (
        <div className={`${cardClassName} overflow-hidden`}>
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="bg-[#F9FAFA] dark:bg-[#19201C] border-b border-[#ECEFEF] dark:border-[#232B26] text-left text-xs text-[#6B7280] dark:text-[#9CA3AF]">
                  <th className="py-3 px-4 font-medium">Producto</th>
                  <th className="py-3 px-3 font-medium">Categoría</th>
                  <th className="py-3 px-3 font-medium text-right">Precio</th>
                  {showInventory && (
                    <th className="py-3 px-3 font-medium text-right">Stock</th>
                  )}
                  <th className="py-3 px-3 font-medium">Estado</th>
                  <th className="py-3 px-4 font-medium text-right">Acciones</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#F0F2F1] dark:divide-[#202824]">
                {filtered.map((product) => {
                  const totalStock = getProductTotalStock(product, variants);
                  const productTags = tags
                    .filter((t) => product.tagIds.includes(t.id))
                    .map((t) => t.name)
                    .join(' · ');

                  return (
                    <tr
                      key={product.id}
                      className="hover:bg-[#F9FAF9] dark:hover:bg-[#19201C] transition-colors"
                    >
                      <td className="py-3 px-4">
                        <div className="flex items-center gap-3 min-w-[220px]">
                          <SafeImage
                            src={getPrimaryImage(product.id)}
                            alt={product.name}
                            fallbackLabel={product.name}
                            className="w-11 h-11 rounded-xl object-cover bg-[#EAEAEA] shrink-0"
                          />
                          <div className="min-w-0">
                            <button
                              type="button"
                              onClick={() => onEdit(product.id)}
                              className="font-medium text-[#111827] dark:text-[#F1F5F2] hover:underline truncate block max-w-[240px] text-left"
                            >
                              {product.name}
                            </button>
                            <div className="text-xs text-[#6B7280] dark:text-[#9CA3AF] truncate max-w-[240px]">
                              <span className="font-mono">{product.sku}</span>
                              {productTags ? ` · ${productTags}` : ''}
                            </div>
                          </div>
                        </div>
                      </td>

                      <td className="py-3 px-3 text-xs text-[#4B5563] dark:text-[#B6C0B9] whitespace-nowrap">
                        {getCategoryPathLabel(
                          product.subcategoryId || product.categoryId,
                          categories
                        )}
                      </td>

                      <td className="py-3 px-3 text-right font-mono tabular-nums whitespace-nowrap">
                        <div className="font-medium text-[#111827] dark:text-[#F1F5F2]">
                          {formatCurrency(product.price, currencySymbol)}
                        </div>
                        {product.previousPrice && product.previousPrice > product.price && (
                          <div className="text-[11px] text-[#8A929A] line-through">
                            {formatCurrency(product.previousPrice, currencySymbol)}
                          </div>
                        )}
                      </td>

                      {showInventory && (
                        <td className="py-3 px-3 text-right font-mono text-xs tabular-nums whitespace-nowrap">
                          <span
                            className={
                              totalStock <= 5
                                ? 'text-amber-700 dark:text-amber-400 font-semibold'
                                : 'text-[#374151] dark:text-[#CBD5CE]'
                            }
                          >
                            {totalStock} uds.
                          </span>
                        </td>
                      )}

                      <td className="py-3 px-3 text-xs whitespace-nowrap">
                        <span
                          className={
                            product.status === 'published'
                              ? 'text-[#1F6A27] dark:text-[#95F09B] font-medium'
                              : product.status === 'draft'
                                ? 'text-amber-700 dark:text-amber-400 font-medium'
                                : 'text-[#6B7280]'
                          }
                        >
                          {product.status === 'published'
                            ? 'Publicado'
                            : product.status === 'draft'
                              ? 'Borrador'
                              : 'Archivado'}
                        </span>
                      </td>

                      <td className="py-3 px-4 text-right whitespace-nowrap">
                        <div className="inline-flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() => onToggleFeatured(product.id)}
                            aria-label={`${product.featured ? 'Quitar destacado de' : 'Destacar'} ${product.name}`}
                            title={product.featured ? 'Quitar destacado' : 'Destacar'}
                            className={`p-1.5 rounded-lg hover:bg-[#F2F3F4] dark:hover:bg-[#232B26] ${
                              product.featured ? 'text-[#2CB33B]' : 'text-[#8A929A]'
                            }`}
                          >
                            <Star
                              className={`w-4 h-4 ${product.featured ? 'fill-[#95F09B]' : ''}`}
                            />
                          </button>
                          <button
                            type="button"
                            onClick={() => onTogglePublish(product.id)}
                            aria-label={`${product.status === 'published' ? 'Despublicar' : 'Publicar'} ${product.name}`}
                            title={product.status === 'published' ? 'Pasar a borrador' : 'Publicar'}
                            className="p-1.5 rounded-lg text-[#6B7280] hover:text-[#111827] dark:hover:text-white hover:bg-[#F2F3F4] dark:hover:bg-[#232B26]"
                          >
                            {product.status === 'published' ? (
                              <Eye className="w-4 h-4" />
                            ) : (
                              <EyeOff className="w-4 h-4" />
                            )}
                          </button>
                          <button
                            type="button"
                            onClick={() => onDuplicate(product.id)}
                            aria-label={`Duplicar ${product.name}`}
                            title="Duplicar"
                            className="p-1.5 rounded-lg text-[#6B7280] hover:text-[#111827] dark:hover:text-white hover:bg-[#F2F3F4] dark:hover:bg-[#232B26]"
                          >
                            <Copy className="w-4 h-4" />
                          </button>
                          <button
                            type="button"
                            onClick={() => onEdit(product.id)}
                            aria-label={`Editar ${product.name}`}
                            title="Editar"
                            className="p-1.5 rounded-lg text-[#6B7280] hover:text-[#111827] dark:hover:text-white hover:bg-[#F2F3F4] dark:hover:bg-[#232B26]"
                          >
                            <Pencil className="w-4 h-4" />
                          </button>
                          <button
                            type="button"
                            onClick={() => setDeletingProduct(product)}
                            aria-label={`Eliminar ${product.name}`}
                            title="Eliminar"
                            className="p-1.5 rounded-lg text-[#6B7280] hover:text-red-600 hover:bg-red-50 dark:hover:bg-red-950/40"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
          {filtered.map((product) => (
            <article key={product.id} className={`${cardClassName} overflow-hidden flex flex-col`}>
              <div className="aspect-square bg-[#EAEAEA] dark:bg-[#1E2521] overflow-hidden">
                <SafeImage
                  src={getPrimaryImage(product.id)}
                  alt={product.name}
                  fallbackLabel={product.name}
                  className="w-full h-full object-cover"
                />
              </div>
              <div className="p-4 flex-1 flex flex-col">
                <div className="text-xs text-[#6B7280] dark:text-[#9CA3AF] truncate">
                  {getCategoryPathLabel(product.categoryId, categories)} ·{' '}
                  {product.status === 'published' ? 'Publicado' : 'Borrador'}
                </div>
                <h3 className="mt-1 font-display text-sm font-semibold text-[#111827] dark:text-[#F1F5F2] line-clamp-1">
                  {product.name}
                </h3>
                <div className="mt-1 font-mono text-sm font-bold text-[#111827] dark:text-[#F1F5F2] tabular-nums">
                  {formatCurrency(product.price, currencySymbol)}
                </div>
                <div className="mt-4 pt-3 border-t border-[#ECEFEF] dark:border-[#242C27] flex items-center justify-between gap-2">
                  <button
                    type="button"
                    onClick={() => onEdit(product.id)}
                    className="text-xs font-semibold text-[#1F6A27] dark:text-[#95F09B] hover:underline"
                  >
                    Editar producto
                  </button>
                  <button
                    type="button"
                    onClick={() => setDeletingProduct(product)}
                    aria-label={`Eliminar ${product.name}`}
                    className="p-1.5 rounded-lg text-[#6B7280] hover:text-red-600"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            </article>
          ))}
        </div>
      )}

      <ConfirmDialog
        open={Boolean(deletingProduct)}
        title="Eliminar producto"
        description={`¿Seguro que deseas eliminar "${deletingProduct?.name}" junto con sus variantes y fotografías asociadas? Esta acción no se puede deshacer.`}
        confirmLabel="Eliminar producto"
        onCancel={() => setDeletingProduct(null)}
        onConfirm={() => {
          if (deletingProduct) onDelete(deletingProduct.id);
          setDeletingProduct(null);
        }}
      />
    </div>
  );
}
