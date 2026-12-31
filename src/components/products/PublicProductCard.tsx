import React, { useState } from 'react';
import { MessageCircle, ChevronLeft, ChevronRight, Star, Check, ExternalLink, X } from 'lucide-react';
import type {
  CommercialTag,
  Product,
  ProductImage,
} from '../../types/cms';
import { buildWhatsappUrl, calculateDiscountPercent, formatCurrency } from '../../utils/cmsLogic';
import { SafeImage, inputClassName } from '../ui/Primitives';

interface PublicProductCardProps {
  product: Pick<
    Product,
    | 'name'
    | 'description'
    | 'price'
    | 'previousPrice'
    | 'brand'
    | 'gender'
    | 'featured'
    | 'colors'
    | 'sizes'
    | 'tagIds'
    | 'material'
    | 'features'
    | 'careInstructions'
    | 'sizeGuide'
    | 'hasVariants'
    | 'simpleStock'
  >;
  categoryLabel: string;
  images: ProductImage[];
  tags: CommercialTag[];
  currencySymbol: string;
  whatsappNumber?: string;
  viewMode: 'card' | 'detail';
  deviceMode: 'desktop' | 'mobile';
  totalStock?: number;
  showStock?: boolean;
  onSimulateInquiry?: (payload: {
    customerName: string;
    phone: string;
    color: string;
    size: string;
    message: string;
  }) => void;
}

/**
 * Exact reusable storefront component used both in the public storefront
 * and inside the CMS real-time product preview panel.
 */
