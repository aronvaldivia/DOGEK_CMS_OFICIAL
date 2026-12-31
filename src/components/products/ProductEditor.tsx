import React, { useMemo, useState, useRef } from 'react';
import {
  ArrowLeft,
  Save,
  Check,
  Plus,
  Trash2,
  Star,
  ArrowUp,
  ArrowDown,
  Smartphone,
  Monitor,
  LayoutGrid,
  FileText,
  Upload,
  Loader2,
} from 'lucide-react';
import type {
  Category,
  CommercialTag,
  EnabledModules,
  GenderOption,
  Product,
  ProductColor,
  ProductImage,
  ProductStatus,
  ProductVariant,
} from '../../types/cms';
import {
  buildVariantMatrix,
  createId,
  getCategoryPathLabel,
  getProductTotalStock,
  isNumericSize,
  isSafeAssetUrl,
  slugify,
} from '../../utils/cmsLogic';
import { uploadImageToCloudinary } from '../../services/storage/cloudinaryUpload';
import {
  cardClassName,
  inputClassName,
  labelClassName,
  SafeImage,
} from '../ui/Primitives';
import { PublicProductCard } from './PublicProductCard';

const SIZE_PRESETS = ['XS', 'S', 'M', 'L', 'XL', 'XXL'];
const GENDER_OPTIONS: GenderOption[] = ['Mujer', 'Hombre', 'Unisex'];
const MAX_PRODUCT_IMAGES = 3;

