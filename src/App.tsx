import React, { useCallback, useEffect, useRef, useState } from 'react';
import type {
  ActivityEvent,
  Category,
  CommercialTag,
  EnabledModules,
  Inquiry,
  InquiryStatus,
  IntegrationStatus,
  NavSectionId,
  Order,
  OrderItem,
  OrderStatus,
  Product,
  ProductImage,
  ProductVariant,
  StoreDatabaseSnapshot,
  StoreSettings,
} from './types/cms';
import {
  fetchRemoteSnapshotResult,
  pushRemoteSnapshot,
  storageAdapter,
} from './services/storage/storageProvider';
import {
  createId,
  generateOrderCode,
  isSnapshotPopulated,
  normalizeSheetPhone,
  reassignProductsForCategoryDeletion,
  slugify,
} from './utils/cmsLogic';
import { Sidebar } from './components/layout/Sidebar';
import { Topbar } from './components/layout/Topbar';
import { LoginScreen } from './components/auth/LoginScreen';
import { DashboardView } from './components/dashboard/DashboardView';
import { ProductsView } from './components/products/ProductsView';
import { ProductEditor } from './components/products/ProductEditor';
import { CategoriesView } from './components/categories/CategoriesView';
import { GalleryView } from './components/gallery/GalleryView';
import { InquiriesView } from './components/commercial/InquiriesView';
import { OrdersView } from './components/commercial/OrdersView';
import { CustomersView } from './components/commercial/CustomersView';
import {
  GeneralSettingsView,
  StoreInfoView,
  UsersAccessView,
} from './components/settings/StoreAndSettingsViews';
import { ToastStack, type ToastMessage } from './components/ui/Primitives';

const SECTION_TITLES: Record<NavSectionId, string> = {
  dashboard: 'Dashboard',
  products: 'Productos',
  categories: 'Categorías y etiquetas',
  gallery: 'Galería',
  inquiries: 'Consultas',
  orders: 'Pedidos',
  customers: 'Clientes',
  store_info: 'Información de la tienda',
  settings: 'Configuración general',
  users: 'Usuarios y accesos',
};

const SEARCH_PLACEHOLDERS: Partial<Record<NavSectionId, string>> = {
  categories: 'Buscar categorías, subcategorías o etiquetas...',
  inquiries: 'Buscar por producto, cliente, teléfono o mensaje...',
  orders: 'Buscar por código, cliente, teléfono o estado...',
  customers: 'Buscar por nombre, correo, teléfono o ciudad...',
};

