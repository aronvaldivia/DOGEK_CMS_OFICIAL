import type {
  Category,
  Customer,
  OrderItem,
  Product,
  ProductColor,
  ProductImage,
  ProductVariant,
  SheetTabSchema,
  StoreDatabaseSnapshot,
} from '../types/cms';

export function createId(prefix: string): string {
  const rand =
    typeof globalThis.crypto !== 'undefined' && typeof globalThis.crypto.randomUUID === 'function'
      ? globalThis.crypto.randomUUID().slice(0, 8)
      : Math.random().toString(36).slice(2, 10);
  return `${prefix}_${rand}`;
}

export function slugify(value: string): string {
  return value
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9\s-]/g, '')
    .replace(/\s+/g, '-')
    .replace(/-+/g, '-');
}

export function formatCurrency(amount: number, symbol = 'S/'): string {
  const safe = Number.isFinite(amount) ? amount : 0;
  const formatted = safe.toLocaleString('en-US', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
  const spacer = symbol.endsWith('/') ? ' ' : '';
  return `${symbol}${spacer}${formatted}`;
}

export function calculateDiscountPercent(price: number, previousPrice?: number | null): number {
  if (!previousPrice || previousPrice <= 0 || price >= previousPrice) return 0;
  return Math.round(((previousPrice - price) / previousPrice) * 100);
}

export function generateOrderCode(existingOrders: Array<{ code: string }>, year = new Date().getFullYear()): string {
  const prefix = `ORD-${year}-`;
  let maxSeq = 0;
  for (const order of existingOrders) {
    if (order.code.startsWith(prefix)) {
      const seq = Number.parseInt(order.code.slice(prefix.length), 10);
      if (Number.isFinite(seq) && seq > maxSeq) maxSeq = seq;
    }
  }
  return `${prefix}${String(maxSeq + 1).padStart(4, '0')}`;
}

export function calculateOrderItemsTotal(items: Array<Pick<OrderItem, 'quantity' | 'unitPrice'>>): number {
  const sum = items.reduce((acc, item) => {
    const qty = Number.isFinite(item.quantity) && item.quantity > 0 ? item.quantity : 0;
    const price = Number.isFinite(item.unitPrice) && item.unitPrice >= 0 ? item.unitPrice : 0;
    return acc + qty * price;
  }, 0);
  return Math.round(sum * 100) / 100;
}

export function normalizePhone(phone: string): string {
  return phone.replace(/[^\d+]/g, '').trim();
}

export function normalizeEmail(email: string): string {
  return email.trim().toLowerCase();
}

export function buildWhatsappUrl(phone: string, message: string): string {
  let digits = phone.replace(/\D/g, '');
  if (!digits) return '';
  // Normalize 9-digit Peruvian mobile numbers (e.g. 991614874 -> 51991614874)
  if (digits.length === 9 && digits.startsWith('9')) {
    digits = `51${digits}`;
  }
  if (digits.length < 8 || digits.length > 15) return '';
  const safeText = message.trim().slice(0, 1000);
  return safeText
    ? `https://wa.me/${digits}?text=${encodeURIComponent(safeText)}`
    : `https://wa.me/${digits}`;
}

export function findDuplicateCustomer(
  customers: Customer[],
  candidate: { email?: string; phone?: string },
  excludeId?: string
): Customer | undefined {
  const email = candidate.email ? normalizeEmail(candidate.email) : '';
  const phone = candidate.phone ? normalizePhone(candidate.phone) : '';
  return customers.find((c) => {
    if (excludeId && c.id === excludeId) return false;
    if (email && c.email && normalizeEmail(c.email) === email) return true;
    if (phone && c.phone && normalizePhone(c.phone) === phone && phone.length >= 6) return true;
    return false;
  });
}

export function isNumericSize(size: string): boolean {
  return /^\d+(?:\.\d+)?$/.test(size.trim());
}

export function buildVariantMatrix(
  productId: string,
  baseSku: string,
  colors: ProductColor[],
  sizes: string[],
  existingVariants: ProductVariant[]
): ProductVariant[] {
  const effectiveColors: ProductColor[] =
    colors.length > 0 ? colors : [{ id: 'default_color', name: 'Único', hex: '#D1D5DB' }];
  const effectiveSizes = sizes.length > 0 ? sizes : ['Única'];

  const next: ProductVariant[] = [];
  for (const color of effectiveColors) {
    for (const size of effectiveSizes) {
      const existing = existingVariants.find(
        (v) =>
          v.productId === productId &&
          v.colorName.toLowerCase() === color.name.toLowerCase() &&
          v.size.toLowerCase() === size.toLowerCase()
      );
      if (existing) {
        next.push({ ...existing, colorHex: color.hex });
      } else {
        const skuSuffix = `${slugify(color.name).slice(0, 3).toUpperCase() || 'UNI'}-${size
          .toUpperCase()
          .replace(/[^A-Z0-9]/g, '')}`;
        next.push({
          id: createId('var'),
          productId,
          colorName: color.name,
          colorHex: color.hex,
          size,
          sku: `${baseSku || 'PRD'}-${skuSuffix}`,
          stock: 0,
          active: true,
        });
      }
    }
  }
  return next;
}

export function getProductTotalStock(product: Product, variants: ProductVariant[]): number {
  if (!product.hasVariants) return Math.max(0, product.simpleStock || 0);
  return variants
    .filter((v) => v.productId === product.id && v.active)
    .reduce((acc, v) => acc + Math.max(0, v.stock || 0), 0);
}

export function reassignProductsForCategoryDeletion(
  products: Product[],
  deletingCategoryId: string,
  replacementCategoryId: string
): Product[] {
  return products.map((product) => {
    if (product.categoryId === deletingCategoryId) {
      return { ...product, categoryId: replacementCategoryId, subcategoryId: null };
    }
    if (product.subcategoryId === deletingCategoryId) {
      return { ...product, subcategoryId: null };
    }
    return product;
  });
}

export function countProductsInCategory(products: Product[], categoryId: string): number {
  return products.filter((p) => p.categoryId === categoryId || p.subcategoryId === categoryId).length;
}

export function getCategoryPathLabel(categoryId: string, categories: Category[]): string {
  const cat = categories.find((c) => c.id === categoryId);
  if (!cat) return 'Sin categoría';
  if (!cat.parentId) return cat.name;
  const parent = categories.find((c) => c.id === cat.parentId);
  return parent ? `${parent.name} / ${cat.name}` : cat.name;
}

export function validateSheetSchemaStructure(
  existingTabNames: string[],
  requiredSheets: SheetTabSchema[]
): { valid: boolean; missingTabs: string[]; presentCount: number } {
  const set = new Set(existingTabNames.map((n) => n.trim().toLowerCase()));
  const missingTabs = requiredSheets
    .filter((s) => !set.has(s.name.toLowerCase()))
    .map((s) => s.name);
  return {
    valid: missingTabs.length === 0,
    missingTabs,
    presentCount: requiredSheets.length - missingTabs.length,
  };
}

export function isSafeAssetUrl(url: string): boolean {
  const trimmed = url.trim();
  if (!trimmed) return false;
  if (trimmed.startsWith('/')) return !trimmed.startsWith('//');
  if (/^data:image\/(png|jpeg|jpg|webp|gif);base64,/i.test(trimmed)) return true;
  try {
    const parsed = new URL(trimmed);
    return parsed.protocol === 'https:' || parsed.protocol === 'http:';
  } catch {
    return false;
  }
}

export function formatShortDate(iso: string): string {
  try {
    const date = new Date(iso);
    if (Number.isNaN(date.getTime())) return iso;
    return date.toLocaleDateString('es-PE', {
      timeZone: 'America/Lima',
      day: '2-digit',
      month: 'short',
      year: 'numeric',
    });
  } catch {
    return iso;
  }
}

export function formatDateTime(iso: string): string {
  try {
    const date = new Date(iso);
    if (Number.isNaN(date.getTime())) return iso;
    return date.toLocaleString('es-PE', {
      timeZone: 'America/Lima',
      day: '2-digit',
      month: 'short',
      hour: '2-digit',
      minute: '2-digit',
    });
  } catch {
    return iso;
  }
}

export const SHEETS_MAX_CELL_CHARS = 49000;

export function findOversizedInlineImages(
  images: Pick<ProductImage, 'id' | 'alt' | 'url'>[],
  maxChars: number = SHEETS_MAX_CELL_CHARS
): Pick<ProductImage, 'id' | 'alt' | 'url'>[] {
  return images.filter(
    (img) =>
      typeof img.url === 'string' &&
      img.url.startsWith('data:image/') &&
      img.url.length > maxChars
  );
}

export function isSnapshotPopulated(
  snapshot: Pick<
    StoreDatabaseSnapshot,
    'products' | 'categories' | 'tags' | 'customers' | 'inquiries' | 'orders'
  >
): boolean {
  return (
    snapshot.products.length > 0 ||
    snapshot.categories.length > 0 ||
    snapshot.tags.length > 0 ||
    snapshot.customers.length > 0 ||
    snapshot.inquiries.length > 0 ||
    snapshot.orders.length > 0
  );
}

/**
 * Strips leading '+' and non-digit characters so phone numbers never trigger
 * formula parsing errors (#ERROR!) in Google Sheets.
 */
export function normalizeSheetPhone(raw: string): string {
  return raw.replace(/\D/g, '');
}