interface ProductEditorProps {
  initialProduct?: Product;
  initialImages: ProductImage[];
  initialVariants: ProductVariant[];
  categories: Category[];
  tags: CommercialTag[];
  enabledModules: EnabledModules;
  currencySymbol: string;
  whatsappNumber: string;
  cloudinaryConfigured?: boolean;
  authToken?: string | null;
  storeFolder?: string;
  onSave: (payload: {
    product: Product;
    images: ProductImage[];
    variants: ProductVariant[];
  }) => void;
  onCancel: () => void;
  onQuickAddCategory: (name: string) => Category;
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

export function ProductEditor({
  initialProduct,
  initialImages,
  initialVariants,
  categories,
  tags,
  enabledModules,
  currencySymbol,
  whatsappNumber,
  cloudinaryConfigured = false,
  authToken = null,
  storeFolder = 'tienda',
  onSave,
  onCancel,
  onQuickAddCategory,
  onRegisterWhatsappInquiry,
}: ProductEditorProps) {
  const isNew = !initialProduct;
  const now = new Date().toISOString();
  const [draftId] = useState(() => initialProduct?.id ?? createId('prd'));

  const [name, setName] = useState(initialProduct?.name ?? '');
  const [sku, setSku] = useState(initialProduct?.sku ?? '');
  const [description, setDescription] = useState(initialProduct?.description ?? '');
  const [categoryId, setCategoryId] = useState(
    initialProduct?.categoryId ?? categories.find((c) => !c.parentId)?.id ?? ''
  );
  const [subcategoryId, setSubcategoryId] = useState(initialProduct?.subcategoryId ?? '');
  const [brand, setBrand] = useState(initialProduct?.brand ?? '');
  const [priceInput, setPriceInput] = useState(
    initialProduct ? String(initialProduct.price) : ''
  );
  const [previousPriceInput, setPreviousPriceInput] = useState(
    initialProduct?.previousPrice ? String(initialProduct.previousPrice) : ''
  );
  const [discountLabel, setDiscountLabel] = useState(initialProduct?.discountLabel ?? '');
  const [gender, setGender] = useState<GenderOption>(initialProduct?.gender ?? 'Mujer');
  const [status, setStatus] = useState<ProductStatus>(initialProduct?.status ?? 'draft');
  const [featured, setFeatured] = useState(initialProduct?.featured ?? false);
  const [hasVariants, setHasVariants] = useState(initialProduct?.hasVariants ?? true);
  const [simpleStock, setSimpleStock] = useState(initialProduct?.simpleStock ?? 0);
  const [sizes, setSizes] = useState<string[]>(initialProduct?.sizes ?? ['S', 'M', 'L']);
  const [newNumericSize, setNewNumericSize] = useState('');
  const [numericSizeError, setNumericSizeError] = useState('');
  const [colors, setColors] = useState<ProductColor[]>(
    initialProduct?.colors ?? [{ id: createId('col'), name: 'Menta Salvia', hex: '#CBE3D0' }]
  );
  const [newColorName, setNewColorName] = useState('');
  const [newColorHex, setNewColorHex] = useState('#95F09B');
  const [tagIds, setTagIds] = useState<string[]>(initialProduct?.tagIds ?? []);
  const [material, setMaterial] = useState(initialProduct?.material ?? '');
  const [features, setFeatures] = useState(initialProduct?.features ?? '');
  const [careInstructions, setCareInstructions] = useState(
    initialProduct?.careInstructions ?? ''
  );
  const [sizeGuide, setSizeGuide] = useState(initialProduct?.sizeGuide ?? '');

  const [images, setImages] = useState<ProductImage[]>(
    [...initialImages].sort((a, b) => a.sortOrder - b.sortOrder)
  );
  const [selectedEditorImgId, setSelectedEditorImgId] = useState<string>(
    initialImages.find((i) => i.isPrimary)?.id ?? initialImages[0]?.id ?? ''
  );
  const [newImageUrl, setNewImageUrl] = useState('');
  const [newImageAlt, setNewImageAlt] = useState('');
  const [imageError, setImageError] = useState('');
  const [uploadingImages, setUploadingImages] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const [variants, setVariants] = useState<ProductVariant[]>(initialVariants);

  const [quickCatName, setQuickCatName] = useState('');
  const [showQuickCat, setShowQuickCat] = useState(false);

  // Live preview toggles
  const [previewMode, setPreviewMode] = useState<'card' | 'detail'>('card');
  const [deviceMode, setDeviceMode] = useState<'desktop' | 'mobile'>('desktop');
  const [validationError, setValidationError] = useState('');

  const rootCategories = categories.filter((c) => !c.parentId && c.active);
  const subcategories = categories.filter((c) => c.parentId === categoryId && c.active);

  const numericPrice = Number.parseFloat(priceInput) || 0;
  const numericPreviousPrice = previousPriceInput.trim()
    ? Number.parseFloat(previousPriceInput)
    : null;

  const syncedVariants = useMemo(() => {
    if (!hasVariants) return [];
    return buildVariantMatrix(draftId, sku || slugify(name).slice(0, 6).toUpperCase() || 'PRD', colors, sizes, variants);
  }, [hasVariants, draftId, sku, name, colors, sizes, variants]);

  const draftProduct: Product = useMemo(
    () => ({
      id: draftId,
      sku: sku.trim() || `PRD-${draftId.slice(-5).toUpperCase()}`,
      name,
      slug: slugify(name || 'producto'),
      description,
      categoryId,
      subcategoryId: subcategoryId || null,
      brand,
      price: numericPrice,
      previousPrice:
        numericPreviousPrice && Number.isFinite(numericPreviousPrice) && numericPreviousPrice > 0
          ? numericPreviousPrice
          : null,
      discountLabel,
      gender,
      status,
      featured,
      hasVariants,
      simpleStock: Number.isFinite(simpleStock) ? simpleStock : 0,
      sizes: hasVariants ? sizes : [],
      colors,
      tagIds,
      material,
      features,
      careInstructions,
      sizeGuide,
      createdAt: initialProduct?.createdAt ?? now,
      updatedAt: now,
    }),
    [
      draftId,
      sku,
      name,
      description,
      categoryId,
      subcategoryId,
      brand,
      numericPrice,
      numericPreviousPrice,
      discountLabel,
      gender,
      status,
      featured,
      hasVariants,
      simpleStock,
      sizes,
      colors,
      tagIds,
      material,
      features,
      careInstructions,
      sizeGuide,
      initialProduct?.createdAt,
      now,
    ]
  );

  const totalLiveStock = getProductTotalStock(draftProduct, syncedVariants);

  const selectedEditorImage =
    images.find((i) => i.id === selectedEditorImgId) ??
    images.find((i) => i.isPrimary) ??
    images[0];

  const toggleSize = (sz: string) => {
    setSizes((prev) =>
      prev.includes(sz) ? prev.filter((item) => item !== sz) : [...prev, sz]
    );
  };

  const numericSizes = sizes.filter((sz) => isNumericSize(sz));

  const handleAddNumericSize = () => {
    setNumericSizeError('');
    const normalized = newNumericSize.trim().replace(',', '.');
    if (!normalized) return;
    if (!/^\d+(?:\.\d+)?$/.test(normalized)) {
      setNumericSizeError('Ingresa solo un número válido (ej. 28, 30 o 38.5).');
      return;
    }
    const parsed = Number.parseFloat(normalized);
    if (!Number.isFinite(parsed) || parsed <= 0 || parsed > 999) {
      setNumericSizeError('Ingresa una talla numérica válida.');
      return;
    }
    const canonical = String(parsed);
    if (sizes.some((s) => s.toLowerCase() === canonical.toLowerCase())) {
      setNumericSizeError(`La talla ${canonical} ya está agregada.`);
      return;
    }
    setSizes((prev) => [...prev, canonical]);
    setNewNumericSize('');
  };

  const handleRemoveNumericSize = (sz: string) => {
    setSizes((prev) => prev.filter((item) => item !== sz));
  };

  const toggleTag = (id: string) => {
    setTagIds((prev) =>
      prev.includes(id) ? prev.filter((t) => t !== id) : [...prev, id]
    );
  };

  const handleAddColor = () => {
    const trimmed = newColorName.trim();
    if (!trimmed) return;
    if (colors.some((c) => c.name.toLowerCase() === trimmed.toLowerCase())) return;
    setColors((prev) => [...prev, { id: createId('col'), name: trimmed, hex: newColorHex }]);
    setNewColorName('');
  };

  const handleRemoveColor = (id: string) => {
    setColors((prev) => prev.filter((c) => c.id !== id));
  };

  const updateVariantStock = (variantKey: string, nextStock: number) => {
    const base = syncedVariants.map((v) =>
      `${v.colorName}__${v.size}` === variantKey
        ? { ...v, stock: Math.max(0, Number.isFinite(nextStock) ? nextStock : 0) }
        : v
    );
    setVariants(base);
  };

  const remainingImageSlots = Math.max(0, MAX_PRODUCT_IMAGES - images.length);
  const isImageLimitReached = remainingImageSlots === 0;

  const handleAddImageByUrl = () => {
    setImageError('');
    if (images.length >= MAX_PRODUCT_IMAGES) {
      setImageError(`Solo puedes agregar hasta ${MAX_PRODUCT_IMAGES} fotos por producto. Elimina una para reemplazarla.`);
      return;
    }
    const url = newImageUrl.trim();
    if (!isSafeAssetUrl(url)) {
      setImageError('Ingresa una URL de imagen válida (https:// o /ruta).');
      return;
    }
    const newImg: ProductImage = {
      id: createId('img'),
      productId: draftId,
      url,
      provider: url.includes('res.cloudinary.com') ? 'cloudinary' : 'external_url',
      alt: newImageAlt.trim() || name || 'Imagen del producto',
      sortOrder: images.length,
      isPrimary: images.length === 0,
      createdAt: new Date().toISOString(),
    };
    setImages((prev) => {
      if (prev.length >= MAX_PRODUCT_IMAGES) return prev;
      return [...prev, newImg].map((img, order) => ({
        ...img,
        sortOrder: order,
        isPrimary: prev.length === 0 ? order === 0 : img.isPrimary,
      }));
    });
    setSelectedEditorImgId(newImg.id);
    setNewImageUrl('');
    setNewImageAlt('');
  };

  const handleLocalFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const fileList = Array.from(e.target.files ?? []);
    e.target.value = '';
    if (fileList.length === 0) return;

    if (remainingImageSlots <= 0) {
      setImageError(`Ya alcanzaste el máximo de ${MAX_PRODUCT_IMAGES} fotos por producto. Elimina una para subir otra.`);
      return;
    }

    const maxFileBytes = cloudinaryConfigured ? 5 * 1024 * 1024 : 2 * 1024 * 1024;
    const maxFileLabel = cloudinaryConfigured ? '5 MB' : '2 MB';
    const warnings: string[] = [];
    const validFiles = fileList.filter((file) => {
      if (!file.type.startsWith('image/')) {
        warnings.push(`"${file.name}" no es una imagen válida.`);
        return false;
      }
      if (file.size > maxFileBytes) {
        warnings.push(`"${file.name}" supera los ${maxFileLabel}.`);
        return false;
      }
      return true;
    });

    if (validFiles.length === 0) {
      setImageError(
        warnings[0] || `Selecciona archivos de imagen válidos menores a ${maxFileLabel}.`
      );
      return;
    }

    const filesToProcess = validFiles.slice(0, remainingImageSlots);
    if (validFiles.length > remainingImageSlots) {
      warnings.push(
        `Solo se agregaron ${filesToProcess.length} foto(s) para no superar el límite de ${MAX_PRODUCT_IMAGES}.`
      );
    }

    setImageError('');
    setUploadingImages(true);
    try {
      const folderSlug = slugify(storeFolder || 'tienda') || 'tienda';
      const uploadResults = await Promise.all(
        filesToProcess.map(async (file): Promise<ProductImage | null> => {
          const altText = name.trim() || file.name.replace(/\.[^.]+$/, '');
          if (cloudinaryConfigured) {
            const uploaded = await uploadImageToCloudinary(file, {
              authToken,
              folder: `dogek_cms/${folderSlug}/products`,
            });
            if (!uploaded.ok || !uploaded.url) {
              warnings.push(
                uploaded.error || `No se pudo subir "${file.name}".`
              );
              return null;
            }
            return {
              id: createId('img'),
              productId: draftId,
              url: uploaded.url,
              publicId: uploaded.publicId,
              provider: 'cloudinary',
              alt: altText,
              sortOrder: 0,
              isPrimary: false,
              createdAt: new Date().toISOString(),
            };
          }

          return new Promise<ProductImage | null>((resolve) => {
            const reader = new FileReader();
            reader.onload = () => {
              if (typeof reader.result === 'string') {
                resolve({
                  id: createId('img'),
                  productId: draftId,
                  url: reader.result,
                  provider: 'local_asset',
                  alt: altText,
                  sortOrder: 0,
                  isPrimary: false,
                  createdAt: new Date().toISOString(),
                });
              } else {
                resolve(null);
              }
            };
            reader.onerror = () => resolve(null);
            reader.readAsDataURL(file);
          });
        })
      );

      const newImages = uploadResults.filter((item): item is ProductImage => item !== null);
      if (newImages.length === 0) {
        setImageError(warnings[0] || 'No se pudieron procesar las imágenes seleccionadas.');
        return;
      }

      setImages((prev) => {
        const available = Math.max(0, MAX_PRODUCT_IMAGES - prev.length);
        const merged = [...prev, ...newImages.slice(0, available)];
        const hasPrimary = merged.some((img) => img.isPrimary);
        return merged.map((img, order) => ({
          ...img,
          sortOrder: order,
          isPrimary: hasPrimary ? img.isPrimary : order === 0,
        }));
      });
      setSelectedEditorImgId(newImages[0].id);
      if (!cloudinaryConfigured) {
        warnings.push(
          'Vista previa local cargada. Para guardar fotos en la nube, activa el almacenamiento de imágenes o pega una URL.'
        );
      }
      setImageError(warnings.join(' '));
    } finally {
      setUploadingImages(false);
    }
  };

