import React, { useState } from 'react';
import {
  Plus,
  Pencil,
  Trash2,
  FolderTree,
  FolderOpen,
  Tag,
} from 'lucide-react';
import type {
  Category,
  CommercialTag,
  Product,
} from '../../types/cms';
import {
  countProductsInCategory,
  createId,
  slugify,
} from '../../utils/cmsLogic';
import {
  cardClassName,
  ConfirmDialog,
  EmptyState,
  inputClassName,
  labelClassName,
} from '../ui/Primitives';

interface CategoriesViewProps {
  categories: Category[];
  tags: CommercialTag[];
  products: Product[];
  globalSearch: string;
  onSaveCategory: (cat: Category) => void;
  onDeleteCategory: (id: string, reassignToId?: string) => void;
  onSaveTag: (tag: CommercialTag) => void;
  onDeleteTag: (id: string) => void;
}

export function CategoriesView({
  categories,
  tags,
  products,
  globalSearch,
  onSaveCategory,
  onDeleteCategory,
  onSaveTag,
  onDeleteTag,
}: CategoriesViewProps) {
  const [tab, setTab] = useState<'categories' | 'subcategories' | 'tags'>('categories');

  // Category (parent) form state
  const [editingCatId, setEditingCatId] = useState<string | null>(null);
  const [catName, setCatName] = useState('');
  const [catDesc, setCatDesc] = useState('');
  const [catError, setCatError] = useState('');

  // Subcategory form state
  const [editingSubId, setEditingSubId] = useState<string | null>(null);
  const [subName, setSubName] = useState('');
  const [subParentId, setSubParentId] = useState('');
  const [subDesc, setSubDesc] = useState('');
  const [subError, setSubError] = useState('');

  // Delete confirmation modal
  const [deletingCat, setDeletingCat] = useState<Category | null>(null);
  const [reassignTargetId, setReassignTargetId] = useState('');

  // Tag form state
  const [tagName, setTagName] = useState('');
  const [tagTone, setTagTone] = useState<CommercialTag['tone']>('mint');
  const [deletingTag, setDeletingTag] = useState<CommercialTag | null>(null);

  const rootCategories = categories.filter((c) => !c.parentId);
  const subcategories = categories.filter((c) => Boolean(c.parentId));
  const query = globalSearch.trim().toLowerCase();

  const filteredRootCategories = query
    ? rootCategories.filter((cat) => {
        const matchesSelf = `${cat.name} ${cat.description}`.toLowerCase().includes(query);
        const matchesChild = subcategories
          .filter((s) => s.parentId === cat.id)
          .some((s) => `${s.name} ${s.description}`.toLowerCase().includes(query));
        return matchesSelf || matchesChild;
      })
    : rootCategories;

  const filteredSubcategories = query
    ? subcategories.filter((sub) => {
        const parent = rootCategories.find((c) => c.id === sub.parentId);
        return `${sub.name} ${sub.description} ${parent?.name ?? ''}`
          .toLowerCase()
          .includes(query);
      })
    : subcategories;

  const filteredTags = query
    ? tags.filter((tag) => `${tag.name} ${tag.slug}`.toLowerCase().includes(query))
    : tags;

  const effectiveSubParentId =
    subParentId && rootCategories.some((c) => c.id === subParentId)
      ? subParentId
      : rootCategories[0]?.id ?? '';

  const resetCatForm = () => {
    setEditingCatId(null);
    setCatName('');
    setCatDesc('');
    setCatError('');
  };

  const resetSubForm = () => {
    setEditingSubId(null);
    setSubName('');
    setSubParentId(rootCategories[0]?.id ?? '');
    setSubDesc('');
    setSubError('');
  };

  const handleCatSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = catName.trim();
    if (!trimmed) {
      setCatError('El nombre de la categoría es obligatorio.');
      return;
    }
    const existing = editingCatId ? categories.find((c) => c.id === editingCatId) : undefined;
    const category: Category = {
      id: existing?.id ?? createId('cat'),
      name: trimmed,
      slug: slugify(trimmed),
      description: catDesc.trim(),
      parentId: null,
      sortOrder: existing?.sortOrder ?? categories.length + 1,
      active: true,
      createdAt: existing?.createdAt ?? new Date().toISOString(),
    };
    onSaveCategory(category);
    resetCatForm();
  };

  const handleSubSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = subName.trim();
    if (!trimmed) {
      setSubError('El nombre de la subcategoría es obligatorio.');
      return;
    }
    if (!effectiveSubParentId) {
      setSubError('Primero crea una categoría principal.');
      return;
    }
    const existing = editingSubId ? categories.find((c) => c.id === editingSubId) : undefined;
    const subcategory: Category = {
      id: existing?.id ?? createId('cat'),
      name: trimmed,
      slug: slugify(trimmed),
      description: subDesc.trim(),
      parentId: effectiveSubParentId,
      sortOrder: existing?.sortOrder ?? categories.length + 1,
      active: true,
      createdAt: existing?.createdAt ?? new Date().toISOString(),
    };
    onSaveCategory(subcategory);
    resetSubForm();
  };

  const startEditCategory = (cat: Category) => {
    if (cat.parentId) {
      setTab('subcategories');
      setEditingSubId(cat.id);
      setSubName(cat.name);
      setSubParentId(cat.parentId);
      setSubDesc(cat.description);
      setSubError('');
    } else {
      setTab('categories');
      setEditingCatId(cat.id);
      setCatName(cat.name);
      setCatDesc(cat.description);
      setCatError('');
    }
  };

  const openDeleteCategory = (cat: Category) => {
    const others = rootCategories.filter((c) => c.id !== cat.id);
    setReassignTargetId(others[0]?.id ?? '');
    setDeletingCat(cat);
  };

  const handleTagSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = tagName.trim();
    if (!trimmed) return;
    onSaveTag({
      id: createId('tag'),
      name: trimmed,
      slug: slugify(trimmed),
      tone: tagTone,
      active: true,
    });
    setTagName('');
  };

  const isDeletingParent = Boolean(deletingCat && !deletingCat.parentId);
  const associatedProductsCount = deletingCat
    ? countProductsInCategory(products, deletingCat.id)
    : 0;
  const needsReassignment = Boolean(isDeletingParent && associatedProductsCount > 0);
  const availableReassignTargets = deletingCat
    ? rootCategories.filter((c) => c.id !== deletingCat.id)
    : [];

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <p className="text-xs text-[#6B7280] dark:text-[#9CA3AF] tabular-nums">
            {rootCategories.length} {rootCategories.length === 1 ? 'categoría' : 'categorías'} ·{' '}
            {subcategories.length} {subcategories.length === 1 ? 'subcategoría' : 'subcategorías'} ·{' '}
            {tags.length} {tags.length === 1 ? 'etiqueta' : 'etiquetas'}
          </p>
          <h2 className="font-display text-2xl font-bold text-[#111827] dark:text-[#F1F5F2] tracking-tight mt-0.5">
            Categorías y etiquetas
          </h2>
        </div>

        <div
          className="inline-flex items-center gap-1 p-1 rounded-xl bg-white dark:bg-[#151A17] border border-[#E5EAE7] dark:border-[#242C27]"
          role="tablist"
          aria-label="Secciones de categorías"
        >
          {(
            [
              ['categories', 'Categorías', FolderTree],
              ['subcategories', 'Subcategorías', FolderOpen],
              ['tags', 'Etiquetas', Tag],
            ] as const
          ).map(([id, label, Icon]) => (
            <button
              key={id}
              type="button"
              role="tab"
              aria-selected={tab === id}
              onClick={() => setTab(id)}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium transition-colors whitespace-nowrap ${
                tab === id
                  ? 'bg-[#95F09B] text-[#122915]'
                  : 'text-[#6B7280] hover:text-[#111827] dark:hover:text-[#F1F5F2]'
              }`}
            >
              <Icon className="w-3.5 h-3.5" />
              {label}
            </button>
          ))}
        </div>
      </div>

      {/* CATEGORIES TAB */}
      {tab === 'categories' && (
        <div className="grid grid-cols-1 xl:grid-cols-12 gap-5 items-start">
          <form onSubmit={handleCatSubmit} className={`${cardClassName} p-5 xl:col-span-4 space-y-4`}>
            <h3 className="font-display text-base font-semibold text-[#111827] dark:text-[#F1F5F2]">
              {editingCatId ? 'Editar categoría' : 'Nueva categoría'}
            </h3>
            <div>
              <label htmlFor="cat-name" className={labelClassName}>
                Nombre *
              </label>
              <input
                id="cat-name"
                type="text"
                value={catName}
                onChange={(e) => setCatName(e.target.value)}
                placeholder="Ej. Vestidos y Monos"
                className={inputClassName}
              />
            </div>
            <div>
              <label htmlFor="cat-desc" className={labelClassName}>
                Descripción
              </label>
              <textarea
                id="cat-desc"
                rows={3}
                value={catDesc}
                onChange={(e) => setCatDesc(e.target.value)}
                placeholder="Breve resumen para el catálogo..."
                className={inputClassName}
              />
            </div>
            {catError && (
              <p className="text-xs text-red-600 dark:text-red-400">{catError}</p>
            )}
            <div className="flex items-center gap-2 pt-1">
              <button
                type="submit"
                className="flex-1 inline-flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-xl bg-[#95F09B] hover:bg-[#7AE682] text-[#122915] text-sm font-semibold whitespace-nowrap"
              >
                <Plus className="w-4 h-4" />
                {editingCatId ? 'Guardar cambios' : 'Crear categoría'}
              </button>
              {editingCatId && (
                <button
                  type="button"
                  onClick={resetCatForm}
                  className="px-3.5 py-2.5 rounded-xl border border-[#DCE2DE] dark:border-[#2A342E] text-xs font-medium text-[#374151] dark:text-[#D1D8D3]"
                >
                  Cancelar
                </button>
              )}
            </div>
          </form>

          <div className="xl:col-span-8">
            {filteredRootCategories.length === 0 ? (
              <EmptyState
                icon={<FolderTree className="w-6 h-6" />}
                title={query ? 'Sin categorías coincidentes' : 'Sin categorías creadas'}
                description={
                  query
                    ? `No se encontraron categorías ni subcategorías para "${globalSearch.trim()}".`
                    : 'Crea tu primera categoría principal para organizar los productos de la tienda.'
                }
              />
            ) : (
              <div className={`${cardClassName} divide-y divide-[#ECEFEF] dark:divide-[#232B26] overflow-hidden`}>
                {filteredRootCategories.map((cat) => {
                  const childSubs = subcategories.filter((s) => s.parentId === cat.id);
                  const totalCount = products.filter(
                    (p) =>
                      p.categoryId === cat.id ||
                      childSubs.some((sub) => p.subcategoryId === sub.id)
                  ).length;

                  return (
                    <div key={cat.id} className="p-4 sm:p-5">
                      <div className="flex items-start justify-between gap-3">
                        <div className="min-w-0">
                          <div className="flex flex-wrap items-baseline gap-2.5">
                            <h4 className="font-display text-sm font-semibold text-[#111827] dark:text-[#F1F5F2]">
                              {cat.name}
                            </h4>
                            <span className="text-xs text-[#6B7280] dark:text-[#9CA3AF] tabular-nums">
                              {totalCount} {totalCount === 1 ? 'producto' : 'productos'}
                            </span>
                          </div>
                          {cat.description && (
                            <p className="text-xs text-[#6B7280] dark:text-[#9CA3AF] mt-1">
                              {cat.description}
                            </p>
                          )}
                        </div>

                        <div className="inline-flex items-center gap-1 shrink-0">
                          <button
                            type="button"
                            aria-label={`Editar ${cat.name}`}
                            onClick={() => startEditCategory(cat)}
                            className="p-1.5 rounded-lg text-[#6B7280] hover:text-[#111827] dark:hover:text-white hover:bg-[#F2F3F4] dark:hover:bg-[#1E2621]"
                          >
                            <Pencil className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            aria-label={`Eliminar ${cat.name}`}
                            onClick={() => openDeleteCategory(cat)}
                            className="p-1.5 rounded-lg text-[#6B7280] hover:text-red-600 hover:bg-red-50 dark:hover:bg-red-950/30"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </div>

                      {childSubs.length > 0 && (
                        <ul className="mt-3 pl-4 border-l-2 border-[#E2ECE4] dark:border-[#263429] space-y-2">
                          {childSubs.map((sub) => {
                            const subCount = countProductsInCategory(products, sub.id);
                            return (
                              <li
                                key={sub.id}
                                className="flex items-center justify-between gap-3 py-1"
                              >
                                <div className="min-w-0">
                                  <span className="text-xs font-medium text-[#374151] dark:text-[#D1D8D3]">
                                    {sub.name}
                                  </span>
                                  <span className="ml-2 text-xs text-[#8A929A] tabular-nums">
                                    {subCount} {subCount === 1 ? 'producto' : 'productos'}
                                  </span>
                                </div>
                                <div className="inline-flex items-center gap-1 shrink-0">
                                  <button
                                    type="button"
                                    aria-label={`Editar ${sub.name}`}
                                    onClick={() => startEditCategory(sub)}
                                    className="p-1 rounded-lg text-[#6B7280] hover:text-[#111827] dark:hover:text-white"
                                  >
                                    <Pencil className="w-3.5 h-3.5" />
                                  </button>
                                  <button
                                    type="button"
                                    aria-label={`Eliminar ${sub.name}`}
                                    onClick={() => openDeleteCategory(sub)}
                                    className="p-1 rounded-lg text-[#6B7280] hover:text-red-600"
                                  >
                                    <Trash2 className="w-3.5 h-3.5" />
                                  </button>
                                </div>
                              </li>
                            );
                          })}
                        </ul>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      )}

      {/* SUBCATEGORIES TAB */}
      {tab === 'subcategories' && (
        <div className="grid grid-cols-1 xl:grid-cols-12 gap-5 items-start">
          <form onSubmit={handleSubSubmit} className={`${cardClassName} p-5 xl:col-span-4 space-y-4`}>
            <h3 className="font-display text-base font-semibold text-[#111827] dark:text-[#F1F5F2]">
              {editingSubId ? 'Editar subcategoría' : 'Nueva subcategoría'}
            </h3>
            <div>
              <label htmlFor="sub-name" className={labelClassName}>
                Nombre *
              </label>
              <input
                id="sub-name"
                type="text"
                value={subName}
                onChange={(e) => setSubName(e.target.value)}
                placeholder="Ej. Chaquetas Acolchadas"
                className={inputClassName}
              />
            </div>
            <div>
              <label htmlFor="sub-parent" className={labelClassName}>
                Categoría padre *
              </label>
              <select
                id="sub-parent"
                value={effectiveSubParentId}
                onChange={(e) => setSubParentId(e.target.value)}
                className={inputClassName}
              >
                {rootCategories.length === 0 ? (
                  <option value="">Crea primero una categoría principal</option>
                ) : (
                  rootCategories.map((cat) => (
                    <option key={cat.id} value={cat.id}>
                      {cat.name}
                    </option>
                  ))
                )}
              </select>
            </div>
            <div>
              <label htmlFor="sub-desc" className={labelClassName}>
                Descripción (opcional)
              </label>
              <textarea
                id="sub-desc"
                rows={2}
                value={subDesc}
                onChange={(e) => setSubDesc(e.target.value)}
                placeholder="Breve detalle de la subcategoría..."
                className={inputClassName}
              />
            </div>
            {subError && (
              <p className="text-xs text-red-600 dark:text-red-400">{subError}</p>
            )}
            <div className="flex items-center gap-2 pt-1">
              <button
                type="submit"
                disabled={rootCategories.length === 0}
                className="flex-1 inline-flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-xl bg-[#95F09B] hover:bg-[#7AE682] text-[#122915] text-sm font-semibold whitespace-nowrap disabled:opacity-50"
              >
                <Plus className="w-4 h-4" />
                {editingSubId ? 'Guardar cambios' : 'Crear subcategoría'}
              </button>
              {editingSubId && (
                <button
                  type="button"
                  onClick={resetSubForm}
                  className="px-3.5 py-2.5 rounded-xl border border-[#DCE2DE] dark:border-[#2A342E] text-xs font-medium text-[#374151] dark:text-[#D1D8D3]"
                >
                  Cancelar
                </button>
              )}
            </div>
          </form>

          <div className="xl:col-span-8">
            {filteredSubcategories.length === 0 ? (
              <EmptyState
                icon={<FolderOpen className="w-6 h-6" />}
                title={query ? 'Sin subcategorías coincidentes' : 'Sin subcategorías creadas'}
                description={
                  query
                    ? `No se encontraron subcategorías para "${globalSearch.trim()}".`
                    : 'Enlaza subcategorías a tus categorías principales para organizar mejor el catálogo.'
                }
              />
            ) : (
              <div className={`${cardClassName} overflow-hidden`}>
                <div className="overflow-x-auto">
                  <table className="w-full text-sm">
                    <thead>
                      <tr className="bg-[#F9FAFA] dark:bg-[#19201C] border-b border-[#ECEFEF] dark:border-[#232B26] text-left text-xs text-[#6B7280] dark:text-[#9CA3AF]">
                        <th className="py-3 px-4 font-medium">Subcategoría</th>
                        <th className="py-3 px-3 font-medium">Categoría padre</th>
                        <th className="py-3 px-3 font-medium text-right">Productos</th>
                        <th className="py-3 px-4 font-medium text-right">Acciones</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#F0F2F1] dark:divide-[#202824]">
                      {filteredSubcategories.map((sub) => {
                        const parent = categories.find((c) => c.id === sub.parentId);
                        const count = countProductsInCategory(products, sub.id);
                        return (
                          <tr key={sub.id} className="hover:bg-[#F9FAF9] dark:hover:bg-[#19201C]">
                            <td className="py-3 px-4">
                              <div className="font-medium text-[#111827] dark:text-[#F1F5F2]">
                                {sub.name}
                              </div>
                              {sub.description && (
                                <div className="text-xs text-[#6B7280] dark:text-[#9CA3AF] truncate max-w-[260px]">
                                  {sub.description}
                                </div>
                              )}
                            </td>
                            <td className="py-3 px-3 text-xs text-[#374151] dark:text-[#CBD5CE] whitespace-nowrap">
                              {parent?.name ?? 'Sin categoría'}
                            </td>
                            <td className="py-3 px-3 text-right font-mono text-xs tabular-nums text-[#374151] dark:text-[#CBD5CE]">
                              {count}
                            </td>
                            <td className="py-3 px-4 text-right whitespace-nowrap">
                              <div className="inline-flex items-center gap-1">
                                <button
                                  type="button"
                                  aria-label={`Editar ${sub.name}`}
                                  onClick={() => startEditCategory(sub)}
                                  className="p-1.5 rounded-lg text-[#6B7280] hover:text-[#111827] dark:hover:text-white"
                                >
                                  <Pencil className="w-3.5 h-3.5" />
                                </button>
                                <button
                                  type="button"
                                  aria-label={`Eliminar ${sub.name}`}
                                  onClick={() => openDeleteCategory(sub)}
                                  className="p-1.5 rounded-lg text-[#6B7280] hover:text-red-600"
                                >
                                  <Trash2 className="w-3.5 h-3.5" />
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
            )}
          </div>
        </div>
      )}

      {/* TAGS TAB */}
      {tab === 'tags' && (
        <div className="grid grid-cols-1 xl:grid-cols-12 gap-5 items-start">
          <form onSubmit={handleTagSubmit} className={`${cardClassName} p-5 xl:col-span-4 space-y-4`}>
            <h3 className="font-display text-base font-semibold text-[#111827] dark:text-[#F1F5F2]">
              Nueva etiqueta comercial
            </h3>
            <div>
              <label htmlFor="tag-name" className={labelClassName}>
                Nombre *
              </label>
              <input
                id="tag-name"
                type="text"
                value={tagName}
                onChange={(e) => setTagName(e.target.value)}
                placeholder="Ej. Edición limitada"
                className={inputClassName}
              />
            </div>
            <div>
              <label htmlFor="tag-tone" className={labelClassName}>
                Tono visual
              </label>
              <select
                id="tag-tone"
                value={tagTone}
                onChange={(e) => setTagTone(e.target.value as CommercialTag['tone'])}
                className={inputClassName}
              >
                <option value="mint">Verde menta</option>
                <option value="amber">Ámbar</option>
                <option value="slate">Neutro pizarra</option>
                <option value="rose">Coral / Urgencia</option>
                <option value="indigo">Azul índigo</option>
              </select>
            </div>
            <button
              type="submit"
              className="w-full inline-flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-xl bg-[#95F09B] hover:bg-[#7AE682] text-[#122915] text-sm font-semibold"
            >
              <Plus className="w-4 h-4" />
              Añadir etiqueta
            </button>
          </form>

          <div className={`${cardClassName} p-5 xl:col-span-8`}>
            <h3 className="font-display text-base font-semibold text-[#111827] dark:text-[#F1F5F2] mb-4">
              Etiquetas disponibles ({filteredTags.length})
            </h3>
            {filteredTags.length === 0 ? (
              <p className="text-xs text-[#6B7280] dark:text-[#9CA3AF] py-6 text-center">
                No se encontraron etiquetas para &ldquo;{globalSearch.trim()}&rdquo;.
              </p>
            ) : (
              <div className="divide-y divide-[#F0F2F1] dark:divide-[#202824]">
                {filteredTags.map((tag) => {
                const usedCount = products.filter((p) => p.tagIds.includes(tag.id)).length;
                return (
                  <div key={tag.id} className="py-3 flex items-center justify-between gap-3">
                    <div>
                      <div className="text-sm font-medium text-[#111827] dark:text-[#F1F5F2]">
                        {tag.name}
                      </div>
                      <div className="text-xs text-[#6B7280] dark:text-[#9CA3AF] tabular-nums">
                        <span className="font-mono">{tag.slug}</span> · {usedCount}{' '}
                        {usedCount === 1 ? 'producto' : 'productos'}
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => setDeletingTag(tag)}
                      aria-label={`Eliminar etiqueta ${tag.name}`}
                      className="p-2 rounded-lg text-[#6B7280] hover:text-red-600"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                );
              })}
            </div>
            )}
          </div>
        </div>
      )}

      {/* Safe delete modal with reassignment for parent categories */}
      <ConfirmDialog
        open={Boolean(deletingCat)}
        title={`Eliminar "${deletingCat?.name}"`}
        description={
          needsReassignment
            ? `Esta categoría tiene ${associatedProductsCount} producto(s) asociado(s). Selecciona a qué categoría deseas reasignarlos antes de eliminar.`
            : deletingCat?.parentId && associatedProductsCount > 0
              ? `Esta subcategoría está asignada a ${associatedProductsCount} producto(s), que conservarán su categoría principal.`
              : '¿Deseas eliminarla permanentemente?'
        }
        confirmLabel={needsReassignment ? 'Reasignar y eliminar' : 'Eliminar'}
        onCancel={() => setDeletingCat(null)}
        onConfirm={() => {
          if (deletingCat) {
            if (needsReassignment && !reassignTargetId) return;
            onDeleteCategory(
              deletingCat.id,
              needsReassignment ? reassignTargetId : undefined
            );
          }
          setDeletingCat(null);
        }}
      >
        {needsReassignment && (
          <div>
            <label htmlFor="reassign-cat-select" className={labelClassName}>
              Reasignar productos a:
            </label>
            <select
              id="reassign-cat-select"
              value={reassignTargetId}
              onChange={(e) => setReassignTargetId(e.target.value)}
              className={inputClassName}
            >
              {availableReassignTargets.length === 0 ? (
                <option value="">Crea primero otra categoría principal</option>
              ) : (
                availableReassignTargets.map((target) => (
                  <option key={target.id} value={target.id}>
                    {target.name}
                  </option>
                ))
              )}
            </select>
          </div>
        )}
      </ConfirmDialog>

      <ConfirmDialog
        open={Boolean(deletingTag)}
        title="Eliminar etiqueta"
        description={`¿Eliminar la etiqueta "${deletingTag?.name}"? Se quitará de los productos que la utilicen.`}
        confirmLabel="Eliminar"
        onCancel={() => setDeletingTag(null)}
        onConfirm={() => {
          if (deletingTag) onDeleteTag(deletingTag.id);
          setDeletingTag(null);
        }}
      />
    </div>
  );
}
