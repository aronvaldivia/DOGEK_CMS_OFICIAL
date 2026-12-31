import React, { useMemo, useState } from 'react';
import {
  Plus,
  MessageSquare,
  MessageCircle,
  ArrowRightCircle,
  Trash2,
  Info,
} from 'lucide-react';
import type {
  Inquiry,
  InquirySource,
  InquiryStatus,
  Product,
} from '../../types/cms';
import { buildWhatsappUrl, createId, formatDateTime } from '../../utils/cmsLogic';
import {
  cardClassName,
  ConfirmDialog,
  EmptyState,
  inputClassName,
  labelClassName,
} from '../ui/Primitives';

const STATUS_LABELS: Record<InquiryStatus, string> = {
  whatsapp_click: 'Clic en WhatsApp',
  received: 'Consulta recibida',
  follow_up: 'En seguimiento',
  order_confirmed: 'Pedido confirmado',
  closed: 'Cerrada',
};

interface InquiriesViewProps {
  inquiries: Inquiry[];
  products: Product[];
  globalSearch: string;
  onSaveInquiry: (inq: Inquiry) => void;
  onUpdateStatus: (id: string, status: InquiryStatus) => void;
  onConvertToOrder: (inq: Inquiry) => void;
  onDeleteInquiry: (id: string) => void;
}