export default function App() {
  const [db, setDb] = useState<StoreDatabaseSnapshot>(() => storageAdapter.loadSnapshot());

  const [section, setSection] = useState<NavSectionId>('dashboard');
  const [editingProductId, setEditingProductId] = useState<string | 'new' | null>(null);
  const [globalSearch, setGlobalSearch] = useState('');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  // Dark mode persisted cleanly
  const [darkMode, setDarkMode] = useState<boolean>(() => {
    try {
      return window.localStorage.getItem('dogek_cms_dark_mode') === '1';
    } catch {
      return false;
    }
  });

  // Server integration status & session (HttpOnly cookie + optional in-memory Bearer token)
  const [integrationStatus, setIntegrationStatus] = useState<IntegrationStatus | null>(null);
  const [authToken, setAuthToken] = useState<string | null>(null);
  const [authEmail, setAuthEmail] = useState<string | null>(null);
  const [authChecked, setAuthChecked] = useState(false);

  const [toasts, setToasts] = useState<ToastMessage[]>([]);

  // Refs for safe, serialized automatic cloud sync
  const authTokenRef = useRef<string | null>(null);
  const sheetsEnabledRef = useRef(false);
  const remoteCheckDoneRef = useRef(false);
  const loadedRemoteSessionRef = useRef<string | null>(null);
  const syncTimerRef = useRef<number | null>(null);
  const syncInFlightRef = useRef(false);
  const queuedSnapshotRef = useRef<StoreDatabaseSnapshot | null>(null);

  const notify = useCallback((text: string, tone: ToastMessage['tone'] = 'success') => {
    const id = createId('tst');
    setToasts((prev) => [...prev, { id, text, tone }]);
    window.setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 3600);
  }, []);

  useEffect(() => {
    document.documentElement.classList.toggle('dark', darkMode);
    try {
      window.localStorage.setItem('dogek_cms_dark_mode', darkMode ? '1' : '0');
    } catch {
      // ignore
    }
  }, [darkMode]);

  // Fetch server integration capabilities & verify active HttpOnly session cookie
  useEffect(() => {
    Promise.all([
      fetch('/api/integrations/status', { credentials: 'same-origin' })
        .then((r) => (r.ok ? r.json() : null))
        .catch(() => null),
      fetch('/api/auth/me', { credentials: 'same-origin' })
        .then((r) => (r.ok ? r.json() : null))
        .catch(() => null),
    ]).then(([statusRes, meRes]) => {
      if (statusRes?.ok && statusRes.status) setIntegrationStatus(statusRes.status);
      if (meRes?.ok && meRes.authenticated) {
        setAuthEmail(meRes.username || meRes.email || 'admin');
      }
      setAuthChecked(true);
    });
  }, []);

  // Keyboard shortcut ⌘K / Ctrl+K focuses search
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        document.getElementById('global-cms-search')?.focus();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  const flushQueuedSync = useCallback(async () => {
    if (syncInFlightRef.current || !queuedSnapshotRef.current) return;
    if (!sheetsEnabledRef.current) {
      queuedSnapshotRef.current = null;
      return;
    }

    const nextSnapshot = queuedSnapshotRef.current;
    queuedSnapshotRef.current = null;
    syncInFlightRef.current = true;
    try {
      const result = await pushRemoteSnapshot(nextSnapshot, authTokenRef.current);
      if (!result.ok) {
        notify(
          result.error || 'No se pudieron guardar los cambios en el almacenamiento en la nube.',
          'error'
        );
      }
    } finally {
      syncInFlightRef.current = false;
      if (queuedSnapshotRef.current) {
        void flushQueuedSync();
      }
    }
  }, [notify]);

  const scheduleRemoteSync = useCallback(
    (snapshot: StoreDatabaseSnapshot) => {
      if (!sheetsEnabledRef.current || !remoteCheckDoneRef.current) return;
      queuedSnapshotRef.current = snapshot;
      if (syncTimerRef.current !== null) {
        window.clearTimeout(syncTimerRef.current);
      }
      syncTimerRef.current = window.setTimeout(() => {
        syncTimerRef.current = null;
        void flushQueuedSync();
      }, 800);
    },
    [flushQueuedSync]
  );

  // Sync auth & integration refs
  useEffect(() => {
    authTokenRef.current = authToken;
  }, [authToken]);

  useEffect(() => {
    const isAuth = Boolean(authToken || authEmail);
    const sheetsReady = Boolean(isAuth && integrationStatus?.googleSheetsConfigured);
    sheetsEnabledRef.current = sheetsReady;

    if (!isAuth) {
      remoteCheckDoneRef.current = false;
      loadedRemoteSessionRef.current = null;
      queuedSnapshotRef.current = null;
      if (syncTimerRef.current !== null) {
        window.clearTimeout(syncTimerRef.current);
        syncTimerRef.current = null;
      }
      return;
    }

    if (!sheetsReady) {
      return;
    }

    const sessionKey = authEmail || authToken || 'active';
    if (loadedRemoteSessionRef.current === sessionKey) return;
    loadedRemoteSessionRef.current = sessionKey;
    remoteCheckDoneRef.current = false;

    let cancelled = false;
    fetchRemoteSnapshotResult(authToken).then((res) => {
      if (cancelled) return;
      if (res.ok && res.snapshot) {
        if (isSnapshotPopulated(res.snapshot)) {
          storageAdapter.saveSnapshot(res.snapshot);
          setDb(res.snapshot);
        }
      } else if (res.error) {
        notify(res.error, 'error');
      }
      remoteCheckDoneRef.current = true;
    });

    return () => {
      cancelled = true;
      if (!remoteCheckDoneRef.current && loadedRemoteSessionRef.current === sessionKey) {
        loadedRemoteSessionRef.current = null;
      }
    };
  }, [authToken, authEmail, integrationStatus?.googleSheetsConfigured, notify]);

  useEffect(() => {
    return () => {
      if (syncTimerRef.current !== null) {
        window.clearTimeout(syncTimerRef.current);
      }
    };
  }, []);

  const updateDb = (
    updater: (prev: StoreDatabaseSnapshot) => StoreDatabaseSnapshot,
    activityEvent?: Omit<ActivityEvent, 'id' | 'timestamp' | 'actor'>
  ) => {
    setDb((prev) => {
      const nextBase = updater(prev);
      const actorEmail = authEmail || prev.users[0]?.email || prev.settings.contactEmail || 'admin';
      const next: StoreDatabaseSnapshot = activityEvent
        ? {
            ...nextBase,
            activity: [
              {
                id: createId('act'),
                ...activityEvent,
                timestamp: new Date().toISOString(),
                actor: actorEmail,
              },
              ...nextBase.activity,
            ].slice(0, 40),
          }
        : nextBase;
      storageAdapter.saveSnapshot(next);
      scheduleRemoteSync(next);
      return next;
    });
  };

  const handleNavigate = (next: NavSectionId) => {
    setSection(next);
    setEditingProductId(null);
    setGlobalSearch('');
  };

  // --- PRODUCTS CRUD ---
  const handleSaveProduct = (payload: {
    product: Product;
    images: ProductImage[];
    variants: ProductVariant[];
  }) => {
    const isExisting = db.products.some((p) => p.id === payload.product.id);
    updateDb(
      (prev) => {
        const products = isExisting
          ? prev.products.map((p) => (p.id === payload.product.id ? payload.product : p))
          : [payload.product, ...prev.products];
        const productImages = [
          ...prev.productImages.filter((i) => i.productId !== payload.product.id),
          ...payload.images,
        ];
        const variants = [
          ...prev.variants.filter((v) => v.productId !== payload.product.id),
          ...payload.variants,
        ];
        const productTags = [
          ...prev.productTags.filter((pt) => pt.productId !== payload.product.id),
          ...payload.product.tagIds.map((tagId) => ({
            productId: payload.product.id,
            tagId,
          })),
        ];
        return {
          ...prev,
          products,
          productImages,
          variants,
          productTags,
        };
      },
      {
        entityType: 'product',
        action: isExisting ? 'Producto actualizado' : 'Producto creado',
        detail: `${payload.product.name} (${payload.product.status === 'published' ? 'Publicado' : 'Borrador'})`,
      }
    );
    setEditingProductId(null);
    setSection('products');
    notify(
      payload.product.status === 'published'
        ? 'Producto guardado y publicado.'
        : 'Producto guardado como borrador.'
    );
  };

  const handleDuplicateProduct = (productId: string) => {
    const source = db.products.find((p) => p.id === productId);
    if (!source) return;
    const newId = createId('prd');
    const now = new Date().toISOString();
    const copy: Product = {
      ...source,
      id: newId,
      name: `${source.name} (Copia)`,
      sku: `${source.sku}-COP`,
      slug: `${source.slug}-copia`,
      status: 'draft',
      featured: false,
      createdAt: now,
      updatedAt: now,
    };
    const copiedImgs = db.productImages
      .filter((i) => i.productId === productId)
      .map((i) => ({ ...i, id: createId('img'), productId: newId }));
    const copiedVars = db.variants
      .filter((v) => v.productId === productId)
      .map((v) => ({ ...v, id: createId('var'), productId: newId, sku: `${v.sku}-C` }));
    updateDb(
      (prev) => ({
        ...prev,
        products: [copy, ...prev.products],
        productImages: [...prev.productImages, ...copiedImgs],
        variants: [...prev.variants, ...copiedVars],
      }),
      {
        entityType: 'product',
        action: 'Producto duplicado',
        detail: copy.name,
      }
    );
    notify('Producto duplicado en borradores.');
  };

  const handleDeleteProduct = (productId: string) => {
    const target = db.products.find((p) => p.id === productId);
    updateDb(
      (prev) => ({
        ...prev,
        products: prev.products.filter((p) => p.id !== productId),
        productImages: prev.productImages.filter((i) => i.productId !== productId),
        variants: prev.variants.filter((v) => v.productId !== productId),
        productTags: prev.productTags.filter((pt) => pt.productId !== productId),
      }),
      target
        ? {
            entityType: 'product',
            action: 'Producto eliminado',
            detail: target.name,
          }
        : undefined
    );
    notify('Producto eliminado.', 'info');
  };

  // --- CATEGORIES, TAGS & CUSTOM FIELDS ---
  const handleQuickAddCategory = (name: string): Category => {
    const created: Category = {
      id: createId('cat'),
      name,
      slug: slugify(name),
      description: '',
      parentId: null,
      sortOrder: db.categories.length + 1,
      active: true,
      createdAt: new Date().toISOString(),
    };
    updateDb(
      (prev) => ({ ...prev, categories: [...prev.categories, created] }),
      { entityType: 'category', action: 'Categoría creada', detail: name }
    );
    notify(`Categoría "${name}" creada.`);
    return created;
  };

  const handleSaveCategory = (cat: Category) => {
    const exists = db.categories.some((c) => c.id === cat.id);
    updateDb(
      (prev) => ({
        ...prev,
        categories: exists
          ? prev.categories.map((c) => (c.id === cat.id ? cat : c))
          : [...prev.categories, cat],
      }),
      {
        entityType: 'category',
        action: exists ? 'Categoría actualizada' : 'Categoría creada',
        detail: cat.name,
      }
    );
    notify(exists ? 'Categoría actualizada.' : 'Categoría creada.');
  };

  const handleDeleteCategory = (id: string, reassignToId?: string) => {
    const target = db.categories.find((c) => c.id === id);
    updateDb(
      (prev) => ({
        ...prev,
        products: reassignToId
          ? reassignProductsForCategoryDeletion(prev.products, id, reassignToId)
          : prev.products,
        categories: prev.categories
          .filter((c) => c.id !== id)
          .map((c) => (c.parentId === id ? { ...c, parentId: null } : c)),
      }),
      target
        ? {
            entityType: 'category',
            action: 'Categoría eliminada',
            detail: target.name,
          }
        : undefined
    );
    notify('Categoría eliminada correctamente.', 'info');
  };

  // --- INQUIRIES & ORDERS ---
  const handleConvertInquiryToOrder = (inq: Inquiry) => {
    const product = db.products.find((p) => p.id === inq.productId);
    const unitPrice = product?.price ?? 0;
    const orderId = createId('ord');
    const now = new Date().toISOString();
    const orderItem: OrderItem = {
      id: createId('oi'),
      orderId,
      productId: inq.productId,
      productName: inq.productName,
      variantLabel: `${inq.color} · ${inq.size}`,
      quantity: inq.quantity,
      unitPrice,
      subtotal: Math.round(unitPrice * inq.quantity * 100) / 100,
    };
    const newOrder: Order = {
      id: orderId,
      code: generateOrderCode(db.orders),
      customerId: inq.customerId ?? '',
      customerName: inq.customerName,
      phone: inq.phone,
      date: now.slice(0, 10),
      address: '',
      paymentMethod: 'Yape',
      status: 'Pendiente',
      total: orderItem.subtotal,
      notes: `Convertido desde consulta ${inq.source}.`,
      inquiryId: inq.id,
      createdAt: now,
      updatedAt: now,
    };

    updateDb(
      (prev) => ({
        ...prev,
        orders: [newOrder, ...prev.orders],
        orderItems: [orderItem, ...prev.orderItems],
        inquiries: prev.inquiries.map((item) =>
          item.id === inq.id
            ? { ...item, status: 'order_confirmed', updatedAt: now }
            : item
        ),
      }),
      {
        entityType: 'order',
        action: 'Pedido creado desde consulta',
        detail: `${newOrder.code} · ${newOrder.customerName}`,
      }
    );
    notify(`Consulta convertida en pedido ${newOrder.code}.`);
  };

  // --- MODULES, GOOGLE SHEETS SYNC & BACKUP ---
  const handleUpdateModules = (modules: EnabledModules) => {
    updateDb(
      (prev) => ({ ...prev, enabledModules: modules }),
      {
        entityType: 'settings',
        action: 'Módulos actualizados',
        detail: 'Configuración de módulos del panel',
      }
    );
    notify('Módulos actualizados.');
  };

  const isAuthenticated = Boolean(authToken || authEmail);

  const handlePingSheets = async () => {
    if (!isAuthenticated) {
      notify('Inicia sesión para verificar la conexión.', 'error');
      return;
    }
    try {
      const headers: Record<string, string> = { 'Content-Type': 'application/json' };
      if (authToken) headers.Authorization = `Bearer ${authToken}`;
      const res = await fetch('/api/sheets/ping', {
        method: 'POST',
        credentials: 'same-origin',
        headers,
      });
      const data = await res.json().catch(() => ({ ok: false }));
      if (!res.ok || !data?.ok) {
        notify(data?.error || 'No se pudo verificar la conexión con Google Sheets.', 'error');
        return;
      }
      const tabsCount = Array.isArray(data.checks) ? data.checks.length : 11;
      notify(`Conexión activa con el almacenamiento en la nube (${tabsCount} pestañas).`);
    } catch {
      notify('Error de conexión con el servidor.', 'error');
    }
  };

  const handlePullFromSheets = async () => {
    if (!isAuthenticated) {
      notify('Inicia sesión para recargar datos.', 'error');
      return;
    }
    const result = await fetchRemoteSnapshotResult(authToken);
    if (!result.ok || !result.snapshot) {
      notify(result.error || 'No se pudo obtener información de la nube.', 'error');
      return;
    }
    storageAdapter.saveSnapshot(result.snapshot);
    setDb(result.snapshot);
    notify('Datos recargados desde la nube.');
  };

  const handlePushToSheets = async () => {
    if (!isAuthenticated) {
      notify('Inicia sesión para sincronizar.', 'error');
      return;
    }
    if (syncTimerRef.current !== null) {
      window.clearTimeout(syncTimerRef.current);
      syncTimerRef.current = null;
    }
    queuedSnapshotRef.current = null;
    const result = await pushRemoteSnapshot(db, authToken);
    if (!result.ok) {
      notify(result.error || 'No se pudo sincronizar con la nube.', 'error');
      return;
    }
    notify('Datos sincronizados correctamente.');
  };

  const handleExportJson = () => {
    const payload = JSON.stringify(db, null, 2);
    const blob = new Blob([payload], { type: 'application/json;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `dogek-cms-${slugify(db.settings.storeName || 'tienda')}-backup.json`;
    a.click();
    URL.revokeObjectURL(url);
    notify('Respaldo JSON descargado.');
  };

  const handleResetWorkspace = () => {
    const fresh = storageAdapter.resetSnapshot();
    setDb(fresh);
    notify('Datos restablecidos al estado inicial.', 'info');
  };

  const pendingOrdersCount = db.orders.filter((o) => o.status === 'Pendiente').length;
  const openInquiriesCount = db.inquiries.filter(
    (i) => i.status === 'received' || i.status === 'follow_up'
  ).length;
  const baseUser = db.users[0] ?? {
    id: 'usr_fallback',
    name: 'Administrador',
    email: db.settings.contactEmail || 'admin@tienda.local',
    role: 'Super Admin' as const,
    active: true,
    lastAccessAt: new Date().toISOString(),
  };
  const currentUser = {
    ...baseUser,
    name: db.settings.adminProfileName?.trim() || baseUser.name,
    role: (db.settings.adminProfileRole?.trim() || baseUser.role) as typeof baseUser.role,
    avatarUrl:
      db.settings.adminProfileAvatarUrl !== undefined
        ? db.settings.adminProfileAvatarUrl
        : baseUser.avatarUrl,
  };

  const editingProduct =
    editingProductId && editingProductId !== 'new'
      ? db.products.find((p) => p.id === editingProductId)
      : undefined;

  const handleLogout = async () => {
    await fetch('/api/auth/logout', {
      method: 'POST',
      credentials: 'same-origin',
      headers: authToken ? { Authorization: `Bearer ${authToken}` } : undefined,
    }).catch(() => {});
    setAuthToken(null);
    setAuthEmail(null);
    setEditingProductId(null);
    setSection('dashboard');
    // Refresh integration status so first-run state stays accurate
    fetch('/api/integrations/status', { credentials: 'same-origin' })
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => {
        if (data?.ok && data.status) setIntegrationStatus(data.status);
      })
      .catch(() => {});
  };

  if (!authChecked) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-[#F5F6F7] dark:bg-[#0E1110] text-sm text-[#6B7280] dark:text-[#9CA3AF]">
        Verificando sesión...
      </div>
    );
  }

  if (!isAuthenticated) {
    return (
      <LoginScreen
        storeName={db.settings.storeName}
        onAuthenticated={(token, username) => {
          setAuthToken(token);
          setAuthEmail(username);
          notify(`Bienvenido, ${username}.`, 'success');
        }}
      />
    );
  }

  return (
    <div className="min-h-screen flex bg-[#F5F6F7] dark:bg-[#0E1110] text-[#111827] dark:text-[#F1F5F2]">
      <Sidebar
        activeSection={section}
        onSelectSection={handleNavigate}
        enabledModules={db.enabledModules}
        darkMode={darkMode}
        onToggleDarkMode={() => setDarkMode((prev) => !prev)}
        onLogout={handleLogout}
        pendingOrdersCount={pendingOrdersCount}
        openInquiriesCount={openInquiriesCount}
        mobileOpen={mobileMenuOpen}
        onCloseMobile={() => setMobileMenuOpen(false)}
      />

      <div className="flex-1 flex flex-col min-w-0">
        <Topbar
          title={editingProductId ? 'Productos' : SECTION_TITLES[section]}
          searchQuery={globalSearch}
          onSearchChange={setGlobalSearch}
          showSearch={Boolean(SEARCH_PLACEHOLDERS[section]) && !editingProductId}
          searchPlaceholder={SEARCH_PLACEHOLDERS[section]}
          currentUser={currentUser}
          onOpenMobileMenu={() => setMobileMenuOpen(true)}
          onOpenUsers={() => handleNavigate('users')}
        />

        <main className="flex-1 p-4 lg:p-6 max-w-[1440px] w-full mx-auto">
          {section === 'dashboard' && (
            <DashboardView
              db={db}
              onNavigate={handleNavigate}
              onCreateProduct={() => {
                setSection('products');
                setEditingProductId('new');
              }}
              onEditProduct={(id) => {
                setSection('products');
                setEditingProductId(id);
              }}
            />
          )}

          {section === 'products' && editingProductId && (
            <ProductEditor
              key={editingProductId}
              initialProduct={editingProduct}
              initialImages={
                editingProduct
                  ? db.productImages.filter((i) => i.productId === editingProduct.id)
                  : []
              }
              initialVariants={
                editingProduct
                  ? db.variants.filter((v) => v.productId === editingProduct.id)
                  : []
              }
              categories={db.categories}
              tags={db.tags}
              enabledModules={db.enabledModules}
              currencySymbol={db.settings.currencySymbol || 'S/'}
              whatsappNumber={db.settings.whatsappNumber || '51991614874'}
              cloudinaryConfigured={Boolean(integrationStatus?.cloudinaryConfigured)}
              authToken={authToken}
              storeFolder={db.settings.storeName || 'tienda'}
              onSave={handleSaveProduct}
              onCancel={() => setEditingProductId(null)}
              onQuickAddCategory={handleQuickAddCategory}
              onRegisterWhatsappInquiry={(payload) => {
                const now = new Date().toISOString();
                updateDb(
                  (prev) => ({
                    ...prev,
                    inquiries: [
                      {
                        id: createId('inq'),
                        productId: payload.productId,
                        productName: payload.productName,
                        customerId: null,
                        customerName: payload.customerName,
                        phone: normalizeSheetPhone(payload.phone),
                        color: payload.color,
                        size: payload.size,
                        quantity: 1,
                        source: 'WhatsApp',
                        status: 'received',
                        message: payload.message,
                        createdAt: now,
                        updatedAt: now,
                      },
                      ...prev.inquiries,
                    ],
                  }),
                  {
                    entityType: 'inquiry',
                    action: 'Consulta WhatsApp guardada',
                    detail: `${payload.customerName} · ${payload.productName} (${payload.color} · ${payload.size})`,
                  }
                );
                notify('Primer mensaje guardado en Consultas.', 'success');
              }}
            />
          )}

          {section === 'products' && !editingProductId && (
            <ProductsView
              products={db.products}
              categories={db.categories}
              tags={db.tags}
              images={db.productImages}
              variants={db.variants}
              currencySymbol={db.settings.currencySymbol || 'S/'}
              showInventory={db.enabledModules.inventory}
              onCreate={() => setEditingProductId('new')}
              onEdit={(id) => setEditingProductId(id)}
              onDuplicate={handleDuplicateProduct}
              onTogglePublish={(id) => {
                updateDb((prev) => ({
                  ...prev,
                  products: prev.products.map((p) =>
                    p.id === id
                      ? {
                          ...p,
                          status: p.status === 'published' ? 'draft' : 'published',
                          updatedAt: new Date().toISOString(),
                        }
                      : p
                  ),
                }));
                notify('Estado de publicación actualizado.');
              }}
              onToggleFeatured={(id) => {
                updateDb((prev) => ({
                  ...prev,
                  products: prev.products.map((p) =>
                    p.id === id ? { ...p, featured: !p.featured } : p
                  ),
                }));
              }}
              onDelete={handleDeleteProduct}
            />
          )}

          {section === 'categories' && (
            <CategoriesView
              categories={db.categories}
              tags={db.tags}
              products={db.products}
              globalSearch={globalSearch}
              onSaveCategory={handleSaveCategory}
              onDeleteCategory={handleDeleteCategory}
              onSaveTag={(tag: CommercialTag) => {
                updateDb((prev) => ({ ...prev, tags: [...prev.tags, tag] }));
                notify(`Etiqueta "${tag.name}" añadida.`);
              }}
              onDeleteTag={(id) => {
                updateDb((prev) => ({
                  ...prev,
                  tags: prev.tags.filter((t) => t.id !== id),
                  products: prev.products.map((p) => ({
                    ...p,
                    tagIds: p.tagIds.filter((tid) => tid !== id),
                  })),
                }));
                notify('Etiqueta eliminada.', 'info');
              }}
            />
          )}

          {section === 'gallery' && (
            <GalleryView
              products={db.products}
              images={db.productImages}
              variants={db.variants}
              categories={db.categories}
              tags={db.tags}
              currencySymbol={db.settings.currencySymbol || 'S/'}
              whatsappNumber={db.settings.whatsappNumber || '51991614874'}
              showStock={db.enabledModules.inventory}
              onRegisterWhatsappInquiry={(payload) => {
                const now = new Date().toISOString();
                updateDb(
                  (prev) => ({
                    ...prev,
                    inquiries: [
                      {
                        id: createId('inq'),
                        productId: payload.productId,
                        productName: payload.productName,
                        customerId: null,
                        customerName: payload.customerName,
                        phone: normalizeSheetPhone(payload.phone),
                        color: payload.color,
                        size: payload.size,
                        quantity: 1,
                        source: 'WhatsApp',
                        status: 'received',
                        message: payload.message,
                        createdAt: now,
                        updatedAt: now,
                      },
                      ...prev.inquiries,
                    ],
                  }),
                  {
                    entityType: 'inquiry',
                    action: 'Consulta recibida',
                    detail: `${payload.productName} · ${payload.customerName} (primer mensaje)`,
                  }
                );
                notify('Primer mensaje guardado en Consultas.', 'success');
              }}
            />
          )}

          {section === 'inquiries' && (
            <InquiriesView
              inquiries={db.inquiries}
              products={db.products}
              globalSearch={globalSearch}
              onSaveInquiry={(inq) => {
                const normalizedInq = {
                  ...inq,
                  phone: normalizeSheetPhone(inq.phone),
                };
                updateDb(
                  (prev) => ({ ...prev, inquiries: [normalizedInq, ...prev.inquiries] }),
                  {
                    entityType: 'inquiry',
                    action:
                      normalizedInq.status === 'whatsapp_click'
                        ? 'Clic en WhatsApp'
                        : 'Consulta registrada',
                    detail: `${normalizedInq.productName} · ${normalizedInq.customerName}`,
                  }
                );
                notify('Consulta guardada.');
              }}
              onUpdateStatus={(id, status: InquiryStatus) => {
                updateDb((prev) => ({
                  ...prev,
                  inquiries: prev.inquiries.map((i) =>
                    i.id === id ? { ...i, status, updatedAt: new Date().toISOString() } : i
                  ),
                }));
                notify('Estado de consulta actualizado.');
              }}
              onConvertToOrder={handleConvertInquiryToOrder}
              onDeleteInquiry={(id) => {
                updateDb((prev) => ({
                  ...prev,
                  inquiries: prev.inquiries.filter((i) => i.id !== id),
                }));
                notify('Consulta eliminada.', 'info');
              }}
            />
          )}

          {section === 'orders' && (
            <OrdersView
              orders={db.orders}
              orderItems={db.orderItems}
              customers={db.customers}
              products={db.products}
              currencySymbol={db.settings.currencySymbol || 'S/'}
              globalSearch={globalSearch}
              onCreateOrder={(order, items) => {
                const normalizedOrder = {
                  ...order,
                  phone: normalizeSheetPhone(order.phone),
                };
                updateDb(
                  (prev) => ({
                    ...prev,
                    orders: [normalizedOrder, ...prev.orders],
                    orderItems: [...items, ...prev.orderItems],
                  }),
                  {
                    entityType: 'order',
                    action: 'Pedido registrado',
                    detail: `${normalizedOrder.code} de ${normalizedOrder.customerName}`,
                  }
                );
                notify(`Pedido ${normalizedOrder.code} registrado.`);
              }}
              onUpdateStatus={(orderId, status: OrderStatus) => {
                updateDb(
                  (prev) => ({
                    ...prev,
                    orders: prev.orders.map((o) =>
                      o.id === orderId
                        ? { ...o, status, updatedAt: new Date().toISOString() }
                        : o
                    ),
                  }),
                  {
                    entityType: 'order',
                    action: 'Estado de pedido actualizado',
                    detail: `Nuevo estado: ${status}`,
                  }
                );
                notify(`Pedido actualizado a ${status}.`);
              }}
              onDeleteOrder={(orderId) => {
                updateDb((prev) => ({
                  ...prev,
                  orders: prev.orders.filter((o) => o.id !== orderId),
                  orderItems: prev.orderItems.filter((oi) => oi.orderId !== orderId),
                }));
                notify('Pedido eliminado.', 'info');
              }}
            />
          )}

          {section === 'customers' && (
            <CustomersView
              customers={db.customers}
              orders={db.orders}
              inquiries={db.inquiries}
              currencySymbol={db.settings.currencySymbol || 'S/'}
              globalSearch={globalSearch}
              onSaveCustomer={(customer) => {
                const normalizedCustomer = {
                  ...customer,
                  phone: normalizeSheetPhone(customer.phone),
                };
                const exists = db.customers.some((c) => c.id === normalizedCustomer.id);
                updateDb(
                  (prev) => ({
                    ...prev,
                    customers: exists
                      ? prev.customers.map((c) =>
                          c.id === normalizedCustomer.id ? normalizedCustomer : c
                        )
                      : [normalizedCustomer, ...prev.customers],
                  }),
                  {
                    entityType: 'customer',
                    action: exists ? 'Cliente actualizado' : 'Cliente registrado',
                    detail: normalizedCustomer.fullName,
                  }
                );
                notify(exists ? 'Cliente actualizado.' : 'Cliente registrado.');
              }}
              onDeleteCustomer={(id) => {
                updateDb((prev) => ({
                  ...prev,
                  customers: prev.customers.filter((c) => c.id !== id),
                }));
                notify('Cliente eliminado.', 'info');
              }}
            />
          )}

          {section === 'store_info' && (
            <StoreInfoView
              settings={db.settings}
              onSave={(next: StoreSettings) => {
                updateDb(
                  (prev) => ({ ...prev, settings: next }),
                  { entityType: 'settings', action: 'Tienda actualizada', detail: next.storeName }
                );
                notify('Información de la tienda guardada.');
              }}
            />
          )}

          {section === 'settings' && (
            <GeneralSettingsView
              storeName={db.settings.storeName}
              enabledModules={db.enabledModules}
              settings={db.settings}
              integrationStatus={integrationStatus}
              authToken={authToken}
              isAuthenticated={isAuthenticated}
              onUpdateModules={handleUpdateModules}
              onSaveSettings={(next) => {
                updateDb((prev) => ({ ...prev, settings: next }));
                notify('Configuración guardada.');
              }}
              onPingSheets={handlePingSheets}
              onPullFromSheets={handlePullFromSheets}
              onPushToSheets={handlePushToSheets}
              onExportJson={handleExportJson}
              onResetWorkspace={handleResetWorkspace}
            />
          )}

          {section === 'users' && (
            <UsersAccessView
              integrationStatus={integrationStatus}
              authToken={authToken}
              authEmail={authEmail}
              profileName={currentUser.name}
              profileRole={String(currentUser.role)}
              profileAvatarUrl={currentUser.avatarUrl || ''}
              storeFolder={db.settings.storeName || 'tienda'}
              onSaveProfile={(nextProfile) => {
                updateDb(
                  (prev) => ({
                    ...prev,
                    settings: {
                      ...prev.settings,
                      adminProfileName: nextProfile.name,
                      adminProfileRole: nextProfile.role,
                      adminProfileAvatarUrl: nextProfile.avatarUrl,
                    },
                  }),
                  {
                    entityType: 'settings',
                    action: 'Perfil actualizado',
                    detail: `${nextProfile.name} (${nextProfile.role})`,
                  }
                );
                notify('Perfil del administrador actualizado.');
              }}
              onAuthChange={(token, email) => {
                setAuthToken(token);
                setAuthEmail(email);
              }}
              onNotify={notify}
            />
          )}
        </main>
      </div>

      <ToastStack
        toasts={toasts}
        onDismiss={(id) => setToasts((prev) => prev.filter((t) => t.id !== id))}
      />
    </div>
  );
}
