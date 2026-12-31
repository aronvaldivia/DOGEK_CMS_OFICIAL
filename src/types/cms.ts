export type BusinessType =
  | 'ropa'
  | 'hotel'
  | 'restaurante'
  | 'inmobiliaria'
  | 'servicios';

export type ProductStatus = 'published' | 'draft' | 'archived';

export type GenderOption = 'Mujer' | 'Hombre' | 'Unisex';

export type NavSectionId =
  | 'dashboard'
  | 'products'
  | 'categories'
  | 'gallery'
  | 'inquiries'
  | 'orders'
  | 'customers'
  | 'store_info'
  | 'settings'
  | 'users';

export interface EnabledModules {
  products: boolean;
  categories: boolean;
  gallery: boolean;
  inquiries: boolean;
  orders: boolean;
  customers: boolean;
  inventory: boolean;
}

export interface ProductImage {
  id: string;
  productId: string;
  url: string;
  publicId?: string;
  provider: 'local_asset' | 'cloudinary' | 'external_url';
  alt: string;
  sortOrder: number;
  isPrimary: boolean;
  createdAt: string;
}

export interface ProductColor {
  id: string;
  name: string;
  hex: string;
}

export interface ProductVariant {
  id: string;
  productId: string;
  colorName: string;
  colorHex: string;
  size: string;
  sku: string;
  stock: number;
  priceOverride?: number;
  active: boolean;
}

export interface Category {
  id: string;
  name: string;
  slug: string;
  description: string;
  parentId: string | null;
  sortOrder: number;
  active: boolean;
  createdAt: string;
}

export interface CommercialTag {
  id: string;
  name: string;
  slug: string;
  tone: 'mint' | 'amber' | 'slate' | 'rose' | 'indigo';
  active: boolean;
}

export interface Product {
  id: string;
  sku: string;
  name: string;
  slug: string;
  description: string;
  categoryId: string;
  subcategoryId?: string | null;
  brand: string;
  price: number;
  previousPrice?: number | null;
  discountLabel?: string;
  gender: GenderOption;
  status: ProductStatus;
  featured: boolean;
  hasVariants: boolean;
  simpleStock: number;
  sizes: string[];
  colors: ProductColor[];
  tagIds: string[];
  material: string;
  features: string;
  careInstructions: string;
  sizeGuide: string;
  createdAt: string;
  updatedAt: string;
}

export interface Customer {
  id: string;
  fullName: string;
  email: string;
  phone: string;
  address: string;
  city: string;
  notes: string;
  createdAt: string;
  updatedAt: string;
}

export type InquirySource = 'WhatsApp' | 'Web' | 'Instagram' | 'Manual';

export type InquiryStatus =
  | 'whatsapp_click'
  | 'received'
  | 'follow_up'
  | 'order_confirmed'
  | 'closed';

export interface Inquiry {
  id: string;
  productId: string;
  productName: string;
  customerId?: string | null;
  customerName: string;
  phone: string;
  color: string;
  size: string;
  quantity: number;
  source: InquirySource;
  status: InquiryStatus;
  message: string;
  createdAt: string;
  updatedAt: string;
}

export type OrderStatus =
  | 'Pendiente'
  | 'Confirmado'
  | 'Preparando'
  | 'Enviado'
  | 'Entregado'
  | 'Cancelado';

export type PaymentMethod =
  | 'Yape'
  | 'Plin'
  | 'Transferencia'
  | 'Efectivo'
  | 'Tarjeta'
  | 'Contra entrega';

export interface OrderItem {
  id: string;
  orderId: string;
  productId: string;
  productName: string;
  variantLabel: string;
  quantity: number;
  unitPrice: number;
  subtotal: number;
}

export interface Order {
  id: string;
  code: string;
  customerId: string;
  customerName: string;
  phone: string;
  date: string;
  address: string;
  paymentMethod: PaymentMethod;
  status: OrderStatus;
  total: number;
  notes: string;
  inquiryId?: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface StoreSettings {
  storeName: string;
  tagline: string;
  businessType: BusinessType;
  currency: string;
  currencySymbol: string;
  whatsappNumber: string;
  contactEmail: string;
  contactPhone: string;
  address: string;
  city: string;
  instagramHandle: string;
  websiteUrl: string;
  businessHours: string;
  defaultSizeGuide: string;
  lowStockThreshold: number;
  cloudinaryCloudName: string;
  cloudinaryUploadPreset: string;
  adminProfileName?: string;
  adminProfileRole?: string;
  adminProfileAvatarUrl?: string;
}

export type AdminRole = 'Super Admin' | 'Administrador' | 'Editor' | 'Ventas';

export interface AdminUser {
  id: string;
  name: string;
  email: string;
  role: AdminRole;
  active: boolean;
  avatarUrl?: string;
  lastAccessAt: string;
}

export interface ActivityEvent {
  id: string;
  entityType: 'product' | 'category' | 'inquiry' | 'order' | 'customer' | 'settings';
  action: string;
  detail: string;
  timestamp: string;
  actor: string;
}

export interface StoreDatabaseSnapshot {
  products: Product[];
  categories: Category[];
  variants: ProductVariant[];
  productImages: ProductImage[];
  tags: CommercialTag[];
  productTags: Array<{ productId: string; tagId: string }>;
  customers: Customer[];
  inquiries: Inquiry[];
  orders: Order[];
  orderItems: OrderItem[];
  settings: StoreSettings;
  users: AdminUser[];
  activity: ActivityEvent[];
  enabledModules: EnabledModules;
}

export interface IntegrationStatus {
  googleSheetsConfigured: boolean;
  cloudinaryConfigured: boolean;
  adminPasscodeConfigured: boolean;
}

export interface SheetTabSchema {
  name: string;
  description: string;
  primaryKey: string;
  relations: string[];
  columns: string[];
}