export function InquiriesView({
  inquiries,
  products,
  globalSearch,
  onSaveInquiry,
  onUpdateStatus,
  onConvertToOrder,
  onDeleteInquiry,
}: InquiriesViewProps) {
  const [filter, setFilter] = useState<'all' | InquiryStatus>('all');
  const [showForm, setShowForm] = useState(false);
  const [deleting, setDeleting] = useState<Inquiry | null>(null);

  // Form
  const [productId, setProductId] = useState(products[0]?.id ?? '');
  const [customerName, setCustomerName] = useState('');
  const [phone, setPhone] = useState('');
  const [color, setColor] = useState('');
  const [size, setSize] = useState('M');
  const [quantity, setQuantity] = useState(1);
  const [source, setSource] = useState<InquirySource>('WhatsApp');
  const [status, setStatus] = useState<InquiryStatus>('received');
  const [message, setMessage] = useState('');

  const query = globalSearch.trim().toLowerCase();

  const filtered = useMemo(
    () =>
      [...inquiries]
        .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
        .filter((i) => (filter === 'all' ? true : i.status === filter))
        .filter((i) => {
          if (!query) return true;
          const statusLabel = STATUS_LABELS[i.status] ?? '';
          return `${i.productName} ${i.customerName} ${i.phone} ${i.color} ${i.size} ${i.source} ${i.message} ${statusLabel}`
            .toLowerCase()
            .includes(query);
        }),
    [inquiries, filter, query]
  );

  const whatsappClicks = inquiries.filter((i) => i.status === 'whatsapp_click').length;
  const confirmedMessages = inquiries.filter((i) => i.status !== 'whatsapp_click').length;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const product = products.find((p) => p.id === productId);
    const now = new Date().toISOString();
    onSaveInquiry({
      id: createId('inq'),
      productId: product?.id ?? '',
      productName: product?.name ?? 'Consulta general',
      customerId: null,
      customerName:
        customerName.trim() ||
        (status === 'whatsapp_click' ? 'Visitante web' : 'Cliente sin registrar'),
      phone: phone.trim(),
      color: color.trim() || 'Único',
      size: size.trim() || 'Única',
      quantity: Math.max(1, quantity),
      source,
      status,
      message: message.trim(),
      createdAt: now,
      updatedAt: now,
    });
    setCustomerName('');
    setPhone('');
    setColor('');
    setMessage('');
    setQuantity(1);
    setShowForm(false);
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <p className="text-xs text-[#6B7280] dark:text-[#9CA3AF] tabular-nums">
            {whatsappClicks} clics en WhatsApp · {confirmedMessages} consultas con interacción confirmada
          </p>
          <h2 className="font-display text-2xl font-bold text-[#111827] dark:text-[#F1F5F2] tracking-tight mt-0.5">
            Consultas comerciales
          </h2>
        </div>

        <button
          type="button"
          onClick={() => setShowForm((prev) => !prev)}
          className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-[#95F09B] hover:bg-[#7AE682] text-[#122915] text-sm font-semibold whitespace-nowrap"
        >
          <Plus className="w-4 h-4" />
          Registrar consulta
        </button>
      </div>

      {/* Explicit distinction notice requested by spec */}
      <div className={`${cardClassName} px-4 py-3 flex items-start gap-2.5 text-xs text-[#4B5563] dark:text-[#A3AFA6]`}>
        <Info className="w-4 h-4 text-[#2CB33B] shrink-0 mt-0.5" />
        <p>
          <strong className="text-[#111827] dark:text-[#F1F5F2]">Cómo funciona:</strong>{' '}
          Cada fila guarda el <span className="font-medium">primer mensaje</span> enviado desde el formulario antes de abrir WhatsApp. Responde directo en WhatsApp con un clic y actualiza el estado aquí.
        </p>
      </div>

      {showForm && (
        <form onSubmit={handleSubmit} className={`${cardClassName} p-5 space-y-4`}>
          <h3 className="font-display text-base font-semibold text-[#111827] dark:text-[#F1F5F2]">
            Nueva interacción comercial
          </h3>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div>
              <label htmlFor="inq-product" className={labelClassName}>
                Producto consultado
              </label>
              <select
                id="inq-product"
                value={productId}
                onChange={(e) => setProductId(e.target.value)}
                className={inputClassName}
              >
                <option value="">Consulta general</option>
                {products.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label htmlFor="inq-customer" className={labelClassName}>
                Nombre / contacto
              </label>
              <input
                id="inq-customer"
                type="text"
                value={customerName}
                onChange={(e) => setCustomerName(e.target.value)}
                placeholder="Ej. Ana Torres"
                className={inputClassName}
              />
            </div>
            <div>
              <label htmlFor="inq-phone" className={labelClassName}>
                Teléfono (si está disponible)
              </label>
              <input
                id="inq-phone"
                type="tel"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                placeholder="51991614874"
                className={inputClassName}
              />
            </div>
            <div>
              <label htmlFor="inq-color" className={labelClassName}>
                Color
              </label>
              <input
                id="inq-color"
                type="text"
                value={color}
                onChange={(e) => setColor(e.target.value)}
                placeholder="Menta Salvia"
                className={inputClassName}
              />
            </div>
            <div className="grid grid-cols-2 gap-2">
              <div>
                <label htmlFor="inq-size" className={labelClassName}>
                  Talla
                </label>
                <input
                  id="inq-size"
                  type="text"
                  value={size}
                  onChange={(e) => setSize(e.target.value)}
                  placeholder="M"
                  className={inputClassName}
                />
              </div>
              <div>
                <label htmlFor="inq-qty" className={labelClassName}>
                  Cantidad
                </label>
                <input
                  id="inq-qty"
                  type="number"
                  min="1"
                  value={quantity}
                  onChange={(e) => setQuantity(Number.parseInt(e.target.value, 10) || 1)}
                  className={`${inputClassName} font-mono tabular-nums`}
                />
              </div>
            </div>
            <div className="grid grid-cols-2 gap-2">
              <div>
                <label htmlFor="inq-source" className={labelClassName}>
                  Fuente
                </label>
                <select
                  id="inq-source"
                  value={source}
                  onChange={(e) => setSource(e.target.value as InquirySource)}
                  className={inputClassName}
                >
                  <option value="WhatsApp">WhatsApp</option>
                  <option value="Web">Web</option>
                  <option value="Instagram">Instagram</option>
                  <option value="Manual">Manual</option>
                </select>
              </div>
              <div>
                <label htmlFor="inq-status" className={labelClassName}>
                  Estado inicial
                </label>
                <select
                  id="inq-status"
                  value={status}
                  onChange={(e) => setStatus(e.target.value as InquiryStatus)}
                  className={inputClassName}
                >
                  {Object.entries(STATUS_LABELS).map(([val, label]) => (
                    <option key={val} value={val}>
                      {label}
                    </option>
                  ))}
                </select>
              </div>
            </div>
          </div>
          <div>
            <label htmlFor="inq-msg" className={labelClassName}>
              Notas / mensaje
            </label>
            <textarea
              id="inq-msg"
              rows={2}
              value={message}
              onChange={(e) => setMessage(e.target.value)}
              placeholder="Resumen de la consulta o seguimiento..."
              className={inputClassName}
            />
          </div>
          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setShowForm(false)}
              className="px-4 py-2 rounded-xl border border-[#DCE2DE] dark:border-[#2A342E] text-xs font-medium"
            >
              Cancelar
            </button>
            <button
              type="submit"
              className="px-4 py-2 rounded-xl bg-[#95F09B] hover:bg-[#7AE682] text-[#122915] text-xs font-semibold"
            >
              Guardar consulta
            </button>
          </div>
        </form>
      )}

      {/* Filter segmented bar */}
      <div className="flex flex-wrap gap-1.5">
        {(['all', 'whatsapp_click', 'received', 'follow_up', 'order_confirmed', 'closed'] as const).map(
          (key) => (
            <button
              key={key}
              type="button"
              onClick={() => setFilter(key)}
              className={`px-3 py-1.5 rounded-xl text-xs font-medium transition-colors whitespace-nowrap ${
                filter === key
                  ? 'bg-[#95F09B] text-[#122915]'
                  : 'bg-white dark:bg-[#151A17] border border-[#E5EAE7] dark:border-[#242C27] text-[#4B5563] dark:text-[#B6C0B9]'
              }`}
            >
              {key === 'all' ? 'Todas' : STATUS_LABELS[key]}
            </button>
          )
        )}
      </div>

      {filtered.length === 0 ? (
        <EmptyState
          icon={<MessageSquare className="w-6 h-6" />}
          title={query ? 'Sin consultas coincidentes' : 'No hay consultas registradas'}
          description={
            query
              ? `No se encontraron consultas para "${globalSearch.trim()}".`
              : 'Cuando un visitante haga clic en WhatsApp o registres una interacción comercial aparecerá aquí.'
          }
          actionLabel={query ? undefined : 'Registrar consulta'}
          onAction={query ? undefined : () => setShowForm(true)}
        />
      ) : (
        <div className={`${cardClassName} overflow-hidden`}>
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="bg-[#F9FAFA] dark:bg-[#19201C] border-b border-[#ECEFEF] dark:border-[#232B26] text-left text-xs text-[#6B7280] dark:text-[#9CA3AF]">
                  <th className="py-3 px-4 font-medium">Producto y variante</th>
                  <th className="py-3 px-3 font-medium">Contacto</th>
                  <th className="py-3 px-3 font-medium">Fuente</th>
                  <th className="py-3 px-3 font-medium">Fecha</th>
                  <th className="py-3 px-3 font-medium">Estado</th>
                  <th className="py-3 px-4 font-medium text-right">Acciones</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#F0F2F1] dark:divide-[#202824]">
                {filtered.map((inq) => (
                  <tr key={inq.id} className="hover:bg-[#F9FAF9] dark:hover:bg-[#19201C]">
                    <td className="py-3 px-4 max-w-[280px]">
                      <div className="font-medium text-[#111827] dark:text-[#F1F5F2]">
                        {inq.productName}
                      </div>
                      <div className="text-xs text-[#6B7280] dark:text-[#9CA3AF] tabular-nums">
                        {inq.color} · {inq.size} · {inq.quantity} ud(s).
                      </div>
                      {inq.message && (
                        <p className="text-xs text-[#4B5563] dark:text-[#A3AFA6] mt-1 line-clamp-2">
                          “{inq.message}”
                        </p>
                      )}
                    </td>
                    <td className="py-3 px-3 text-xs">
                      <div className="font-medium text-[#111827] dark:text-[#F1F5F2]">
                        {inq.customerName}
                      </div>
                      <div className="font-mono text-[#6B7280] dark:text-[#9CA3AF]">
                        {inq.phone || 'Sin teléfono'}
                      </div>
                    </td>
                    <td className="py-3 px-3 text-xs text-[#4B5563] dark:text-[#B6C0B9] whitespace-nowrap">
                      {inq.source}
                    </td>
                    <td className="py-3 px-3 font-mono text-xs text-[#6B7280] dark:text-[#9CA3AF] whitespace-nowrap tabular-nums">
                      {formatDateTime(inq.createdAt)}
                    </td>
                    <td className="py-3 px-3">
                      <select
                        value={inq.status}
                        aria-label={`Estado de consulta de ${inq.customerName}`}
                        onChange={(e) =>
                          onUpdateStatus(inq.id, e.target.value as InquiryStatus)
                        }
                        className="rounded-lg bg-[#F2F3F4] dark:bg-[#1D2420] px-2.5 py-1 text-xs font-medium text-[#111827] dark:text-[#F1F5F2]"
                      >
                        {Object.entries(STATUS_LABELS).map(([val, label]) => (
                          <option key={val} value={val}>
                            {label}
                          </option>
                        ))}
                      </select>
                    </td>
                    <td className="py-3 px-4 text-right whitespace-nowrap">
                      <div className="inline-flex items-center gap-1.5">
                        {buildWhatsappUrl(
                          inq.phone,
                          `Hola ${inq.customerName}, te escribimos sobre tu consulta de "${inq.productName}".`
                        ) && (
                          <a
                            href={buildWhatsappUrl(
                              inq.phone,
                              `Hola ${inq.customerName}, te escribimos sobre tu consulta de "${inq.productName}".`
                            )}
                            target="_blank"
                            rel="noopener noreferrer"
                            title="Responder por WhatsApp"
                            aria-label={`Responder por WhatsApp a ${inq.customerName}`}
                            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-[#122915] text-[#95F09B] text-xs font-medium hover:opacity-90 transition-opacity"
                          >
                            <MessageCircle className="w-3.5 h-3.5" />
                            WhatsApp
                          </a>
                        )}
                        {inq.status !== 'order_confirmed' && (
                          <button
                            type="button"
                            onClick={() => onConvertToOrder(inq)}
                            title="Convertir en pedido"
                            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-[#DCFCE0] dark:bg-[#1E3B22] text-[#122915] dark:text-[#95F09B] text-xs font-medium hover:bg-[#95F09B] transition-colors"
                          >
                            <ArrowRightCircle className="w-3.5 h-3.5" />
                            A pedido
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => setDeleting(inq)}
                          aria-label={`Eliminar consulta de ${inq.customerName}`}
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

      <ConfirmDialog
        open={Boolean(deleting)}
        title="Eliminar consulta"
        description={`¿Deseas eliminar el registro de consulta de "${deleting?.customerName}"?`}
        confirmLabel="Eliminar"
        onCancel={() => setDeleting(null)}
        onConfirm={() => {
          if (deleting) onDeleteInquiry(deleting.id);
          setDeleting(null);
        }}
      />
    </div>
  );
}
