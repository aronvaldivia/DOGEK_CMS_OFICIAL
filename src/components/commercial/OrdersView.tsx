import React, { useMemo, useState } from 'react';
import {
  Plus,
  ClipboardList,
  Trash2,
  Eye,
  X,
} from 'lucide-react';
import type {
  Customer,
  Order,
  OrderItem,
  OrderStatus,
  PaymentMethod,
  Product,
} from '../../types/cms';
import {
  calculateOrderItemsTotal,
  createId,
  formatCurrency,
  generateOrderCode,
} from '../../utils/cmsLogic';
import {
  cardClassName,
  ConfirmDialog,
  EmptyState,
  inputClassName,
  labelClassName,
} from '../ui/Primitives';

const ORDER_STATUSES: OrderStatus[] = [
  'Pendiente',
  'Confirmado',
  'Preparando',
  'Enviado',
  'Entregado',
  'Cancelado',
];

const PAYMENT_METHODS: PaymentMethod[] = [
  'Yape',
  'Plin',
  'Transferencia',
  'Efectivo',
  'Tarjeta',
  'Contra entrega',
];

interface OrdersViewProps {
  orders: Order[];
  orderItems: OrderItem[];
  customers: Customer[];
  products: Product[];
  currencySymbol: string;
  globalSearch: string;
  onCreateOrder: (order: Order, items: OrderItem[]) => void;
  onUpdateStatus: (orderId: string, status: OrderStatus) => void;
  onDeleteOrder: (orderId: string) => void;
}

interface DraftLine {
  productId: string;
  variantLabel: string;
  quantity: number;
  unitPrice: number;
}

