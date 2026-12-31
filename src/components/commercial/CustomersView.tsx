import React, { useMemo, useState } from 'react';
import { Plus, Users, Pencil, Trash2, X } from 'lucide-react';
import type { Customer, Inquiry, Order } from '../../types/cms';
import {
  createId,
  findDuplicateCustomer,
  formatCurrency,
  formatShortDate,
} from '../../utils/cmsLogic';
import {
  cardClassName,
  ConfirmDialog,
  EmptyState,
  inputClassName,
  labelClassName,
} from '../ui/Primitives';

interface CustomersViewProps {
  customers: Customer[];
  orders: Order[];
  inquiries: Inquiry[];
  currencySymbol: string;
  globalSearch: string;
  onSaveCustomer: (customer: Customer) => void;
  onDeleteCustomer: (id: string) => void;
}

export function CustomersView({
  customers,
  orders,
  inquiries,
  currencySymbol,
  globalSearch,
  onSaveCustomer,
  onDeleteCustomer,
}: CustomersViewProps) {
  const [editingId, setEditingId] = useState<string | null>(null);
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [address, setAddress] = useState('');
  const [city, setCity] = useState('');
  const [notes, setNotes] = useState('');
  const [error, setError] = useState('');
  const [inspecting, setInspecting] = useState<Customer | null>(null);
  const [deleting, setDeleting] = useState<Customer | null>(null);

  const filtered = useMemo(() => {
    const q = globalSearch.trim().toLowerCase();
    if (!q) return customers;
    return customers.filter((c) =>
      `${c.fullName} ${c.email} ${c.phone} ${c.city}`.toLowerCase().includes(q)
    );
  }, [customers, globalSearch]);

  const resetForm = () => {
    setEditingId(null);
    setFullName('');
    setEmail('');
    setPhone('');
    setAddress('');
    setCity('');
    setNotes('');
    setError('');
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    if (!fullName.trim()) {
      setError('El nombre completo es obligatorio.');
      return;
    }
    const duplicate = findDuplicateCustomer(
      customers,
      { email, phone },
      editingId ?? undefined
    );
    if (duplicate) {
      setError(
        `Ya existe un cliente registrado con ese correo o teléfono: ${duplicate.fullName}.`
      );
      return;
    }

    const existing = editingId ? customers.find((c) => c.id === editingId) : undefined;
    const now = new Date().toISOString();
    onSaveCustomer({
      id: existing?.id ?? createId('cus'),
      fullName: fullName.trim(),
      email: email.trim(),
      phone: phone.trim(),
      address: address.trim(),
      city: city.trim(),
      notes: notes.trim(),
      createdAt: existing?.createdAt ?? now,
      updatedAt: now,
    });
    resetForm();
  };

  const startEdit = (cus: Customer) => {
    setEditingId(cus.id);
    setFullName(cus.fullName);
    setEmail(cus.email);
    setPhone(cus.phone);
    setAddress(cus.address);
    setCity(cus.city);
    setNotes(cus.notes);
    setError('');
  };

  return (
    <div className="space-y-5">
      <div>
        <p className="text-xs text-[#6B7280] dark:text-[#9CA3AF] tabular-nums">
          {customers.length} clientes registrados con prevención de duplicados
        </p>
        <h2 className="font-display text-2xl font-bold text-[#111827] dark:text-[#F1F5F2] tracking-tight mt-0.5">
          Clientes
        </h2>
      </div>

      <div className="grid grid-cols-1 xl:grid-cols-12 gap-5 items-start">
        <form onSubmit={handleSubmit} className={`${cardClassName} p-5 xl:col-span-4 space-y-3.5`}>
          <h3 className="font-display text-base font-semibold text-[#111827] dark:text-[#F1F5F2]">
            {editingId ? 'Editar cliente' : 'Registrar cliente'}
          </h3>
          <div>
            <label htmlFor="cus-name" className={labelClassName}>
              Nombre completo *
            </label>
            <input
              id="cus-name"
              type="text"
              value={fullName}
              onChange={(e) => setFullName(e.target.value)}
              placeholder="Ej. Sofía Herrera"
              className={inputClassName}
            />
          </div>
          <div>
            <label htmlFor="cus-email" className={labelClassName}>
              Correo electrónico
            </label>
            <input
              id="cus-email"
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="cliente@correo.com"
              className={inputClassName}
            />
          </div>
          <div>
            <label htmlFor="cus-phone" className={labelClassName}>
              Teléfono
            </label>
            <input
              id="cus-phone"
              type="tel"
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              placeholder="51991614874"
              className={inputClassName}
            />
          </div>
          <div className="grid grid-cols-2 gap-2.5">
            <div>
              <label htmlFor="cus-city" className={labelClassName}>
                Ciudad
              </label>
              <input
                id="cus-city"
                type="text"
                value={city}
                onChange={(e) => setCity(e.target.value)}
                placeholder="Lima"
                className={inputClassName}
              />
            </div>
            <div>
              <label htmlFor="cus-address" className={labelClassName}>
                Dirección
              </label>
              <input
                id="cus-address"
                type="text"
                value={address}
                onChange={(e) => setAddress(e.target.value)}
                placeholder="Calle y núm."
                className={inputClassName}
              />
            </div>
          </div>
          <div>
            <label htmlFor="cus-notes" className={labelClassName}>
              Notas
            </label>
            <textarea
              id="cus-notes"
              rows={2}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              className={inputClassName}
            />
          </div>
          {error && (
            <p role="alert" className="text-xs text-red-600 dark:text-red-400">
              {error}
            </p>
          )}
          <div className="flex items-center gap-2 pt-1">
            <button
              type="submit"
              className="flex-1 inline-flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-xl bg-[#95F09B] hover:bg-[#7AE682] text-[#122915] text-sm font-semibold"
            >
              <Plus className="w-4 h-4" />
              {editingId ? 'Guardar' : 'Registrar'}
            </button>
            {editingId && (
              <button
                type="button"
                onClick={resetForm}
                className="px-3.5 py-2.5 rounded-xl border border-[#DCE2DE] dark:border-[#2A342E] text-xs font-medium"
              >
                Cancelar
              </button>
            )}
          </div>
        </form>

        <div className="xl:col-span-8">
          {filtered.length === 0 ? (
            <EmptyState
              icon={<Users className="w-6 h-6" />}
              title="Sin clientes registrados"
              description="Registra tus clientes para evitar duplicados y consultar su historial de pedidos e interacciones."
            />
          ) : (
            <div className={`${cardClassName} overflow-hidden`}>
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="bg-[#F9FAFA] dark:bg-[#19201C] border-b border-[#ECEFEF] dark:border-[#232B26] text-left text-xs text-[#6B7280] dark:text-[#9CA3AF]">
                      <th className="py-3 px-4 font-medium">Cliente</th>
                      <th className="py-3 px-3 font-medium">Contacto</th>
                      <th className="py-3 px-3 font-medium text-right">Pedidos</th>
                      <th className="py-3 px-3 font-medium text-right">Consultas</th>
                      <th className="py-3 px-4 font-medium text-right">Acciones</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#F0F2F1] dark:divide-[#202824]">
                    {filtered.map((cus) => {
                      const cusOrders = orders.filter((o) => o.customerId === cus.id);
                      const cusInq = inquiries.filter((i) => i.customerId === cus.id);
                      return (
                        <tr key={cus.id} className="hover:bg-[#F9FAF9] dark:hover:bg-[#19201C]">
                          <td className="py-3 px-4">
                            <button
                              type="button"
                              onClick={() => setInspecting(cus)}
                              className="font-medium text-[#111827] dark:text-[#F1F5F2] hover:underline text-left"
                            >
                              {cus.fullName}
                            </button>
                            <div className="text-xs text-[#6B7280] dark:text-[#9CA3AF]">
                              {cus.city || 'Sin ciudad'} · Alta {formatShortDate(cus.createdAt)}
                            </div>
                          </td>
                          <td className="py-3 px-3 text-xs">
                            <div className="text-[#374151] dark:text-[#CBD5CE]">{cus.email || '—'}</div>
                            <div className="font-mono text-[#6B7280] dark:text-[#9CA3AF]">{cus.phone || '—'}</div>
                          </td>
                          <td className="py-3 px-3 text-right font-mono text-xs tabular-nums">
                            {cusOrders.length}
                          </td>
                          <td className="py-3 px-3 text-right font-mono text-xs tabular-nums">
                            {cusInq.length}
                          </td>
                          <td className="py-3 px-4 text-right whitespace-nowrap">
                            <div className="inline-flex items-center gap-1">
                              <button
                                type="button"
                                onClick={() => startEdit(cus)}
                                aria-label={`Editar ${cus.fullName}`}
                                className="p-1.5 rounded-lg text-[#6B7280] hover:text-[#111827] dark:hover:text-white"
                              >
                                <Pencil className="w-4 h-4" />
                              </button>
                              <button
                                type="button"
                                onClick={() => setDeleting(cus)}
                                aria-label={`Eliminar ${cus.fullName}`}
                                className="p-1.5 rounded-lg text-[#6B7280] hover:text-red-600"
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
          )}
        </div>
      </div>

      {/* Customer History Modal */}
      {inspecting && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/40 backdrop-blur-[2px]"
          role="dialog"
          aria-modal="true"
        >
          <div className="w-full max-w-lg rounded-2xl bg-white dark:bg-[#151A17] border border-[#E8ECEA] dark:border-[#242C27] p-6 shadow-xl space-y-4">
            <div className="flex items-start justify-between">
              <div>
                <h3 className="font-display text-lg font-semibold text-[#111827] dark:text-[#F1F5F2]">
                  {inspecting.fullName}
                </h3>
                <p className="text-xs text-[#6B7280]">
                  {inspecting.email || 'Sin correo'} · {inspecting.phone || 'Sin teléfono'}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setInspecting(null)}
                aria-label="Cerrar historial"
                className="p-1.5 rounded-lg text-[#6B7280] hover:bg-[#F2F3F4]"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div>
              <h4 className="text-xs font-semibold text-[#374151] dark:text-[#D1D8D3] mb-2">
                Historial de pedidos
              </h4>
              {orders.filter((o) => o.customerId === inspecting.id).length === 0 ? (
                <p className="text-xs text-[#6B7280]">Sin pedidos registrados.</p>
              ) : (
                <ul className="divide-y divide-[#F0F2F1] dark:divide-[#202824]">
                  {orders
                    .filter((o) => o.customerId === inspecting.id)
                    .map((o) => (
                      <li key={o.id} className="py-2 flex justify-between text-xs">
                        <span>
                          <span className="font-mono font-medium">{o.code}</span> · {o.status}
                        </span>
                        <span className="font-mono font-semibold tabular-nums">
                          {formatCurrency(o.total, currencySymbol)}
                        </span>
                      </li>
                    ))}
                </ul>
              )}
            </div>

            <div>
              <h4 className="text-xs font-semibold text-[#374151] dark:text-[#D1D8D3] mb-2">
                Historial de interacciones
              </h4>
              {inquiries.filter((i) => i.customerId === inspecting.id).length === 0 ? (
                <p className="text-xs text-[#6B7280]">Sin consultas registradas.</p>
              ) : (
                <ul className="divide-y divide-[#F0F2F1] dark:divide-[#202824]">
                  {inquiries
                    .filter((i) => i.customerId === inspecting.id)
                    .map((i) => (
                      <li key={i.id} className="py-2 text-xs">
                        <div className="font-medium text-[#111827] dark:text-[#F1F5F2]">
                          {i.productName} · {i.source}
                        </div>
                        <div className="text-[#6B7280]">{i.message || 'Sin mensaje'}</div>
                      </li>
                    ))}
                </ul>
              )}
            </div>
          </div>
        </div>
      )}

      <ConfirmDialog
        open={Boolean(deleting)}
        title="Eliminar cliente"
        description={`¿Deseas eliminar a "${deleting?.fullName}" del directorio?`}
        confirmLabel="Eliminar"
        onCancel={() => setDeleting(null)}
        onConfirm={() => {
          if (deleting) onDeleteCustomer(deleting.id);
          setDeleting(null);
        }}
      />
    </div>
  );
}
