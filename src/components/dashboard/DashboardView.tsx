import React from 'react';
import {
  Plus,
  ArrowUpRight,
  Package,
  ClipboardList,
  MessageSquare,
  FolderTree,
  AlertCircle,
} from 'lucide-react';
import type {
  NavSectionId,
  StoreDatabaseSnapshot,
} from '../../types/cms';
import {
  formatCurrency,
  formatDateTime,
  getProductTotalStock,
} from '../../utils/cmsLogic';
import { cardClassName, SafeImage } from '../ui/Primitives';

interface DashboardViewProps {
  db: StoreDatabaseSnapshot;
  onNavigate: (section: NavSectionId) => void;
  onCreateProduct: () => void;
  onEditProduct: (productId: string) => void;
}

export function DashboardView({
  db,
  onNavigate,
  onCreateProduct,
  onEditProduct,
}: DashboardViewProps) {
  const totalProducts = db.products.length;
  const publishedProducts = db.products.filter((p) => p.status === 'published').length;
  const draftProducts = db.products.filter((p) => p.status === 'draft').length;
  const totalCategories = db.categories.filter((c) => !c.parentId).length;
  const subcategoriesCount = db.categories.filter((c) => Boolean(c.parentId)).length;
  const totalInquiries = db.inquiries.length;
  const whatsappClicksOnly = db.inquiries.filter((i) => i.status === 'whatsapp_click').length;
  const totalOrders = db.orders.length;
  const pendingOrders = db.orders.filter((o) => o.status === 'Pendiente').length;
  const totalRevenue = db.orders
    .filter((o) => o.status !== 'Cancelado')
    .reduce((acc, o) => acc + o.total, 0);

  const lowStockThreshold = db.settings.lowStockThreshold || 5;
  const lowStockProducts = db.products
    .map((product) => ({
      product,
      stock: getProductTotalStock(product, db.variants),
      image: db.productImages.find((img) => img.productId === product.id && img.isPrimary)?.url
        ?? db.productImages.find((img) => img.productId === product.id)?.url,
    }))
    .filter((item) => item.stock <= lowStockThreshold)
    .sort((a, b) => a.stock - b.stock);

  const rootCategories = db.categories.filter((c) => !c.parentId);
  const categoryCounts = rootCategories.map((cat) => ({
    cat,
    count: db.products.filter((p) => p.categoryId === cat.id).length,
  }));
  const maxCategoryCount = Math.max(1, ...categoryCounts.map((c) => c.count));

  const recentActivity = [...db.activity]
    .sort((a, b) => b.timestamp.localeCompare(a.timestamp))
    .slice(0, 6);

  const currency = db.settings.currencySymbol || '$';

  const kpis = [
    {
      label: 'Total de productos',
      value: totalProducts,
      sub: `${publishedProducts} ${publishedProducts === 1 ? 'publicado' : 'publicados'} · ${draftProducts} en borrador`,
      icon: Package,
      onClick: () => onNavigate('products'),
    },
    {
      label: 'Categorías activas',
      value: totalCategories,
      sub:
        subcategoriesCount === 0
          ? 'Sin subcategorías'
          : `${subcategoriesCount} ${subcategoriesCount === 1 ? 'subcategoría' : 'subcategorías'}`,
      icon: FolderTree,
      onClick: () => onNavigate('categories'),
    },
    {
      label: 'Consultas recibidas',
      value: totalInquiries,
      sub: `${whatsappClicksOnly} ${whatsappClicksOnly === 1 ? 'clic' : 'clics'} en WhatsApp sin mensaje`,
      icon: MessageSquare,
      onClick: () => onNavigate('inquiries'),
    },
    {
      label: 'Pedidos registrados',
      value: totalOrders,
      sub: `${pendingOrders} ${pendingOrders === 1 ? 'pendiente' : 'pendientes'} · ${formatCurrency(totalRevenue, currency)}`,
      icon: ClipboardList,
      onClick: () => onNavigate('orders'),
    },
  ];

  return (
    <div className="space-y-6">
      {/* Header action bar */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <p className="text-xs text-[#6B7280] dark:text-[#9CA3AF]">
            {db.settings.storeName} · {db.settings.businessType === 'ropa' ? 'Tienda de ropa' : db.settings.businessType}
          </p>
          <h2 className="font-display text-2xl font-bold text-[#111827] dark:text-[#F1F5F2] tracking-tight mt-0.5">
            Resumen operativo
          </h2>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          {db.enabledModules.products && (
            <button
              type="button"
              onClick={onCreateProduct}
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl text-sm font-semibold bg-[#95F09B] hover:bg-[#7AE682] text-[#122915] transition-colors whitespace-nowrap"
            >
              <Plus className="w-4 h-4" />
              Nuevo producto
            </button>
          )}
        </div>
      </div>

      {/* KPI Grid */}
      <section aria-label="Indicadores principales" className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        {kpis.map((kpi) => {
          const Icon = kpi.icon;
          return (
            <button
              key={kpi.label}
              type="button"
              onClick={kpi.onClick}
              className={`${cardClassName} p-5 text-left hover:border-[#95F09B] dark:hover:border-[#39693E] transition-colors group`}
            >
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-medium text-[#6B7280] dark:text-[#9CA3AF]">
                  {kpi.label}
                </span>
                <Icon className="w-4 h-4 text-[#6B7280] group-hover:text-[#1F6A27] dark:group-hover:text-[#95F09B] transition-colors" />
              </div>
              <div className="mt-2 font-display text-3xl font-bold text-[#111827] dark:text-[#F1F5F2] tabular-nums">
                {kpi.value}
              </div>
              <p className="mt-1.5 text-xs text-[#6B7280] dark:text-[#9CA3AF] truncate">
                {kpi.sub}
              </p>
            </button>
          );
        })}
      </section>

      {/* Secondary Metrics Row: Publication breakdown + Commercial split */}
      <section className="grid grid-cols-1 xl:grid-cols-12 gap-5">
        {/* Category distribution chart */}
        <div className={`${cardClassName} p-5 xl:col-span-7 flex flex-col`}>
          <div className="flex items-center justify-between gap-3 mb-5">
            <div>
              <h3 className="font-display text-base font-semibold text-[#111827] dark:text-[#F1F5F2]">
                Productos por categoría
              </h3>
              <p className="text-xs text-[#6B7280] dark:text-[#9CA3AF]">
                Distribución actual desde la fuente de almacenamiento
              </p>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('categories')}
              className="inline-flex items-center gap-1 text-xs font-medium text-[#1F6A27] dark:text-[#95F09B] hover:underline whitespace-nowrap"
            >
              Ver categorías
              <ArrowUpRight className="w-3.5 h-3.5" />
            </button>
          </div>

          {categoryCounts.length === 0 ? (
            <div className="flex-1 flex items-center justify-center py-10 text-sm text-[#6B7280] dark:text-[#9CA3AF]">
              Aún no hay categorías creadas en este negocio.
            </div>
          ) : (
            <div className="space-y-4">
              {categoryCounts.map(({ cat, count }) => {
                const pct = Math.round((count / maxCategoryCount) * 100);
                return (
                  <div key={cat.id} className="space-y-1.5">
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-medium text-[#111827] dark:text-[#F1F5F2] truncate">
                        {cat.name}
                      </span>
                      <span className="font-mono text-[#6B7280] dark:text-[#9CA3AF] tabular-nums shrink-0 ml-2">
                        {count} {count === 1 ? 'producto' : 'productos'}
                      </span>
                    </div>
                    <div className="h-2.5 w-full rounded-full bg-[#F1F3F2] dark:bg-[#1E2622] overflow-hidden">
                      <div
                        className="h-full rounded-full bg-[#95F09B] dark:bg-[#5AD665] transition-all duration-300"
                        style={{ width: `${Math.max(count > 0 ? 10 : 0, pct)}%` }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          )}

          {/* Bottom compact summary */}
          <div className="mt-6 pt-4 border-t border-[#ECEFEF] dark:border-[#242C27] grid grid-cols-3 gap-4 tabular-nums">
            <div>
              <div className="text-[11px] text-[#6B7280] dark:text-[#9CA3AF]">Publicados</div>
              <div className="text-lg font-semibold text-[#111827] dark:text-[#F1F5F2]">
                {publishedProducts}
              </div>
            </div>
            <div>
              <div className="text-[11px] text-[#6B7280] dark:text-[#9CA3AF]">Borradores</div>
              <div className="text-lg font-semibold text-[#111827] dark:text-[#F1F5F2]">
                {draftProducts}
              </div>
            </div>
            <div>
              <div className="text-[11px] text-[#6B7280] dark:text-[#9CA3AF]">Pedidos pendientes</div>
              <div className="text-lg font-semibold text-[#111827] dark:text-[#F1F5F2]">
                {pendingOrders}
              </div>
            </div>
          </div>
        </div>

        {/* Recent activity */}
        <div className={`${cardClassName} p-5 xl:col-span-5 flex flex-col`}>
          <div className="mb-4">
            <h3 className="font-display text-base font-semibold text-[#111827] dark:text-[#F1F5F2]">
              Actividad reciente
            </h3>
            <p className="text-xs text-[#6B7280] dark:text-[#9CA3AF]">
              Últimas acciones registradas en este espacio
            </p>
          </div>

          {recentActivity.length === 0 ? (
            <div className="flex-1 flex items-center justify-center py-8 text-sm text-[#6B7280]">
              Sin actividad registrada todavía.
            </div>
          ) : (
            <ul className="divide-y divide-[#F0F2F1] dark:divide-[#222A25]">
              {recentActivity.map((item) => (
                <li key={item.id} className="py-3 first:pt-0 last:pb-0">
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <div className="text-sm font-medium text-[#111827] dark:text-[#F1F5F2]">
                        {item.action}
                      </div>
                      <p className="text-xs text-[#6B7280] dark:text-[#9CA3AF] truncate mt-0.5">
                        {item.detail}
                      </p>
                    </div>
                    <time className="text-[11px] font-mono text-[#8A929A] whitespace-nowrap shrink-0 mt-0.5 tabular-nums">
                      {formatDateTime(item.timestamp)}
                    </time>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </div>
      </section>

      {/* Low Stock & Pending Orders Row */}
      <section className="grid grid-cols-1 xl:grid-cols-2 gap-5">
        {/* Pending Orders */}
        <div className={`${cardClassName} p-5`}>
          <div className="flex items-center justify-between gap-2 mb-4">
            <h3 className="font-display text-base font-semibold text-[#111827] dark:text-[#F1F5F2]">
              Pedidos recientes
            </h3>
            <button
              type="button"
              onClick={() => onNavigate('orders')}
              className="text-xs font-medium text-[#1F6A27] dark:text-[#95F09B] hover:underline whitespace-nowrap"
            >
              Administrar pedidos
            </button>
          </div>

          {db.orders.length === 0 ? (
            <p className="text-sm text-[#6B7280] dark:text-[#9CA3AF] py-6">
              No hay pedidos registrados para {db.settings.storeName}.
            </p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b border-[#ECEFEF] dark:border-[#232B26] text-left text-xs text-[#6B7280] dark:text-[#9CA3AF]">
                    <th className="pb-2.5 font-medium">Código</th>
                    <th className="pb-2.5 font-medium">Cliente</th>
                    <th className="pb-2.5 font-medium">Estado</th>
                    <th className="pb-2.5 font-medium text-right">Total</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#F2F4F3] dark:divide-[#202824]">
                  {db.orders.slice(0, 5).map((order) => (
                    <tr key={order.id} className="hover:bg-[#F8F9F8] dark:hover:bg-[#19201C]">
                      <td className="py-2.5 pr-3 font-mono text-xs text-[#374151] dark:text-[#CBD5CE] whitespace-nowrap">
                        {order.code}
                      </td>
                      <td className="py-2.5 pr-3 text-[#111827] dark:text-[#F1F5F2] truncate max-w-[160px]">
                        {order.customerName}
                      </td>
                      <td className="py-2.5 pr-3 text-xs whitespace-nowrap">
                        <span
                          className={
                            order.status === 'Pendiente'
                              ? 'text-amber-700 dark:text-amber-400 font-medium'
                              : order.status === 'Cancelado'
                                ? 'text-red-600 dark:text-red-400 font-medium'
                                : 'text-[#1F6A27] dark:text-[#95F09B] font-medium'
                          }
                        >
                          {order.status}
                        </span>
                      </td>
                      <td className="py-2.5 text-right font-mono tabular-nums text-[#111827] dark:text-[#F1F5F2] whitespace-nowrap">
                        {formatCurrency(order.total, currency)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>

        {/* Low stock notice */}
        <div className={`${cardClassName} p-5`}>
          <div className="flex items-center justify-between gap-2 mb-4">
            <h3 className="font-display text-base font-semibold text-[#111827] dark:text-[#F1F5F2] flex items-center gap-2">
              <AlertCircle className="w-4 h-4 text-amber-600 dark:text-amber-400" />
              Inventario bajo (≤ {lowStockThreshold})
            </h3>
            <button
              type="button"
              onClick={() => onNavigate('products')}
              className="text-xs font-medium text-[#1F6A27] dark:text-[#95F09B] hover:underline whitespace-nowrap"
            >
              Ver catálogo
            </button>
          </div>

          {lowStockProducts.length === 0 ? (
            <p className="text-sm text-[#6B7280] dark:text-[#9CA3AF] py-6">
              Todos los productos tienen stock por encima del umbral configurado.
            </p>
          ) : (
            <ul className="divide-y divide-[#F2F4F3] dark:divide-[#202824]">
              {lowStockProducts.slice(0, 5).map(({ product, stock, image }) => (
                <li key={product.id} className="py-2.5 first:pt-0 last:pb-0 flex items-center justify-between gap-3">
                  <div className="flex items-center gap-3 min-w-0">
                    <SafeImage
                      src={image}
                      alt={product.name}
                      fallbackLabel={product.name}
                      className="w-10 h-10 rounded-lg object-cover bg-[#EAEAEA] shrink-0"
                    />
                    <div className="min-w-0">
                      <button
                        type="button"
                        onClick={() => onEditProduct(product.id)}
                        className="text-sm font-medium text-[#111827] dark:text-[#F1F5F2] hover:underline truncate block max-w-[220px]"
                      >
                        {product.name}
                      </button>
                      <div className="text-xs text-[#6B7280] dark:text-[#9CA3AF] font-mono">
                        {product.sku}
                      </div>
                    </div>
                  </div>
                  <span className="text-xs font-semibold tabular-nums text-amber-700 dark:text-amber-400 shrink-0">
                    {stock} uds.
                  </span>
                </li>
              ))}
            </ul>
          )}
        </div>
      </section>
    </div>
  );
}