  const setPrimaryImage = (id: string) => {
    setImages((prev) => prev.map((img) => ({ ...img, isPrimary: img.id === id })));
    setSelectedEditorImgId(id);
  };

  const moveImage = (idx: number, direction: -1 | 1) => {
    const target = idx + direction;
    if (target < 0 || target >= images.length) return;
    const copy = [...images];
    [copy[idx], copy[target]] = [copy[target], copy[idx]];
    setImages(copy.map((img, order) => ({ ...img, sortOrder: order })));
  };

  const removeImage = (id: string) => {
    setImages((prev) => {
      const remaining = prev.filter((img) => img.id !== id);
      if (remaining.length > 0 && !remaining.some((img) => img.isPrimary)) {
        remaining[0] = { ...remaining[0], isPrimary: true };
      }
      if (selectedEditorImgId === id) {
        setSelectedEditorImgId(remaining.find((img) => img.isPrimary)?.id ?? remaining[0]?.id ?? '');
      }
      return remaining.map((img, order) => ({ ...img, sortOrder: order }));
    });
    setImageError('');
  };

  const handleSubmit = (overrideStatus?: ProductStatus) => {
    setValidationError('');
    if (!name.trim()) {
      setValidationError('El nombre del producto es obligatorio.');
      return;
    }
    if (!categoryId) {
      setValidationError('Selecciona una categoría para el producto.');
      return;
    }
    if (!Number.isFinite(numericPrice) || numericPrice <= 0) {
      setValidationError('Ingresa un precio válido mayor a 0.');
      return;
    }

    const finalStatus = overrideStatus ?? status;

    onSave({
      product: {
        ...draftProduct,
        name: name.trim(),
        status: finalStatus,
        updatedAt: new Date().toISOString(),
      },
      images,
      variants: syncedVariants,
    });
  };

  const handleCreateQuickCategory = () => {
    const trimmed = quickCatName.trim();
    if (!trimmed) return;
    const created = onQuickAddCategory(trimmed);
    setCategoryId(created.id);
    setQuickCatName('');
    setShowQuickCat(false);
  };

  const activeCategoryLabel = getCategoryPathLabel(
    subcategoryId || categoryId,
    categories
  );