export function PublicProductCard({
  product,
  categoryLabel,
  images,
  tags,
  currencySymbol,
  whatsappNumber = '51991614874',
  viewMode,
  deviceMode,
  totalStock,
  showStock = true,
  onSimulateInquiry,
}: PublicProductCardProps) {
  const [selectedColorIdx, setSelectedColorIdx] = useState(0);
  const [selectedSize, setSelectedSize] = useState<string>(product.sizes[0] || '');
  const [activeImageIdx, setActiveImageIdx] = useState(0);
  const [showInquiryForm, setShowInquiryForm] = useState(false);
  const [inqName, setInqName] = useState('');
  const [inqPhone, setInqPhone] = useState('');
  const [inqMessage, setInqMessage] = useState('');
  const [readyWaUrl, setReadyWaUrl] = useState('');

  const orderedImages = [...images].sort((a, b) => {
    if (a.isPrimary && !b.isPrimary) return -1;
    if (!a.isPrimary && b.isPrimary) return 1;
    return a.sortOrder - b.sortOrder;
  });

  const safeImgIdx = orderedImages.length > 0 ? Math.min(activeImageIdx, orderedImages.length - 1) : 0;
  const currentImg = orderedImages[safeImgIdx];

  const activeTags = tags.filter((t) => product.tagIds.includes(t.id) && t.active);
  const discountPct = calculateDiscountPercent(product.price, product.previousPrice);
  const effectiveSize = selectedSize && product.sizes.includes(selectedSize)
    ? selectedSize
    : product.sizes[0] || 'Única';
  const effectiveColor = product.colors[selectedColorIdx]?.name || product.colors[0]?.name || 'Único';

  const containerWidth = deviceMode === 'mobile' ? 'max-w-[330px] mx-auto' : 'w-full';

  if (viewMode === 'card') {
    return (
      <article
        className={`${containerWidth} rounded-2xl bg-white dark:bg-[#19201C] border border-[#E8ECEA] dark:border-[#27312B] overflow-hidden transition-all`}
        data-testid="public-product-card-preview"
      >
        <div className="relative aspect-[4/4] bg-[#EAEAEA] dark:bg-[#232A26] overflow-hidden">
          <SafeImage
            src={currentImg?.url}
            alt={currentImg?.alt || product.name || 'Vista previa del producto'}
            fallbackLabel={product.name || 'Sin fotografía'}
            className="w-full h-full object-cover"
          />
          {discountPct > 0 && (
            <span className="absolute top-3 left-3 text-[11px] font-semibold bg-[#122915] text-[#95F09B] px-2.5 py-1 rounded-md tabular-nums">
              -{discountPct}%
            </span>
          )}
          {product.featured && (
            <span
              className="absolute top-3 right-3 inline-flex items-center gap-1 text-[11px] font-medium bg-white/95 text-[#111827] px-2 py-1 rounded-md shadow-xs"
              title="Producto destacado"
            >
              <Star className="w-3 h-3 fill-[#122915] text-[#122915]" />
              Destacado
            </span>
          )}
        </div>

        <div className="p-4 space-y-2.5">
          <div className="flex items-center justify-between gap-2 text-xs text-[#6B7280] dark:text-[#9CA3AF]">
            <span className="truncate">
              {categoryLabel || 'Sin categoría'}
              {product.brand ? ` · ${product.brand}` : ''}
            </span>
            <span className="shrink-0">{product.gender}</span>
          </div>

          <h4 className="font-display text-base font-semibold text-[#111827] dark:text-[#F1F5F2] leading-snug line-clamp-2">
            {product.name.trim() || 'Nombre del producto'}
          </h4>

          <div className="flex items-baseline gap-2.5 tabular-nums">
            <span className="text-lg font-bold text-[#111827] dark:text-[#F1F5F2]">
              {formatCurrency(product.price || 0, currencySymbol)}
            </span>
            {product.previousPrice && product.previousPrice > product.price ? (
              <span className="text-sm text-[#8A929A] line-through">
                {formatCurrency(product.previousPrice, currencySymbol)}
              </span>
            ) : null}
          </div>

          {product.colors.length > 0 && (
            <div className="flex items-center gap-2 pt-0.5">
              <div className="flex items-center gap-1.5">
                {product.colors.slice(0, 6).map((color, idx) => (
                  <button
                    key={color.id}
                    type="button"
                    aria-label={`Color ${color.name}`}
                    onClick={() => setSelectedColorIdx(idx)}
                    className={`w-4 h-4 rounded-full border transition-transform ${
                      selectedColorIdx === idx
                        ? 'border-[#111827] dark:border-white scale-110 ring-1 ring-[#111827]/30'
                        : 'border-black/15'
                    }`}
                    style={{ backgroundColor: color.hex }}
                  />
                ))}
              </div>
              <span className="text-xs text-[#6B7280] dark:text-[#9CA3AF] truncate">
                {effectiveColor}
              </span>
            </div>
          )}

          {activeTags.length > 0 && (
            <p className="text-xs text-[#4B5563] dark:text-[#A3AFA6] truncate pt-0.5">
              {activeTags.map((t) => t.name).join(' · ')}
            </p>
          )}
        </div>
      </article>
    );
  }

  // Detail view
  return (
    <article
      className={`${containerWidth} h-full flex flex-col rounded-2xl bg-white dark:bg-[#19201C] border border-[#E8ECEA] dark:border-[#27312B] overflow-hidden`}
      data-testid="public-product-detail-preview"
    >
      <div className="flex flex-col flex-1">
        <div className="relative aspect-[4/3] shrink-0 bg-[#EAEAEA] dark:bg-[#232A26] overflow-hidden">
          <SafeImage
            src={currentImg?.url}
            alt={currentImg?.alt || product.name}
            fallbackLabel={product.name || 'Sin fotografía'}
            className="w-full h-full object-cover"
          />
          {orderedImages.length > 1 && (
            <>
              <button
                type="button"
                aria-label="Imagen anterior"
                onClick={() =>
                  setActiveImageIdx((prev) =>
                    prev === 0 ? orderedImages.length - 1 : prev - 1
                  )
                }
                className="absolute left-2.5 top-1/2 -translate-y-1/2 w-8 h-8 rounded-full bg-white/90 text-[#111827] flex items-center justify-center shadow-sm hover:bg-white"
              >
                <ChevronLeft className="w-4 h-4" />
              </button>
              <button
                type="button"
                aria-label="Siguiente imagen"
                onClick={() =>
                  setActiveImageIdx((prev) =>
                    prev === orderedImages.length - 1 ? 0 : prev + 1
                  )
                }
                className="absolute right-2.5 top-1/2 -translate-y-1/2 w-8 h-8 rounded-full bg-white/90 text-[#111827] flex items-center justify-center shadow-sm hover:bg-white"
              >
                <ChevronRight className="w-4 h-4" />
              </button>
            </>
          )}
          {discountPct > 0 && (
            <span className="absolute top-3 left-3 text-xs font-semibold bg-[#122915] text-[#95F09B] px-2.5 py-1 rounded-md tabular-nums">
              Ahorras {discountPct}%
            </span>
          )}
        </div>

        <div className="p-4 flex flex-col gap-4 flex-1">
          {orderedImages.length > 1 && (
            <div className="flex items-center gap-2 overflow-x-auto pb-1">
              {orderedImages.map((img, idx) => (
                <button
                  key={img.id}
                  type="button"
                  onClick={() => setActiveImageIdx(idx)}
                  aria-label={`Ver imagen ${idx + 1}`}
                  className={`w-12 h-12 rounded-lg overflow-hidden shrink-0 border-2 transition-colors ${
                    safeImgIdx === idx
                      ? 'border-[#4CD45A]'
                      : 'border-transparent opacity-70 hover:opacity-100'
                  }`}
                >
                  <SafeImage
                    src={img.url}
                    alt={img.alt}
                    className="w-full h-full object-cover"
                  />
                </button>
              ))}
            </div>
          )}

          <div>
            <div className="flex items-center justify-between gap-2 text-xs text-[#6B7280] dark:text-[#9CA3AF]">
              <span className="truncate min-w-0">
                {categoryLabel || 'Sin categoría'}
                {product.brand ? ` · ${product.brand}` : ''}
              </span>
              <span className="shrink-0 whitespace-nowrap">{product.gender}</span>
            </div>

            <h4 className="mt-1 font-display text-lg font-semibold text-[#111827] dark:text-[#F1F5F2] leading-tight">
              {product.name.trim() || 'Nombre del producto'}
            </h4>

            {activeTags.length > 0 && (
              <p className="mt-1 text-xs font-medium text-[#1F6A27] dark:text-[#95F09B]">
                {activeTags.map((t) => t.name).join(' · ')}
              </p>
            )}

            <div className="mt-2 flex items-baseline gap-2.5 tabular-nums">
              <span className="text-xl font-bold text-[#111827] dark:text-[#F1F5F2]">
                {formatCurrency(product.price || 0, currencySymbol)}
              </span>
              {product.previousPrice && product.previousPrice > product.price ? (
                <span className="text-sm text-[#8A929A] line-through">
                  {formatCurrency(product.previousPrice, currencySymbol)}
                </span>
              ) : null}
            </div>
          </div>

          <p className="text-xs leading-relaxed text-[#4B5563] dark:text-[#A3AFA6]">
            {product.description.trim() ||
              'La descripción comercial del producto aparecerá aquí conforme escribas.'}
          </p>

          {product.colors.length > 0 && (
            <div>
              <div className="text-xs text-[#374151] dark:text-[#D1D8D3] mb-1.5">
                Color: <span className="font-medium">{effectiveColor}</span>
              </div>
              <div className="flex flex-wrap gap-2">
                {product.colors.map((color, idx) => (
                  <button
                    key={color.id}
                    type="button"
                    onClick={() => setSelectedColorIdx(idx)}
                    className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs border transition-colors ${
                      selectedColorIdx === idx
                        ? 'border-[#4CD45A] bg-[#F0FDF1] dark:bg-[#19301C] text-[#122915] dark:text-[#95F09B]'
                        : 'border-[#E5E7EB] dark:border-[#2B352F] text-[#374151] dark:text-[#CBD5CE]'
                    }`}
                  >
                    <span
                      className="w-3 h-3 rounded-full border border-black/15"
                      style={{ backgroundColor: color.hex }}
                    />
                    {color.name}
                  </button>
                ))}
              </div>
            </div>
          )}

          {product.hasVariants && product.sizes.length > 0 && (
            <div>
              <div className="text-xs text-[#374151] dark:text-[#D1D8D3] mb-1.5">
                Talla disponible
              </div>
              <div className="flex flex-wrap gap-1.5">
                {product.sizes.map((sz) => (
                  <button
                    key={sz}
                    type="button"
                    onClick={() => setSelectedSize(sz)}
                    className={`min-w-[38px] h-9 px-2.5 rounded-lg text-xs font-semibold transition-colors ${
                      effectiveSize === sz
                        ? 'bg-[#95F09B] text-[#122915]'
                        : 'bg-[#F2F3F4] dark:bg-[#232B26] text-[#374151] dark:text-[#CBD5CE] hover:bg-[#E5E7EB]'
                    }`}
                  >
                    {sz}
                  </button>
                ))}
              </div>
            </div>
          )}

          {showStock && typeof totalStock === 'number' && (
            <div className="flex items-center gap-1.5 text-xs text-[#4B5563] dark:text-[#A3AFA6] tabular-nums">
              <Check className="w-3.5 h-3.5 text-[#2CB33B]" />
              <span>
                {totalStock > 0
                  ? `${totalStock} unidades disponibles`
                  : 'Agotado temporalmente'}
              </span>
            </div>
          )}

          {(product.material || product.features || product.careInstructions) && (
            <div className="pt-3 border-t border-[#ECEFEF] dark:border-[#27312B] space-y-2 text-xs text-[#4B5563] dark:text-[#A3AFA6]">
              {product.material && (
                <div>
                  <span className="font-medium text-[#111827] dark:text-[#F1F5F2]">Material: </span>
                  {product.material}
                </div>
              )}
              {product.features && (
                <div>
                  <span className="font-medium text-[#111827] dark:text-[#F1F5F2]">Características: </span>
                  {product.features}
                </div>
              )}
              {product.careInstructions && (
                <div>
                  <span className="font-medium text-[#111827] dark:text-[#F1F5F2]">Cuidados: </span>
                  {product.careInstructions}
                </div>
              )}
            </div>
          )}

          <div className="mt-auto pt-1">
          {!showInquiryForm ? (
            <button
              type="button"
              onClick={() => {
                setReadyWaUrl('');
                setInqMessage(
                  `Hola, me interesa "${product.name.trim() || 'este producto'}" (${effectiveColor} · talla ${effectiveSize}). ¿Está disponible?`
                );
                setShowInquiryForm(true);
              }}
              className="w-full inline-flex items-center justify-center gap-2 rounded-xl bg-[#95F09B] hover:bg-[#7AE682] text-[#122915] font-semibold text-sm py-2.5 px-4 transition-colors whitespace-nowrap"
            >
              <MessageCircle className="w-4 h-4" />
              Consultar por WhatsApp
            </button>
          ) : (
            <div className="rounded-xl bg-[#F5F7F5] dark:bg-[#131915] border border-[#E2E8E4] dark:border-[#27312B] p-3.5 space-y-2.5">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-semibold text-[#111827] dark:text-[#F1F5F2]">
                  Envía tu primer mensaje
                </span>
                <button
                  type="button"
                  onClick={() => {
                    setShowInquiryForm(false);
                    setReadyWaUrl('');
                  }}
                  aria-label="Cerrar formulario de consulta"
                  className="p-1 rounded-lg text-[#6B7280] hover:bg-[#E7ECE8] dark:hover:bg-[#232B26]"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              </div>
              <input
                type="text"
                value={inqName}
                onChange={(e) => setInqName(e.target.value)}
                placeholder="Tu nombre"
                className={`${inputClassName} py-2 text-xs`}
              />
              <input
                type="tel"
                value={inqPhone}
                onChange={(e) => setInqPhone(e.target.value)}
                placeholder="Tu WhatsApp (opcional, ej. 991614874)"
                className={`${inputClassName} py-2 text-xs`}
              />
              <textarea
                rows={2}
                value={inqMessage}
                onChange={(e) => setInqMessage(e.target.value)}
                placeholder="Escribe tu consulta..."
                className={`${inputClassName} py-2 text-xs`}
              />
              {!readyWaUrl ? (
                <button
                  type="button"
                  onClick={() => {
                    const cleanMsg =
                      inqMessage.trim() ||
                      `Hola, me interesa "${product.name.trim() || 'este producto'}" (${effectiveColor} · talla ${effectiveSize}).`;
                    const cleanName = inqName.trim() || 'Visitante web';
                    onSimulateInquiry?.({
                      customerName: cleanName,
                      phone: inqPhone.trim(),
                      color: effectiveColor,
                      size: effectiveSize,
                      message: cleanMsg,
                    });
                    const url = buildWhatsappUrl(
                      whatsappNumber,
                      `Hola, soy ${cleanName}. ${cleanMsg}`
                    );
                    setReadyWaUrl(url);
                  }}
                  className="w-full inline-flex items-center justify-center gap-2 rounded-xl bg-[#95F09B] hover:bg-[#7AE682] text-[#122915] font-semibold text-xs py-2 px-3 transition-colors"
                >
                  <MessageCircle className="w-3.5 h-3.5" />
                  Guardar consulta y preparar WhatsApp
                </button>
              ) : (
                <div className="space-y-2">
                  <p className="text-[11px] text-[#1F6A27] dark:text-[#95F09B] font-medium">
                    Consulta guardada. Ahora puedes abrir el chat en WhatsApp:
                  </p>
                  <a
                    href={readyWaUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="w-full inline-flex items-center justify-center gap-2 rounded-xl bg-[#122915] text-[#95F09B] font-semibold text-xs py-2 px-3 hover:opacity-95"
                  >
                    <ExternalLink className="w-3.5 h-3.5" />
                    Abrir chat en WhatsApp
                  </a>
                </div>
              )}
            </div>
          )}
          </div>
        </div>
      </div>
    </article>
  );
}