export function OrdersView({
  orders,
  orderItems,
  customers,
  products,
  currencySymbol,
  globalSearch,
  onCreateOrder,
  onUpdateStatus,
  onDeleteOrder,
}: OrdersViewProps) {
  const [statusFilter, setStatusFilter] = useState<'all' | OrderStatus>('all');
  const [showForm, setShowForm] = useState(false);
  const [selectedOrder, setSelectedOrder] = useState<Order | null>(null);
  const [deletingOrder, setDeletingOrder] = useState<Order | null>(null);

  // Order creation state
  const [customerId, setCustomerId] = useState(customers[0]?.id ?? '');
  const [customerName, setCustomerName] = useState('');
  const [phone, setPhone] = useState('');
  const [address, setAddress] = useState('');
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>('Yape');
  const [notes, setNotes] = useState('');
  const [lines, setLines] = useState<DraftLine[]>([
    {
      productId: products[0]?.id ?? '',
      variantLabel: 'Menta Salvia · M',
      quantity: 1,
      unitPrice: products[0]?.price ?? 0,
    },
  ]);
  const [formError, setFormError] = useState('');

  const query = globalSearch.trim().toLowerCase();

  const filtered = useMemo(
    () =>
      [...orders]
        .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
        .filter((o) => (statusFilter === 'all' ? true : o.status === statusFilter))
        .filter((o) => {
          if (!query) return true;
          return `${o.code} ${o.customerName} ${o.phone} ${o.status} ${o.paymentMethod} ${o.address}`
            .toLowerCase()
            .includes(query);
        }),
    [orders, statusFilter, query]
  );

  const draftTotal = calculateOrderItemsTotal(lines);

  const handleSelectCustomer = (id: string) => {
    setCustomerId(id);
    const cus = customers.find((c) => c.id === id);
    if (cus) {
      setCustomerName(cus.fullName);
      setPhone(cus.phone);
      setAddress([cus.address, cus.city].filter(Boolean).join(', '));
    }
  };

  const addLine = () => {
    const first = products[0];
    setLines((prev) => [
      ...prev,
      {
        productId: first?.id ?? '',
        variantLabel: 'Único · Única',
        quantity: 1,
        unitPrice: first?.price ?? 0,
      },
    ]);
  };

  const updateLine = (idx: number, patch: Partial<DraftLine>) => {
    setLines((prev) =>
      prev.map((line, i) => {
        if (i !== idx) return line;
        const next = { ...line, ...patch };
        if (patch.productId) {
          const p = products.find((prod) => prod.id === patch.productId);
          if (p) next.unitPrice = p.price;
        }
        return next;
      })
    );
  };

  const removeLine = (idx: number) => {
    setLines((prev) => prev.filter((_, i) => i !== idx));
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setFormError('');
    const effectiveName =
      customerName.trim() || customers.find((c) => c.id === customerId)?.fullName || '';
    if (!effectiveName) {
      setFormError('Indica el nombre del cliente.');
      return;
    }
    const validLines = lines.filter((l) => l.quantity > 0 && l.unitPrice >= 0);
    if (validLines.length === 0) {
      setFormError('Agrega al menos un producto al pedido.');
      return;
    }

    const orderId = createId('ord');
    const now = new Date().toISOString();
    const items: OrderItem[] = validLines.map((line) => {
      const prod = products.find((p) => p.id === line.productId);
      return {
        id: createId('oi'),
        orderId,
        productId: prod?.id ?? '',
        productName: prod?.name ?? 'Producto manual',
        variantLabel: line.variantLabel.trim() || 'Estándar',
        quantity: line.quantity,
        unitPrice: line.unitPrice,
        subtotal: Math.round(line.quantity * line.unitPrice * 100) / 100,
      };
    });

    const newOrder: Order = {
      id: orderId,
      code: generateOrderCode(orders),
      customerId: customerId || '',
      customerName: effectiveName,
      phone: phone.trim() || customers.find((c) => c.id === customerId)?.phone || '',
      date: now.slice(0, 10),
      address: address.trim(),
      paymentMethod,
      status: 'Pendiente',
      total: calculateOrderItemsTotal(items),
      notes: notes.trim(),
      inquiryId: null,
      createdAt: now,
      updatedAt: now,
    };

    onCreateOrder(newOrder, items);
    setShowForm(false);
    setCustomerName('');
    setPhone('');
    setAddress('');
    setNotes('');
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <p className="text-xs text-[#6B7280] dark:text-[#9CA3AF] tabular-nums">
            {orders.length} pedidos · {orders.filter((o) => o.status === 'Pendiente').length} pendientes
          </p>
          <h2 className="font-display text-2xl font-bold text-[#111827] dark:text-[#F1F5F2] tracking-tight mt-0.5">
            Pedidos
          </h2>
        </div>

        <button
          type="button"
          onClick={() => setShowForm((prev) => !prev)}
          className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-[#95F09B] hover:bg-[#7AE682] text-[#122915] text-sm font-semibold whitespace-nowrap"
        >
          <Plus className="w-4 h-4" />
          Registrar pedido
        </button>
      </div>

      {showForm && (
        <form onSubmit={handleSubmit} className={`${cardClassName} p-5 space-y-5`}>
          <div className="flex items-center justify-between">
            <h3 className="font-display text-base font-semibold text-[#111827] dark:text-[#F1F5F2]">
              Nuevo pedido manual ({generateOrderCode(orders)})
            </h3>
            <button
              type="button"
              onClick={() => setShowForm(false)}
              aria-label="Cerrar formulario"
              className="p-1.5 rounded-lg text-[#6B7280] hover:bg-[#F2F3F4]"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div>
              <label htmlFor="ord-cus-select" className={labelClassName}>
                Cliente registrado
              </label>
              <select
                id="ord-cus-select"
                value={customerId}
                onChange={(e) => handleSelectCustomer(e.target.value)}
                className={inputClassName}
              >
                <option value="">Nuevo / manual</option>
                {customers.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.fullName}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label htmlFor="ord-name" className={labelClassName}>
                Nombre del cliente *
              </label>
              <input
                id="ord-name"
                type="text"
                value={customerName}
                onChange={(e) => setCustomerName(e.target.value)}
                placeholder="Nombre completo"
                className={inputClassName}
              />
            </div>
            <div>
              <label htmlFor="ord-phone" className={labelClassName}>
                Teléfono
              </label>
              <input
                id="ord-phone"
                type="tel"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                placeholder="51991614874"
                className={inputClassName}
              />
            </div>
            <div className="md:col-span-2">
              <label htmlFor="ord-address" className={labelClassName}>
                Dirección de entrega
              </label>
              <input
                id="ord-address"
                type="text"
                value={address}
                onChange={(e) => setAddress(e.target.value)}
                placeholder="Av. Larco 450, Miraflores, Lima..."
                className={inputClassName}
              />
            </div>
            <div>
              <label htmlFor="ord-payment" className={labelClassName}>
                Método de pago
              </label>
              <select
                id="ord-payment"
                value={paymentMethod}
                onChange={(e) => setPaymentMethod(e.target.value as PaymentMethod)}
                className={inputClassName}
              >
                {PAYMENT_METHODS.map((pm) => (
                  <option key={pm} value={pm}>
                    {pm}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {/* Order lines */}
          <div className="space-y-2.5 pt-2 border-t border-[#ECEFEF] dark:border-[#242C27]">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-[#374151] dark:text-[#D1D8D3]">
                Productos del pedido
              </span>
              <button
                type="button"
                onClick={addLine}
                className="text-xs font-medium text-[#1F6A27] dark:text-[#95F09B] hover:underline"
              >
                + Añadir línea
              </button>
            </div>
            {lines.map((line, idx) => (
              <div key={idx} className="grid grid-cols-1 md:grid-cols-12 gap-2 items-center">
                <div className="md:col-span-4">
                  <select
                    value={line.productId}
                    aria-label="Producto"
                    onChange={(e) => updateLine(idx, { productId: e.target.value })}
                    className={inputClassName}
                  >
                    {products.map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.name}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="md:col-span-3">
                  <input
                    type="text"
                    value={line.variantLabel}
                    aria-label="Variante"
                    onChange={(e) => updateLine(idx, { variantLabel: e.target.value })}
                    placeholder="Color · Talla"
                    className={inputClassName}
                  />
                </div>
                <div className="md:col-span-2">
                  <input
                    type="number"
                    min="1"
                    aria-label="Cantidad"
                    value={line.quantity}
                    onChange={(e) =>
                      updateLine(idx, {
                        quantity: Number.parseInt(e.target.value, 10) || 1,
                      })
                    }
                    className={`${inputClassName} font-mono tabular-nums`}
                  />
                </div>
                <div className="md:col-span-2">
                  <input
                    type="number"
                    min="0"
                    step="0.01"
                    aria-label="Precio unitario"
                    value={line.unitPrice}
                    onChange={(e) =>
                      updateLine(idx, {
                        unitPrice: Number.parseFloat(e.target.value) || 0,
                      })
                    }
                    className={`${inputClassName} font-mono tabular-nums`}
                  />
                </div>
                <div className="md:col-span-1 text-right">
                  {lines.length > 1 && (
                    <button
                      type="button"
                      onClick={() => removeLine(idx)}
                      aria-label="Quitar línea"
                      className="p-2 text-[#6B7280] hover:text-red-600"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  )}
                </div>
              </div>
            ))}
          </div>

          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-3 border-t border-[#ECEFEF] dark:border-[#242C27]">
            <div className="text-sm font-semibold text-[#111827] dark:text-[#F1F5F2] tabular-nums">
              Total calculado:{' '}
              <span className="font-mono text-lg ml-1">
                {formatCurrency(draftTotal, currencySymbol)}
              </span>
            </div>
            <div className="flex items-center gap-2">
              <input
                type="text"
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="Notas internas (opcional)"
                className={`${inputClassName} w-56 hidden sm:block`}
              />
              <button
                type="submit"
                className="px-4 py-2.5 rounded-xl bg-[#95F09B] hover:bg-[#7AE682] text-[#122915] text-sm font-semibold whitespace-nowrap"
              >
                Guardar pedido
              </button>
            </div>
          </div>

          {formError && (
            <p className="text-xs text-red-600 dark:text-red-400">{formError}</p>
          )}
        </form>
      )}

      {/* Status tabs */}
      <div className="flex flex-wrap gap-1.5">
        {(['all', ...ORDER_STATUSES] as const).map((st) => (
          <button
            key={st}
            type="button"
            onClick={() => setStatusFilter(st)}
            className={`px-3 py-1.5 rounded-xl text-xs font-medium whitespace-nowrap transition-colors ${
              statusFilter === st
                ? 'bg-[#95F09B] text-[#122915]'
                : 'bg-white dark:bg-[#151A17] border border-[#E5EAE7] dark:border-[#242C27] text-[#4B5563] dark:text-[#B6C0B9]'
            }`}
          >
            {st === 'all' ? 'Todos' : st}
          </button>
        ))}
      </div>

      {filtered.length === 0 ? (
        <EmptyState
          icon={<ClipboardList className="w-6 h-6" />}
          title={query ? 'Sin pedidos coincidentes' : 'No hay pedidos en este estado'}
          description={
            query
              ? `No se encontraron pedidos para "${globalSearch.trim()}".`
              : 'Registra pedidos manualmente o convierte consultas confirmadas de WhatsApp.'
          }
          actionLabel={query ? undefined : 'Registrar pedido'}
          onAction={query ? undefined : () => setShowForm(true)}
        />
      ) : (
        <div className={`${cardClassName} overflow-hidden`}>
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="bg-[#F9FAFA] dark:bg-[#19201C] border-b border-[#ECEFEF] dark:border-[#232B26] text-left text-xs text-[#6B7280] dark:text-[#9CA3AF]">
                  <th className="py-3 px-4 font-medium">Código</th>
                  <th className="py-3 px-3 font-medium">Cliente</th>
                  <th className="py-3 px-3 font-medium">Fecha</th>
                  <th className="py-3 px-3 font-medium">Pago</th>
                  <th className="py-3 px-3 font-medium">Estado</th>
                  <th className="py-3 px-3 font-medium text-right">Total</th>
                  <th className="py-3 px-4 font-medium text-right">Acciones</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#F0F2F1] dark:divide-[#202824]">
                {filtered.map((order) => (
                  <tr key={order.id} className="hover:bg-[#F9FAF9] dark:hover:bg-[#19201C]">
                    <td className="py-3 px-4 font-mono text-xs font-medium text-[#111827] dark:text-[#F1F5F2] whitespace-nowrap">
                      {order.code}
                    </td>
                    <td className="py-3 px-3">
                      <div className="font-medium text-[#111827] dark:text-[#F1F5F2]">
                        {order.customerName}
                      </div>
                      <div className="text-xs font-mono text-[#6B7280] dark:text-[#9CA3AF]">
                        {order.phone || 'Sin teléfono'}
                      </div>
                    </td>
                    <td className="py-3 px-3 font-mono text-xs text-[#6B7280] dark:text-[#9CA3AF] whitespace-nowrap tabular-nums">
                      {order.date}
                    </td>
                    <td className="py-3 px-3 text-xs text-[#4B5563] dark:text-[#B6C0B9] whitespace-nowrap">
                      {order.paymentMethod}
                    </td>
                    <td className="py-3 px-3">
                      <select
                        value={order.status}
                        aria-label={`Estado de pedido ${order.code}`}
                        onChange={(e) =>
                          onUpdateStatus(order.id, e.target.value as OrderStatus)
                        }
                        className="rounded-lg bg-[#F2F3F4] dark:bg-[#1D2420] px-2.5 py-1 text-xs font-medium text-[#111827] dark:text-[#F1F5F2]"
                      >
                        {ORDER_STATUSES.map((st) => (
                          <option key={st} value={st}>
                            {st}
                          </option>
                        ))}
                      </select>
                    </td>
                    <td className="py-3 px-3 text-right font-mono font-semibold tabular-nums text-[#111827] dark:text-[#F1F5F2] whitespace-nowrap">
                      {formatCurrency(order.total, currencySymbol)}
                    </td>
                    <td className="py-3 px-4 text-right whitespace-nowrap">
                      <div className="inline-flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => setSelectedOrder(order)}
                          aria-label={`Ver detalle ${order.code}`}
                          className="p-1.5 rounded-lg text-[#6B7280] hover:text-[#111827] dark:hover:text-white"
                        >
                          <Eye className="w-4 h-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => setDeletingOrder(order)}
                          aria-label={`Eliminar pedido ${order.code}`}
                          className="p-1.5 rounded-lg text-[#6B7280] hover:text-red-600"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Order detail modal */}
      {selectedOrder && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/40 backdrop-blur-[2px]"
          role="dialog"
          aria-modal="true"
        >
          <div className="w-full max-w-lg rounded-2xl bg-white dark:bg-[#151A17] border border-[#E8ECEA] dark:border-[#242C27] p-6 shadow-xl space-y-4">
            <div className="flex items-start justify-between">
              <div>
                <div className="text-xs font-mono text-[#6B7280]">
                  {selectedOrder.code} · {selectedOrder.date}
                </div>
                <h3 className="font-display text-lg font-semibold text-[#111827] dark:text-[#F1F5F2]">
                  {selectedOrder.customerName}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setSelectedOrder(null)}
                aria-label="Cerrar detalle"
                className="p-1.5 rounded-lg text-[#6B7280] hover:bg-[#F2F3F4]"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="text-xs text-[#4B5563] dark:text-[#A3AFA6] space-y-1">
              <div>Teléfono: {selectedOrder.phone || '—'}</div>
              <div>Dirección: {selectedOrder.address || '—'}</div>
              <div>Método de pago: {selectedOrder.paymentMethod}</div>
              <div>Estado: {selectedOrder.status}</div>
              {selectedOrder.notes && <div>Notas: {selectedOrder.notes}</div>}
            </div>
            <div className="border-t border-[#ECEFEF] dark:border-[#242C27] pt-3">
              <div className="text-xs font-semibold mb-2">Líneas del pedido</div>
              <ul className="divide-y divide-[#F0F2F1] dark:divide-[#202824]">
                {orderItems
                  .filter((i) => i.orderId === selectedOrder.id)
                  .map((item) => (
                    <li key={item.id} className="py-2 flex items-center justify-between text-xs gap-2">
                      <div>
                        <div className="font-medium text-[#111827] dark:text-[#F1F5F2]">
                          {item.productName}
                        </div>
                        <div className="text-[#6B7280]">
                          {item.variantLabel} · {item.quantity} ×{' '}
                          {formatCurrency(item.unitPrice, currencySymbol)}
                        </div>
                      </div>
                      <div className="font-mono font-semibold tabular-nums">
                        {formatCurrency(item.subtotal, currencySymbol)}
                      </div>
                    </li>
                  ))}
              </ul>
              <div className="mt-3 pt-3 border-t border-[#ECEFEF] dark:border-[#242C27] flex justify-between font-semibold text-sm tabular-nums">
                <span>Total</span>
                <span className="font-mono">
                  {formatCurrency(selectedOrder.total, currencySymbol)}
                </span>
              </div>
            </div>
          </div>
        </div>
      )}

      <ConfirmDialog
        open={Boolean(deletingOrder)}
        title="Eliminar pedido"
        description={`¿Eliminar el pedido ${deletingOrder?.code} y sus líneas asociadas?`}
        confirmLabel="Eliminar pedido"
        onCancel={() => setDeletingOrder(null)}
        onConfirm={() => {
          if (deletingOrder) onDeleteOrder(deletingOrder.id);
          setDeletingOrder(null);
        }}
      />
    </div>
  );
}