  return (
    <div className="space-y-5">
      {/* Editor Header matching SalesSync ("Add New Product" + Save Draft + Add Product) */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-center gap-3 min-w-0">
          <button
            type="button"
            onClick={onCancel}
            aria-label="Volver al listado de productos"
            className="p-2 rounded-xl bg-white dark:bg-[#151A17] border border-[#E5E8E6] dark:border-[#242C27] text-[#374151] dark:text-[#D1D8D3] hover:bg-[#F5F6F7] shrink-0"
          >
            <ArrowLeft className="w-4 h-4" />
          </button>
          <div className="min-w-0">
            <h2 className="font-display text-xl font-bold text-[#111827] dark:text-[#F1F5F2] truncate">
              {isNew ? 'Agregar nuevo producto' : `Editar: ${initialProduct.name}`}
            </h2>
            <p className="text-xs text-[#6B7280] dark:text-[#9CA3AF]">
              La vista previa derecha se actualiza en tiempo real sin guardar
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 shrink-0">
          <button
            type="button"
            onClick={() => handleSubmit('draft')}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl text-sm font-medium bg-white dark:bg-[#151A17] border border-[#D8DEDB] dark:border-[#2A342E] text-[#111827] dark:text-[#F1F5F2] hover:bg-[#F5F6F7] dark:hover:bg-[#1E2621] transition-colors whitespace-nowrap"
          >
            <Save className="w-4 h-4" />
            Guardar borrador
          </button>
          <button
            type="button"
            onClick={() => handleSubmit('published')}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl text-sm font-semibold bg-[#95F09B] hover:bg-[#7AE682] text-[#122915] transition-colors whitespace-nowrap"
          >
            <Check className="w-4 h-4" />
            {isNew ? 'Publicar producto' : 'Guardar y publicar'}
          </button>
        </div>
      </div>

      {validationError && (
        <div
          role="alert"
          className="rounded-xl bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-900 px-4 py-3 text-sm text-red-700 dark:text-red-300"
        >
          {validationError}
        </div>
      )}

      {/* Split Workspace: Left Form + Right Sticky Real-time Preview */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-5 items-start">
        {/* LEFT PANEL: Form Cards */}
        <div className="xl:col-span-7 space-y-5">
          {/* Card 1: General Information (matching SalesSync layout) */}
          <section className={`${cardClassName} p-5 lg:p-6 space-y-5`}>
            <h3 className="font-display text-base font-semibold text-[#111827] dark:text-[#F1F5F2]">
              Información general
            </h3>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <div className="md:col-span-2">
                <label htmlFor="prd-name" className={labelClassName}>
                  Nombre del producto *
                </label>
                <input
                  id="prd-name"
                  type="text"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="Ej. Chaqueta Acolchada con Bolsillo"
                  className={inputClassName}
                />
              </div>

              <div>
                <label htmlFor="prd-sku" className={labelClassName}>
                  SKU / Código
                </label>
                <input
                  id="prd-sku"
                  type="text"
                  value={sku}
                  onChange={(e) => setSku(e.target.value)}
                  placeholder="VER-PUF-01"
                  className={`${inputClassName} font-mono`}
                />
              </div>
            </div>

            <div>
              <label htmlFor="prd-desc" className={labelClassName}>
                Descripción del producto
              </label>
              <textarea
                id="prd-desc"
                rows={4}
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="Describe corte, tela, detalles funcionales y ocasión de uso..."
                className={`${inputClassName} resize-y`}
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label htmlFor="prd-brand" className={labelClassName}>
                  Marca (opcional)
                </label>
                <input
                  id="prd-brand"
                  type="text"
                  value={brand}
                  onChange={(e) => setBrand(e.target.value)}
                  placeholder="VÉRA Atelier"
                  className={inputClassName}
                />
              </div>

              <div>
                <span className={labelClassName}>Género</span>
                <div className="flex flex-wrap items-center gap-4 pt-2">
                  {GENDER_OPTIONS.map((opt) => {
                    const active = gender === opt;
                    return (
                      <button
                        key={opt}
                        type="button"
                        onClick={() => setGender(opt)}
                        aria-pressed={active}
                        className="inline-flex items-center gap-2 text-sm text-[#374151] dark:text-[#D1D8D3]"
                      >
                        <span
                          className={`w-4 h-4 rounded-full border-2 flex items-center justify-center transition-colors ${
                            active
                              ? 'border-[#4CD45A]'
                              : 'border-[#8A929A]'
                          }`}
                        >
                          {active && (
                            <span className="w-2 h-2 rounded-full bg-[#4CD45A]" />
                          )}
                        </span>
                        <span className={active ? 'font-medium text-[#111827] dark:text-[#F1F5F2]' : ''}>
                          {opt}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>

            {/* Category + Quick add */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-1">
              <div>
                <div className="flex items-center justify-between mb-1.5">
                  <label htmlFor="prd-category" className="text-xs font-medium text-[#374151] dark:text-[#C5CFC8]">
                    Categoría *
                  </label>
                  <button
                    type="button"
                    onClick={() => setShowQuickCat((prev) => !prev)}
                    className="text-xs font-medium text-[#1F6A27] dark:text-[#95F09B] hover:underline"
                  >
                    + Añadir rápida
                  </button>
                </div>
                <select
                  id="prd-category"
                  value={categoryId}
                  onChange={(e) => {
                    setCategoryId(e.target.value);
                    setSubcategoryId('');
                  }}
                  className={inputClassName}
                >
                  <option value="">Selecciona una categoría</option>
                  {rootCategories.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label htmlFor="prd-subcategory" className={labelClassName}>
                  Subcategoría (opcional)
                </label>
                <select
                  id="prd-subcategory"
                  value={subcategoryId}
                  onChange={(e) => setSubcategoryId(e.target.value)}
                  disabled={subcategories.length === 0}
                  className={`${inputClassName} disabled:opacity-60`}
                >
                  <option value="">Ninguna</option>
                  {subcategories.map((sub) => (
                    <option key={sub.id} value={sub.id}>
                      {sub.name}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            {showQuickCat && (
              <div className="flex items-center gap-2 pt-1">
                <input
                  type="text"
                  value={quickCatName}
                  onChange={(e) => setQuickCatName(e.target.value)}
                  placeholder="Nombre de nueva categoría"
                  aria-label="Nombre de nueva categoría"
                  className={inputClassName}
                />
                <button
                  type="button"
                  onClick={handleCreateQuickCategory}
                  className="px-4 py-2.5 rounded-xl bg-[#95F09B] hover:bg-[#7AE682] text-[#122915] text-xs font-semibold whitespace-nowrap shrink-0"
                >
                  Crear
                </button>
              </div>
            )}
          </section>

          {/* Card 2: Pricing & Stock (matching SalesSync) */}
          <section className={`${cardClassName} p-5 lg:p-6 space-y-5`}>
            <h3 className="font-display text-base font-semibold text-[#111827] dark:text-[#F1F5F2]">
              Precios y publicación
            </h3>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div>
                <label htmlFor="prd-price" className={labelClassName}>
                  Precio ({currencySymbol}) *
                </label>
                <input
                  id="prd-price"
                  type="number"
                  min="0"
                  step="0.01"
                  value={priceInput}
                  onChange={(e) => setPriceInput(e.target.value)}
                  placeholder="47.55"
                  className={`${inputClassName} tabular-nums font-mono`}
                />
              </div>

              <div>
                <label htmlFor="prd-prev-price" className={labelClassName}>
                  Precio anterior ({currencySymbol})
                </label>
                <input
                  id="prd-prev-price"
                  type="number"
                  min="0"
                  step="0.01"
                  value={previousPriceInput}
                  onChange={(e) => setPreviousPriceInput(e.target.value)}
                  placeholder="55.00"
                  className={`${inputClassName} tabular-nums font-mono`}
                />
              </div>

              <div>
                <label htmlFor="prd-discount-label" className={labelClassName}>
                  Tipo de descuento
                </label>
                <input
                  id="prd-discount-label"
                  type="text"
                  value={discountLabel}
                  onChange={(e) => setDiscountLabel(e.target.value)}
                  placeholder="Temporada Invierno"
                  className={inputClassName}
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 items-center">
              <div>
                <label htmlFor="prd-status" className={labelClassName}>
                  Estado de publicación
                </label>
                <select
                  id="prd-status"
                  value={status}
                  onChange={(e) => setStatus(e.target.value as ProductStatus)}
                  className={inputClassName}
                >
                  <option value="published">Publicado</option>
                  <option value="draft">Borrador</option>
                  <option value="archived">Archivado</option>
                </select>
              </div>

              <label className="inline-flex items-center gap-2.5 pt-5 cursor-pointer select-none">
                <input
                  type="checkbox"
                  checked={featured}
                  onChange={(e) => setFeatured(e.target.checked)}
                  className="w-4 h-4 rounded accent-[#2CB33B]"
                />
                <span className="text-sm font-medium text-[#111827] dark:text-[#F1F5F2] flex items-center gap-1.5">
                  <Star className={`w-4 h-4 ${featured ? 'fill-[#4CD45A] text-[#2CB33B]' : 'text-[#8A929A]'}`} />
                  Destacar producto en portada
                </span>
              </label>
            </div>

            {/* Commercial tags */}
            <div>
              <span className={labelClassName}>Etiquetas comerciales</span>
              <div className="flex flex-wrap gap-2">
                {tags
                  .filter((t) => t.active)
                  .map((tag) => {
                    const selected = tagIds.includes(tag.id);
                    return (
                      <button
                        key={tag.id}
                        type="button"
                        onClick={() => toggleTag(tag.id)}
                        aria-pressed={selected}
                        className={`px-3 py-1.5 rounded-xl text-xs font-medium transition-colors whitespace-nowrap ${
                          selected
                            ? 'bg-[#95F09B] text-[#122915]'
                            : 'bg-[#F2F3F4] dark:bg-[#1D2420] text-[#4B5563] dark:text-[#B6C0B9] hover:bg-[#E7EBE8]'
                        }`}
                      >
                        {tag.name}
                      </button>
                    );
                  })}
              </div>
            </div>
          </section>

          {/* Card 3: Variants (Sizes, Colors, Combination Stock Matrix) */}
          <section className={`${cardClassName} p-5 lg:p-6 space-y-5`}>
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h3 className="font-display text-base font-semibold text-[#111827] dark:text-[#F1F5F2]">
                  Variantes e inventario
                </h3>
                <p className="text-xs text-[#6B7280] dark:text-[#9CA3AF]">
                  Configura tallas, colores y existencias por combinación
                </p>
              </div>
              <label className="inline-flex items-center gap-2 text-xs font-medium text-[#374151] dark:text-[#CBD5CE] cursor-pointer">
                <input
                  type="checkbox"
                  checked={!hasVariants}
                  onChange={(e) => setHasVariants(!e.target.checked)}
                  className="w-4 h-4 rounded accent-[#2CB33B]"
                />
                Producto simple (sin variantes)
              </label>
            </div>

            {!hasVariants ? (
              <div className="max-w-xs">
                <label htmlFor="prd-simple-stock" className={labelClassName}>
                  Stock disponible
                </label>
                <input
                  id="prd-simple-stock"
                  type="number"
                  min="0"
                  value={simpleStock}
                  onChange={(e) => setSimpleStock(Number.parseInt(e.target.value, 10) || 0)}
                  className={`${inputClassName} font-mono tabular-nums`}
                />
              </div>
            ) : (
              <>
                {/* Size selectors: letter presets + numeric size input side by side */}
                <div className="grid grid-cols-1 md:grid-cols-12 gap-4 items-start">
                  <div className="md:col-span-7">
                    <span className={labelClassName}>Tallas en letras</span>
                    <div className="flex flex-wrap gap-2">
                      {SIZE_PRESETS.map((sz) => {
                        const active = sizes.includes(sz);
                        return (
                          <button
                            key={sz}
                            type="button"
                            onClick={() => toggleSize(sz)}
                            aria-pressed={active}
                            className={`w-12 h-11 rounded-xl text-xs font-semibold transition-colors ${
                              active
                                ? 'bg-[#95F09B] text-[#122915]'
                                : 'bg-[#F2F3F4] dark:bg-[#1D2420] text-[#4B5563] dark:text-[#CBD5CE] hover:bg-[#E5E8E6]'
                            }`}
                          >
                            {sz}
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  <div className="md:col-span-5">
                    <label htmlFor="prd-numeric-size" className={labelClassName}>
                      Talla Nº
                    </label>
                    <div className="flex items-center gap-2">
                      <input
                        id="prd-numeric-size"
                        type="text"
                        inputMode="decimal"
                        value={newNumericSize}
                        onChange={(e) => {
                          setNewNumericSize(e.target.value);
                          if (numericSizeError) setNumericSizeError('');
                        }}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter') {
                            e.preventDefault();
                            handleAddNumericSize();
                          }
                        }}
                        placeholder="Ej. 30, 38"
                        className={`${inputClassName} h-11 flex-1 min-w-0 font-mono tabular-nums`}
                      />
                      <button
                        type="button"
                        onClick={handleAddNumericSize}
                        className="inline-flex items-center gap-1 h-11 px-3 rounded-xl text-xs font-semibold bg-[#95F09B] hover:bg-[#7AE682] text-[#122915] whitespace-nowrap shrink-0"
                      >
                        <Plus className="w-3.5 h-3.5" />
                        Añadir
                      </button>
                    </div>
                    {numericSizeError && (
                      <p className="mt-1.5 text-[11px] text-red-600 dark:text-red-400">
                        {numericSizeError}
                      </p>
                    )}
                    {numericSizes.length > 0 && (
                      <div className="flex flex-wrap gap-1.5 mt-2">
                        {numericSizes.map((sz) => (
                          <span
                            key={sz}
                            className="inline-flex items-center gap-1.5 rounded-lg bg-[#E4FBE5] dark:bg-[#19301C] text-[#122915] dark:text-[#95F09B] px-2.5 py-1 text-xs font-semibold font-mono tabular-nums"
                          >
                            {sz}
                            <button
                              type="button"
                              aria-label={`Quitar talla número ${sz}`}
                              onClick={() => handleRemoveNumericSize(sz)}
                              className="text-[#1F6A27] dark:text-[#95F09B] hover:text-red-600 leading-none"
                            >
                              ×
                            </button>
                          </span>
                        ))}
                      </div>
                    )}
                  </div>
                </div>

                {/* Color manager */}
                <div className="space-y-3">
                  <span className={labelClassName}>Colores</span>
                  <div className="flex flex-wrap gap-2">
                    {colors.map((c) => (
                      <div
                        key={c.id}
                        className="inline-flex items-center gap-2 rounded-xl bg-[#F4F5F6] dark:bg-[#1D2420] px-3 py-1.5 text-xs text-[#111827] dark:text-[#F1F5F2]"
                      >
                        <span
                          className="w-3.5 h-3.5 rounded-full border border-black/15 shrink-0"
                          style={{ backgroundColor: c.hex }}
                        />
                        <span>{c.name}</span>
                        <button
                          type="button"
                          aria-label={`Quitar color ${c.name}`}
                          onClick={() => handleRemoveColor(c.id)}
                          className="text-[#8A929A] hover:text-red-500 ml-0.5"
                        >
                          ×
                        </button>
                      </div>
                    ))}
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    <input
                      type="color"
                      value={newColorHex}
                      onChange={(e) => setNewColorHex(e.target.value)}
                      aria-label="Selector de color"
                      className="w-10 h-10 rounded-xl border border-[#E2E8E4] dark:border-[#2B352F] bg-transparent cursor-pointer p-0.5 shrink-0"
                    />
                    <input
                      type="text"
                      value={newColorName}
                      onChange={(e) => setNewColorName(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter') {
                          e.preventDefault();
                          handleAddColor();
                        }
                      }}
                      placeholder="Nombre del color (ej. Negro Mate)"
                      aria-label="Nombre del color"
                      className={`${inputClassName} flex-1 min-w-[180px]`}
                    />
                    <button
                      type="button"
                      onClick={handleAddColor}
                      className="inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-xl text-xs font-semibold bg-[#95F09B] hover:bg-[#7AE682] text-[#122915] whitespace-nowrap"
                    >
                      <Plus className="w-3.5 h-3.5" />
                      Añadir color
                    </button>
                  </div>
                </div>

                {/* Variant stock matrix */}
                {enabledModules.inventory && syncedVariants.length > 0 && (
                  <div className="pt-2">
                    <div className="flex items-center justify-between mb-2">
                      <span className="text-xs font-medium text-[#374151] dark:text-[#C5CFC8]">
                        Matriz de stock ({syncedVariants.length} combinaciones)
                      </span>
                      <span className="text-xs font-mono text-[#6B7280] dark:text-[#9CA3AF] tabular-nums">
                        Total: {totalLiveStock} uds.
                      </span>
                    </div>
                    <div className="overflow-x-auto max-h-60 overflow-y-auto border border-[#ECEFEF] dark:border-[#242C27] rounded-xl">
                      <table className="w-full text-xs">
                        <thead className="sticky top-0 bg-[#F8F9F8] dark:bg-[#19201C]">
                          <tr className="text-left text-[#6B7280] dark:text-[#9CA3AF] border-b border-[#ECEFEF] dark:border-[#242C27]">
                            <th className="py-2 px-3 font-medium">Color</th>
                            <th className="py-2 px-3 font-medium">Talla</th>
                            <th className="py-2 px-3 font-medium">Talla Nº</th>
                            <th className="py-2 px-3 font-medium">SKU</th>
                            <th className="py-2 px-3 font-medium text-right">Stock</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-[#F0F2F1] dark:divide-[#202824]">
                          {syncedVariants.map((variant) => {
                            const key = `${variant.colorName}__${variant.size}`;
                            const isNum = isNumericSize(variant.size);
                            return (
                              <tr key={key}>
                                <td className="py-2 px-3">
                                  <span className="inline-flex items-center gap-2 text-[#111827] dark:text-[#F1F5F2]">
                                    <span
                                      className="w-3 h-3 rounded-full border border-black/15"
                                      style={{ backgroundColor: variant.colorHex }}
                                    />
                                    {variant.colorName}
                                  </span>
                                </td>
                                <td className="py-2 px-3 font-medium text-[#374151] dark:text-[#D1D8D3]">
                                  {isNum ? '—' : variant.size}
                                </td>
                                <td className="py-2 px-3 font-medium font-mono tabular-nums text-[#374151] dark:text-[#D1D8D3]">
                                  {isNum ? variant.size : '—'}
                                </td>
                                <td className="py-2 px-3 font-mono text-[#6B7280] dark:text-[#9CA3AF]">
                                  {variant.sku}
                                </td>
                                <td className="py-1.5 px-3 text-right">
                                  <input
                                    type="number"
                                    min="0"
                                    aria-label={`Stock ${variant.colorName} talla ${variant.size}`}
                                    value={variant.stock}
                                    onChange={(e) =>
                                      updateVariantStock(
                                        key,
                                        Number.parseInt(e.target.value, 10)
                                      )
                                    }
                                    className="w-20 ml-auto rounded-lg bg-[#F2F3F4] dark:bg-[#1D2420] px-2 py-1 text-right font-mono tabular-nums text-[#111827] dark:text-[#F1F5F2]"
                                  />
                                </td>
                              </tr>
                            );
                          })}
                        </tbody>
                      </table>
                    </div>
                  </div>
                )}
              </>
            )}
          </section>

          {/* Card 4: Images (SalesSync large preview + thumbnail strip + Cloudinary URL) */}
          <section className={`${cardClassName} p-5 lg:p-6 space-y-4`}>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h3 className="font-display text-base font-semibold text-[#111827] dark:text-[#F1F5F2]">
                  Fotografías del producto
                </h3>
                <p className="text-xs text-[#6B7280] dark:text-[#9CA3AF]">
                  Hasta {MAX_PRODUCT_IMAGES} fotos por producto ·{' '}
                  <span className="font-medium tabular-nums">
                    {images.length} / {MAX_PRODUCT_IMAGES}
                  </span>
                </p>
              </div>
              <button
                type="button"
                disabled={isImageLimitReached || uploadingImages}
                onClick={() => fileInputRef.current?.click()}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-medium bg-[#F2F3F4] dark:bg-[#1D2420] hover:bg-[#E5E8E6] dark:hover:bg-[#27312B] text-[#111827] dark:text-[#F1F5F2] disabled:opacity-50 disabled:cursor-not-allowed"
              >
                {uploadingImages ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                ) : (
                  <Upload className="w-3.5 h-3.5" />
                )}
                {uploadingImages
                  ? 'Subiendo fotos...'
                  : isImageLimitReached
                  ? `Límite de ${MAX_PRODUCT_IMAGES} fotos`
                  : images.length === 0
                  ? `Subir fotos (hasta ${MAX_PRODUCT_IMAGES})`
                  : `Subir fotos (${remainingImageSlots} disp.)`}
              </button>
              <input
                ref={fileInputRef}
                type="file"
                accept="image/*"
                multiple
                disabled={isImageLimitReached || uploadingImages}
                onChange={handleLocalFileUpload}
                className="hidden"
              />
            </div>

            <div className="grid grid-cols-1 md:grid-cols-12 gap-4 items-start">
              <div className="md:col-span-5 aspect-square rounded-2xl bg-[#EAEAEA] dark:bg-[#1E2521] overflow-hidden">
                <SafeImage
                  src={selectedEditorImage?.url}
                  alt={selectedEditorImage?.alt || name}
                  fallbackLabel="Añade una imagen"
                  className="w-full h-full object-cover"
                />
              </div>

              <div className="md:col-span-7 space-y-3">
                {/* Thumbnails strip with order controls */}
                <div className="space-y-2 max-h-56 overflow-y-auto pr-1">
                  {images.length === 0 ? (
                    <div className="rounded-xl border border-dashed border-[#D5DCD8] dark:border-[#2C3730] p-6 text-center text-xs text-[#6B7280]">
                      Todavía no hay fotos. Sube hasta {MAX_PRODUCT_IMAGES} imágenes desde tu equipo o agrega sus URLs.
                    </div>
                  ) : (
                    images.map((img, idx) => (
                      <div
                        key={img.id}
                        className={`flex items-center gap-3 p-2 rounded-xl border transition-colors ${
                          img.id === selectedEditorImage?.id
                            ? 'border-[#4CD45A] bg-[#F4FDF5] dark:bg-[#18291B]'
                            : 'border-[#ECEFEF] dark:border-[#242C27]'
                        }`}
                      >
                        <button
                          type="button"
                          onClick={() => setSelectedEditorImgId(img.id)}
                          className="w-12 h-12 rounded-lg overflow-hidden bg-[#EAEAEA] shrink-0"
                        >
                          <SafeImage
                            src={img.url}
                            alt={img.alt}
                            className="w-full h-full object-cover"
                          />
                        </button>
                        <div className="min-w-0 flex-1">
                          <div className="text-xs font-medium text-[#111827] dark:text-[#F1F5F2] truncate">
                            {img.isPrimary ? 'Principal · ' : ''}
                            {img.alt || `Imagen ${idx + 1}`}
                          </div>
                          <div className="text-[11px] text-[#6B7280] dark:text-[#9CA3AF] truncate">
                            {img.isPrimary ? 'Imagen principal' : `Foto ${idx + 1}`}
                          </div>
                        </div>
                        <div className="flex items-center gap-1 shrink-0">
                          <button
                            type="button"
                            aria-label="Elegir como imagen principal"
                            onClick={() => setPrimaryImage(img.id)}
                            title="Elegir principal"
                            className={`p-1.5 rounded-lg ${
                              img.isPrimary
                                ? 'text-[#2CB33B]'
                                : 'text-[#8A929A] hover:text-[#111827] dark:hover:text-white'
                            }`}
                          >
                            <Star className={`w-3.5 h-3.5 ${img.isPrimary ? 'fill-[#95F09B]' : ''}`} />
                          </button>
                          <button
                            type="button"
                            aria-label="Subir orden"
                            onClick={() => moveImage(idx, -1)}
                            disabled={idx === 0}
                            className="p-1.5 rounded-lg text-[#6B7280] hover:bg-[#F2F3F4] disabled:opacity-30"
                          >
                            <ArrowUp className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            aria-label="Bajar orden"
                            onClick={() => moveImage(idx, 1)}
                            disabled={idx === images.length - 1}
                            className="p-1.5 rounded-lg text-[#6B7280] hover:bg-[#F2F3F4] disabled:opacity-30"
                          >
                            <ArrowDown className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            aria-label="Eliminar imagen"
                            onClick={() => removeImage(img.id)}
                            className="p-1.5 rounded-lg text-[#6B7280] hover:text-red-600 hover:bg-red-50 dark:hover:bg-red-950/30"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </div>
                    ))
                  )}
                </div>

                {/* Add image URL */}
                <div className="pt-2 space-y-2 border-t border-[#ECEFEF] dark:border-[#242C27]">
                  <div className="flex flex-col sm:flex-row gap-2">
                    <input
                      type="url"
                      value={newImageUrl}
                      onChange={(e) => setNewImageUrl(e.target.value)}
                      disabled={isImageLimitReached || uploadingImages}
                      placeholder="https://ejemplo.com/imagen.jpg"
                      aria-label="URL de la imagen"
                      className={`${inputClassName} flex-1 disabled:opacity-50 disabled:cursor-not-allowed`}
                    />
                    <button
                      type="button"
                      disabled={isImageLimitReached || uploadingImages}
                      onClick={handleAddImageByUrl}
                      className="px-3.5 py-2.5 rounded-xl bg-[#95F09B] hover:bg-[#7AE682] text-[#122915] text-xs font-semibold whitespace-nowrap shrink-0 disabled:opacity-50 disabled:cursor-not-allowed"
                    >
                      Añadir URL
                    </button>
                  </div>
                  <input
                    type="text"
                    value={newImageAlt}
                    onChange={(e) => setNewImageAlt(e.target.value)}
                    disabled={isImageLimitReached}
                    placeholder="Texto alternativo (opcional)"
                    aria-label="Texto alternativo"
                    className={`${inputClassName} disabled:opacity-50 disabled:cursor-not-allowed`}
                  />
                  {isImageLimitReached && !imageError && (
                    <p className="text-xs text-[#6B7280] dark:text-[#9CA3AF]">
                      Máximo de {MAX_PRODUCT_IMAGES} fotos alcanzado. Elimina una para agregar otra.
                    </p>
                  )}
                  {imageError && (
                    <p className="text-xs text-red-600 dark:text-red-400">{imageError}</p>
                  )}
                </div>
              </div>
            </div>
          </section>

          {/* Card 5: Additional Information */}
          <section className={`${cardClassName} p-5 lg:p-6 space-y-4`}>
            <h3 className="font-display text-base font-semibold text-[#111827] dark:text-[#F1F5F2]">
              Información adicional
            </h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label htmlFor="prd-material" className={labelClassName}>
                  Material
                </label>
                <input
                  id="prd-material"
                  type="text"
                  value={material}
                  onChange={(e) => setMaterial(e.target.value)}
                  placeholder="Ej. 100% Algodón orgánico"
                  className={inputClassName}
                />
              </div>
              <div>
                <label htmlFor="prd-features" className={labelClassName}>
                  Características
                </label>
                <input
                  id="prd-features"
                  type="text"
                  value={features}
                  onChange={(e) => setFeatures(e.target.value)}
                  placeholder="Bolsillos ocultos, cierre metálico"
                  className={inputClassName}
                />
              </div>
              <div>
                <label htmlFor="prd-care" className={labelClassName}>
                  Instrucciones de cuidado
                </label>
                <input
                  id="prd-care"
                  type="text"
                  value={careInstructions}
                  onChange={(e) => setCareInstructions(e.target.value)}
                  placeholder="Lavar en frío, secar en plano"
                  className={inputClassName}
                />
              </div>
              <div>
                <label htmlFor="prd-sizeguide" className={labelClassName}>
                  Guía de tallas
                </label>
                <input
                  id="prd-sizeguide"
                  type="text"
                  value={sizeGuide}
                  onChange={(e) => setSizeGuide(e.target.value)}
                  placeholder="Corte regular. Elige tu talla habitual."
                  className={inputClassName}
                />
              </div>
            </div>
          </section>
        </div>

        {/* RIGHT PANEL: Sticky Real-Time Preview */}
        <aside className="xl:col-span-5 xl:sticky xl:top-[88px] space-y-4">
          <div className={`${cardClassName} p-5 space-y-4`}>
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h3 className="font-display text-base font-semibold text-[#111827] dark:text-[#F1F5F2]">
                  Vista previa en tiempo real
                </h3>
                <p className="text-xs text-[#6B7280] dark:text-[#9CA3AF]">
                  Componente exacto de la tienda pública
                </p>
              </div>
            </div>

            {/* Mode & Device segmented controls */}
            <div className="flex flex-wrap items-center justify-between gap-2 pb-2 border-b border-[#ECEFEF] dark:border-[#242C27]">
              <div className="inline-flex items-center gap-1 p-1 rounded-xl bg-[#F2F3F4] dark:bg-[#1D2420]" role="tablist" aria-label="Tipo de vista previa">
                <button
                  type="button"
                  role="tab"
                  aria-selected={previewMode === 'card'}
                  onClick={() => setPreviewMode('card')}
                  className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium transition-colors whitespace-nowrap ${
                    previewMode === 'card'
                      ? 'bg-white dark:bg-[#121614] text-[#111827] dark:text-[#F1F5F2] shadow-xs'
                      : 'text-[#6B7280] hover:text-[#111827] dark:hover:text-[#F1F5F2]'
                  }`}
                >
                  <LayoutGrid className="w-3.5 h-3.5" />
                  Tarjeta
                </button>
                <button
                  type="button"
                  role="tab"
                  aria-selected={previewMode === 'detail'}
                  onClick={() => setPreviewMode('detail')}
                  className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium transition-colors whitespace-nowrap ${
                    previewMode === 'detail'
                      ? 'bg-white dark:bg-[#121614] text-[#111827] dark:text-[#F1F5F2] shadow-xs'
                      : 'text-[#6B7280] hover:text-[#111827] dark:hover:text-[#F1F5F2]'
                  }`}
                >
                  <FileText className="w-3.5 h-3.5" />
                  Detalle
                </button>
              </div>

              <div className="inline-flex items-center gap-1 p-1 rounded-xl bg-[#F2F3F4] dark:bg-[#1D2420]" role="tablist" aria-label="Dispositivo de vista previa">
                <button
                  type="button"
                  role="tab"
                  aria-selected={deviceMode === 'desktop'}
                  onClick={() => setDeviceMode('desktop')}
                  aria-label="Vista escritorio"
                  className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-medium transition-colors whitespace-nowrap ${
                    deviceMode === 'desktop'
                      ? 'bg-white dark:bg-[#121614] text-[#111827] dark:text-[#F1F5F2] shadow-xs'
                      : 'text-[#6B7280]'
                  }`}
                >
                  <Monitor className="w-3.5 h-3.5" />
                  Escritorio
                </button>
                <button
                  type="button"
                  role="tab"
                  aria-selected={deviceMode === 'mobile'}
                  onClick={() => setDeviceMode('mobile')}
                  aria-label="Vista móvil"
                  className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-medium transition-colors whitespace-nowrap ${
                    deviceMode === 'mobile'
                      ? 'bg-white dark:bg-[#121614] text-[#111827] dark:text-[#F1F5F2] shadow-xs'
                      : 'text-[#6B7280]'
                  }`}
                >
                  <Smartphone className="w-3.5 h-3.5" />
                  Móvil
                </button>
              </div>
            </div>

            <div className="rounded-2xl bg-[#F5F6F7] dark:bg-[#0E1110] p-4">
              <PublicProductCard
                product={draftProduct}
                categoryLabel={activeCategoryLabel}
                images={images}
                tags={tags}
                currencySymbol={currencySymbol}
                whatsappNumber={whatsappNumber}
                viewMode={previewMode}
                deviceMode={deviceMode}
                totalStock={totalLiveStock}
                showStock={enabledModules.inventory}
                onSimulateInquiry={(payload) =>
                  onRegisterWhatsappInquiry({
                    productId: draftId,
                    productName: draftProduct.name || 'Producto sin título',
                    ...payload,
                  })
                }
              />
            </div>
          </div>
        </aside>
      </div>
    </div>
  );
}
