import React, { useEffect, useRef, useState } from 'react';
import {
  Save,
  Download,
  RotateCcw,
  ShieldCheck,
  KeyRound,
  LogOut,
  CheckCircle2,
  AlertCircle,
  RefreshCw,
  UploadCloud,
  DownloadCloud,
  Upload,
  Loader2,
  Trash2,
} from 'lucide-react';
import type {
  EnabledModules,
  IntegrationStatus,
  StoreSettings,
} from '../../types/cms';
import { uploadImageToCloudinary } from '../../services/storage/cloudinaryUpload';
import { isSafeAssetUrl, normalizeSheetPhone, slugify } from '../../utils/cmsLogic';
import {
  cardClassName,
  ConfirmDialog,
  inputClassName,
  labelClassName,
  SafeImage,
} from '../ui/Primitives';

/* ---------- STORE INFO VIEW ---------- */

export function StoreInfoView({
  settings,
  onSave,
}: {
  settings: StoreSettings;
  onSave: (next: StoreSettings) => void;
}) {
  const [form, setForm] = useState<StoreSettings>(settings);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    onSave({
      ...form,
      whatsappNumber: normalizeSheetPhone(form.whatsappNumber),
      contactPhone: normalizeSheetPhone(form.contactPhone || form.whatsappNumber),
    });
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-5 max-w-4xl">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <p className="text-xs text-[#6B7280] dark:text-[#9CA3AF]">
            Datos comerciales y contacto público del negocio activo
          </p>
          <h2 className="font-display text-2xl font-bold text-[#111827] dark:text-[#F1F5F2] tracking-tight mt-0.5">
            Información de la tienda
          </h2>
        </div>
        <button
          type="submit"
          className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[#95F09B] hover:bg-[#7AE682] text-[#122915] text-sm font-semibold whitespace-nowrap"
        >
          <Save className="w-4 h-4" />
          Guardar cambios
        </button>
      </div>

      <section className={`${cardClassName} p-5 lg:p-6 grid grid-cols-1 md:grid-cols-2 gap-4`}>
        <div>
          <label htmlFor="st-name" className={labelClassName}>Nombre comercial</label>
          <input
            id="st-name"
            type="text"
            value={form.storeName}
            onChange={(e) => setForm({ ...form, storeName: e.target.value })}
            className={inputClassName}
          />
        </div>
        <div>
          <label htmlFor="st-tagline" className={labelClassName}>Descripción corta</label>
          <input
            id="st-tagline"
            type="text"
            value={form.tagline}
            onChange={(e) => setForm({ ...form, tagline: e.target.value })}
            className={inputClassName}
          />
        </div>
        <div>
          <label htmlFor="st-wa" className={labelClassName}>WhatsApp comercial</label>
          <input
            id="st-wa"
            type="tel"
            value={form.whatsappNumber}
            onChange={(e) => setForm({ ...form, whatsappNumber: e.target.value })}
            className={`${inputClassName} font-mono`}
          />
        </div>
        <div>
          <label htmlFor="st-email" className={labelClassName}>Correo de contacto</label>
          <input
            id="st-email"
            type="email"
            value={form.contactEmail}
            onChange={(e) => setForm({ ...form, contactEmail: e.target.value })}
            className={inputClassName}
          />
        </div>
        <div>
          <label htmlFor="st-city" className={labelClassName}>Ciudad</label>
          <input
            id="st-city"
            type="text"
            value={form.city}
            onChange={(e) => setForm({ ...form, city: e.target.value })}
            className={inputClassName}
          />
        </div>
        <div>
          <label htmlFor="st-address" className={labelClassName}>Dirección física</label>
          <input
            id="st-address"
            type="text"
            value={form.address}
            onChange={(e) => setForm({ ...form, address: e.target.value })}
            className={inputClassName}
          />
        </div>
        <div>
          <label htmlFor="st-ig" className={labelClassName}>Instagram</label>
          <input
            id="st-ig"
            type="text"
            value={form.instagramHandle}
            onChange={(e) => setForm({ ...form, instagramHandle: e.target.value })}
            className={inputClassName}
          />
        </div>
        <div className="grid grid-cols-2 gap-3">
          <div>
            <label htmlFor="st-curr" className={labelClassName}>Moneda</label>
            <input
              id="st-curr"
              type="text"
              value={form.currency}
              onChange={(e) => setForm({ ...form, currency: e.target.value.toUpperCase() })}
              className={`${inputClassName} font-mono`}
            />
          </div>
          <div>
            <label htmlFor="st-sym" className={labelClassName}>Símbolo</label>
            <input
              id="st-sym"
              type="text"
              value={form.currencySymbol}
              onChange={(e) => setForm({ ...form, currencySymbol: e.target.value })}
              className={inputClassName}
            />
          </div>
        </div>
        <div className="md:col-span-2">
          <label htmlFor="st-hours" className={labelClassName}>Horario de atención (hora Perú · America/Lima)</label>
          <input
            id="st-hours"
            type="text"
            value={form.businessHours}
            onChange={(e) => setForm({ ...form, businessHours: e.target.value })}
            placeholder="Lun – Sáb: 9:00 a.m. – 8:00 p.m."
            className={inputClassName}
          />
        </div>
        <div className="md:col-span-2">
          <label htmlFor="st-guide" className={labelClassName}>Guía de tallas predeterminada</label>
          <textarea
            id="st-guide"
            rows={2}
            value={form.defaultSizeGuide}
            onChange={(e) => setForm({ ...form, defaultSizeGuide: e.target.value })}
            className={inputClassName}
          />
        </div>
      </section>
    </form>
  );
}

/* ---------- GENERAL SETTINGS VIEW ---------- */

export function GeneralSettingsView({
  storeName,
  enabledModules,
  settings,
  integrationStatus,
  authToken,
  isAuthenticated,
  onUpdateModules,
  onSaveSettings,
  onPingSheets,
  onPullFromSheets,
  onPushToSheets,
  onExportJson,
  onResetWorkspace,
}: {
  storeName: string;
  enabledModules: EnabledModules;
  settings: StoreSettings;
  integrationStatus: IntegrationStatus | null;
  authToken: string | null;
  isAuthenticated?: boolean;
  onUpdateModules: (modules: EnabledModules) => void;
  onSaveSettings: (next: StoreSettings) => void;
  onPingSheets: () => Promise<void>;
  onPullFromSheets: () => Promise<void>;
  onPushToSheets: () => Promise<void>;
  onExportJson: () => void;
  onResetWorkspace: () => void;
}) {
  const [confirmReset, setConfirmReset] = useState(false);
  const [syncBusy, setSyncBusy] = useState<'ping' | 'pull' | 'push' | null>(null);
  const canSync = Boolean(isAuthenticated || authToken);

  const runSync = async (mode: 'ping' | 'pull' | 'push', action: () => Promise<void>) => {
    setSyncBusy(mode);
    try {
      await action();
    } finally {
      setSyncBusy(null);
    }
  };

  const moduleList: Array<{ key: keyof EnabledModules; label: string; desc: string }> = [
    { key: 'products', label: 'Productos', desc: 'CRUD completo y vista previa en tiempo real.' },
    { key: 'categories', label: 'Categorías y etiquetas', desc: 'Categorías, subcategorías y etiquetas comerciales.' },
    { key: 'gallery', label: 'Galería', desc: 'Vista visual completa de las tarjetas por categoría.' },
    { key: 'inquiries', label: 'Consultas', desc: 'Primer mensaje de WhatsApp y seguimiento comercial.' },
    { key: 'orders', label: 'Pedidos', desc: 'Registro manual y flujo de estados.' },
    { key: 'customers', label: 'Clientes', desc: 'Directorio CRM con prevención de duplicados.' },
    { key: 'inventory', label: 'Control de inventario', desc: 'Stock por variante y alertas.' },
  ];

  return (
    <div className="space-y-5 max-w-4xl">
      <div>
        <p className="text-xs text-[#6B7280] dark:text-[#9CA3AF]">
          Módulos activos, proveedor de almacenamiento y respaldo de datos
        </p>
        <h2 className="font-display text-2xl font-bold text-[#111827] dark:text-[#F1F5F2] tracking-tight mt-0.5">
          Configuración general
        </h2>
      </div>

      {/* Modules grid */}
      <section className={`${cardClassName} p-5 lg:p-6 space-y-4`}>
        <h3 className="font-display text-base font-semibold text-[#111827] dark:text-[#F1F5F2]">
          Módulos habilitados para {storeName}
        </h3>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          {moduleList.map((mod) => {
            const active = enabledModules[mod.key];
            return (
              <label
                key={mod.key}
                className="flex items-start justify-between gap-3 p-3.5 rounded-xl bg-[#F8F9F8] dark:bg-[#19201C] cursor-pointer"
              >
                <div>
                  <div className="text-sm font-medium text-[#111827] dark:text-[#F1F5F2]">
                    {mod.label}
                  </div>
                  <div className="text-xs text-[#6B7280] dark:text-[#9CA3AF] mt-0.5">
                    {mod.desc}
                  </div>
                </div>
                <input
                  type="checkbox"
                  checked={active}
                  onChange={(e) =>
                    onUpdateModules({
                      ...enabledModules,
                      [mod.key]: e.target.checked,
                    })
                  }
                  className="w-4 h-4 mt-1 rounded accent-[#2CB33B] shrink-0"
                />
              </label>
            );
          })}
        </div>
      </section>

      {/* Integration & Thresholds */}
      <section className={`${cardClassName} p-5 lg:p-6 space-y-4`}>
        <h3 className="font-display text-base font-semibold text-[#111827] dark:text-[#F1F5F2]">
          Integraciones del servidor
        </h3>
        <div className="divide-y divide-[#F0F2F1] dark:divide-[#202824] text-sm">
          {[
            {
              name: 'Base de datos en la nube',
              ok: Boolean(integrationStatus?.googleSheetsConfigured),
              detail: integrationStatus?.googleSheetsConfigured
                ? 'Conectado al almacenamiento independiente del negocio.'
                : 'Pendiente de conexión en el servidor. Mientras tanto, los cambios se guardan en este navegador.',
            },
            {
              name: 'Almacenamiento de imágenes',
              ok: Boolean(integrationStatus?.cloudinaryConfigured),
              detail: integrationStatus?.cloudinaryConfigured
                ? 'Credenciales configuradas de forma segura en el servidor.'
                : 'Pendiente de conexión en el servidor. Puedes pegar URLs de imágenes directamente.',
            },
          ].map((item) => (
            <div key={item.name} className="py-3 flex items-start justify-between gap-3">
              <div>
                <div className="font-medium text-[#111827] dark:text-[#F1F5F2]">
                  {item.name}
                </div>
                <div className="text-xs text-[#6B7280] dark:text-[#9CA3AF] mt-0.5">
                  {item.detail}
                </div>
              </div>
              {item.ok ? (
                <span className="inline-flex items-center gap-1 text-xs font-medium text-[#1F6A27] dark:text-[#95F09B] whitespace-nowrap">
                  <CheckCircle2 className="w-3.5 h-3.5" />
                  Conectado
                </span>
              ) : (
                <span className="inline-flex items-center gap-1 text-xs text-amber-700 dark:text-amber-400 whitespace-nowrap">
                  <AlertCircle className="w-3.5 h-3.5" />
                  Pendiente
                </span>
              )}
            </div>
          ))}
        </div>

        {integrationStatus?.googleSheetsConfigured && (
          <div className="pt-3 border-t border-[#ECEFEF] dark:border-[#242C27] flex flex-wrap items-center gap-2.5">
            {canSync ? (
              <>
                <button
                  type="button"
                  disabled={syncBusy !== null}
                  onClick={() => runSync('ping', onPingSheets)}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-[#DCE2DE] dark:border-[#2A342E] text-xs font-medium text-[#111827] dark:text-[#F1F5F2] hover:bg-[#F5F6F7] dark:hover:bg-[#1E2621] disabled:opacity-60"
                >
                  <RefreshCw className={`w-3.5 h-3.5 ${syncBusy === 'ping' ? 'animate-spin' : ''}`} />
                  Verificar conexión
                </button>
                <button
                  type="button"
                  disabled={syncBusy !== null}
                  onClick={() => runSync('pull', onPullFromSheets)}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-[#DCE2DE] dark:border-[#2A342E] text-xs font-medium text-[#111827] dark:text-[#F1F5F2] hover:bg-[#F5F6F7] dark:hover:bg-[#1E2621] disabled:opacity-60"
                >
                  <DownloadCloud className="w-3.5 h-3.5" />
                  {syncBusy === 'pull' ? 'Cargando...' : 'Recargar desde la nube'}
                </button>
                <button
                  type="button"
                  disabled={syncBusy !== null}
                  onClick={() => runSync('push', onPushToSheets)}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#95F09B] hover:bg-[#7AE682] text-[#122915] text-xs font-semibold disabled:opacity-60"
                >
                  <UploadCloud className="w-3.5 h-3.5" />
                  {syncBusy === 'push' ? 'Sincronizando...' : 'Sincronizar datos'}
                </button>
              </>
            ) : (
              <p className="text-xs text-[#6B7280] dark:text-[#9CA3AF]">
                Inicia sesión en &quot;Usuarios y accesos&quot; para verificar o sincronizar tus datos.
              </p>
            )}
          </div>
        )}

        <div className="pt-3 border-t border-[#ECEFEF] dark:border-[#242C27] max-w-xs">
          <label htmlFor="low-stock" className={labelClassName}>
            Umbral de inventario bajo
          </label>
          <input
            id="low-stock"
            type="number"
            min="1"
            value={settings.lowStockThreshold}
            onChange={(e) =>
              onSaveSettings({
                ...settings,
                lowStockThreshold: Math.max(1, Number.parseInt(e.target.value, 10) || 1),
              })
            }
            className={`${inputClassName} font-mono tabular-nums`}
          />
        </div>
      </section>

      {/* Export / Reset */}
      <section className={`${cardClassName} p-5 lg:p-6 flex flex-wrap items-center justify-between gap-3`}>
        <div>
          <h3 className="font-display text-sm font-semibold text-[#111827] dark:text-[#F1F5F2]">
            Respaldo y mantenimiento
          </h3>
          <p className="text-xs text-[#6B7280] dark:text-[#9CA3AF]">
            Exporta el snapshot completo de 11 tablas en formato JSON.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={onExportJson}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-[#95F09B] hover:bg-[#7AE682] text-[#122915] text-xs font-semibold"
          >
            <Download className="w-3.5 h-3.5" />
            Exportar respaldo JSON
          </button>
          <button
            type="button"
            onClick={() => setConfirmReset(true)}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-xl border border-red-200 dark:border-red-900 text-red-600 dark:text-red-400 text-xs font-medium hover:bg-red-50 dark:hover:bg-red-950/30"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            Restablecer datos
          </button>
        </div>
      </section>

      <ConfirmDialog
        open={confirmReset}
        title="Restablecer datos de la tienda"
        description={`Se restaurará la base local de "${storeName}" a su estado inicial.`}
        confirmLabel="Restablecer"
        onCancel={() => setConfirmReset(false)}
        onConfirm={() => {
          onResetWorkspace();
          setConfirmReset(false);
        }}
      />
    </div>
  );
}

/* ---------- USERS & SECURITY ACCESS VIEW ---------- */

export function UsersAccessView({
  integrationStatus,
  authToken,
  authEmail,
  profileName,
  profileRole,
  profileAvatarUrl,
  storeFolder = 'tienda',
  onSaveProfile,
  onAuthChange,
  onNotify,
}: {
  integrationStatus: IntegrationStatus | null;
  authToken: string | null;
  authEmail: string | null;
  profileName: string;
  profileRole: string;
  profileAvatarUrl: string;
  storeFolder?: string;
  onSaveProfile: (next: { name: string; role: string; avatarUrl: string }) => void;
  onAuthChange: (token: string | null, email: string | null) => void;
  onNotify: (msg: string, tone?: 'success' | 'error' | 'info') => void;
}) {
  // Editable admin profile state (persisted in Settings tab)
  const [nameInput, setNameInput] = useState(profileName);
  const [roleInput, setRoleInput] = useState(profileRole);
  const [avatarInput, setAvatarInput] = useState(profileAvatarUrl);
  const [avatarError, setAvatarError] = useState('');
  const [uploadingAvatar, setUploadingAvatar] = useState(false);
  const avatarFileRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    setNameInput(profileName);
    setRoleInput(profileRole);
    setAvatarInput(profileAvatarUrl);
  }, [profileName, profileRole, profileAvatarUrl]);

  // Server session form
  const [loginUser, setLoginUser] = useState(authEmail ?? '');
  const [password, setPassword] = useState('');
  const [authLoading, setAuthLoading] = useState(false);
  const [authError, setAuthError] = useState('');

  const handleAvatarFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    setAvatarError('');
    if (!file.type.startsWith('image/')) {
      setAvatarError('Selecciona un archivo de imagen válido.');
      return;
    }

    const cloudinaryReady = Boolean(integrationStatus?.cloudinaryConfigured);
    const maxBytes = cloudinaryReady ? 5 * 1024 * 1024 : 2 * 1024 * 1024;
    if (file.size > maxBytes) {
      setAvatarError(`La imagen supera los ${cloudinaryReady ? '5 MB' : '2 MB'}.`);
      return;
    }

    setUploadingAvatar(true);
    try {
      if (cloudinaryReady) {
        const folderSlug = slugify(storeFolder || 'tienda') || 'tienda';
        const uploaded = await uploadImageToCloudinary(file, {
          authToken,
          folder: `dogek_cms/${folderSlug}/profile`,
        });
        if (!uploaded.ok || !uploaded.url) {
          setAvatarError(uploaded.error || 'No se pudo subir la foto de perfil.');
          return;
        }
        setAvatarInput(uploaded.url);
        onNotify('Foto de perfil subida. Pulsa Guardar perfil para confirmar.');
        return;
      }

      const dataUrl = await new Promise<string | null>((resolve) => {
        const reader = new FileReader();
        reader.onload = () => resolve(typeof reader.result === 'string' ? reader.result : null);
        reader.onerror = () => resolve(null);
        reader.readAsDataURL(file);
      });
      if (!dataUrl) {
        setAvatarError('No se pudo leer la imagen seleccionada.');
        return;
      }
      setAvatarInput(dataUrl);
      setAvatarError(
        'Vista previa local cargada. Para guardarla en la nube, activa el almacenamiento de imágenes o pega una URL.'
      );
    } finally {
      setUploadingAvatar(false);
    }
  };

  const handleProfileSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setAvatarError('');
    const cleanName = nameInput.trim();
    const cleanRole = roleInput.trim() || 'Administrador';
    const cleanAvatar = avatarInput.trim();

    if (!cleanName) {
      setAvatarError('Ingresa el nombre que se mostrará en el panel.');
      return;
    }
    if (cleanAvatar && !isSafeAssetUrl(cleanAvatar)) {
      setAvatarError('Ingresa una URL de imagen válida (https:// o /ruta).');
      return;
    }

    onSaveProfile({
      name: cleanName,
      role: cleanRole,
      avatarUrl: cleanAvatar,
    });
  };

  const handleAuthSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthError('');
    setAuthLoading(true);
    try {
      const res = await fetch('/api/auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'same-origin',
        body: JSON.stringify({ username: loginUser.trim(), password }),
      });
      const data = await res.json();
      if (!res.ok || !data.ok) {
        setAuthError(data.error || 'No se pudo autenticar.');
      } else {
        onAuthChange(data.token ?? null, data.username || data.email || loginUser.trim());
        setPassword('');
        onNotify('Sesión administrativa iniciada.', 'success');
      }
    } catch {
      setAuthError('Error de conexión con el servidor.');
    } finally {
      setAuthLoading(false);
    }
  };

  const handleLogout = async () => {
    await fetch('/api/auth/logout', {
      method: 'POST',
      credentials: 'same-origin',
      headers: authToken ? { Authorization: `Bearer ${authToken}` } : undefined,
    }).catch(() => {});
    onAuthChange(null, null);
    onNotify('Sesión cerrada.', 'info');
  };

  return (
    <div className="space-y-5 max-w-5xl">
      <div>
        <p className="text-xs text-[#6B7280] dark:text-[#9CA3AF]">
          Personaliza tu perfil visible en el panel y revisa el estado de la sesión protegida
        </p>
        <h2 className="font-display text-2xl font-bold text-[#111827] dark:text-[#F1F5F2] tracking-tight mt-0.5">
          Usuarios y accesos
        </h2>
      </div>

      {/* Editable Admin Profile */}
      <form onSubmit={handleProfileSubmit} className={`${cardClassName} p-5 lg:p-6 space-y-5`}>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h3 className="font-display text-base font-semibold text-[#111827] dark:text-[#F1F5F2]">
              Perfil del administrador
            </h3>
            <p className="text-xs text-[#6B7280] dark:text-[#9CA3AF]">
              Este nombre, cargo y foto se muestran en la esquina superior derecha del panel.
            </p>
          </div>
          <button
            type="submit"
            disabled={uploadingAvatar}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-[#95F09B] hover:bg-[#7AE682] text-[#122915] text-xs font-semibold whitespace-nowrap disabled:opacity-60"
          >
            <Save className="w-3.5 h-3.5" />
            Guardar perfil
          </button>
        </div>

        <div className="flex flex-col sm:flex-row gap-5 items-start">
          <div className="flex flex-col items-center gap-2.5 shrink-0">
            <SafeImage
              src={avatarInput}
              alt={nameInput || 'Foto de perfil'}
              fallbackLabel={(nameInput || 'AD').slice(0, 2).toUpperCase()}
              className="w-20 h-20 rounded-full object-cover border border-[#DCE2DE] dark:border-[#2A342E]"
            />
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                disabled={uploadingAvatar}
                onClick={() => avatarFileRef.current?.click()}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-medium bg-[#F2F3F4] dark:bg-[#1D2420] hover:bg-[#E5E8E6] dark:hover:bg-[#27312B] text-[#111827] dark:text-[#F1F5F2] disabled:opacity-50"
              >
                {uploadingAvatar ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                ) : (
                  <Upload className="w-3.5 h-3.5" />
                )}
                {uploadingAvatar ? 'Subiendo...' : 'Subir foto'}
              </button>
              {avatarInput && (
                <button
                  type="button"
                  aria-label="Quitar foto de perfil"
                  onClick={() => {
                    setAvatarInput('');
                    setAvatarError('');
                  }}
                  className="p-1.5 rounded-xl text-[#6B7280] hover:text-red-600 hover:bg-red-50 dark:hover:bg-red-950/30"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              )}
              <input
                ref={avatarFileRef}
                type="file"
                accept="image/*"
                disabled={uploadingAvatar}
                onChange={handleAvatarFileChange}
                className="hidden"
              />
            </div>
          </div>

          <div className="flex-1 w-full grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label htmlFor="profile-name" className={labelClassName}>
                Nombre visible
              </label>
              <input
                id="profile-name"
                type="text"
                value={nameInput}
                onChange={(e) => setNameInput(e.target.value)}
                placeholder="Ej. Camila Mendoza"
                className={inputClassName}
              />
            </div>
            <div>
              <label htmlFor="profile-role" className={labelClassName}>
                Cargo o rol
              </label>
              <input
                id="profile-role"
                type="text"
                value={roleInput}
                onChange={(e) => setRoleInput(e.target.value)}
                placeholder="Ej. Administrador"
                className={inputClassName}
              />
            </div>
            <div className="md:col-span-2">
              <label htmlFor="profile-avatar-url" className={labelClassName}>
                URL de la foto (opcional)
              </label>
              <input
                id="profile-avatar-url"
                type="url"
                value={avatarInput}
                onChange={(e) => setAvatarInput(e.target.value)}
                placeholder="https://ejemplo.com/foto-perfil.jpg"
                className={inputClassName}
              />
            </div>
            {avatarError && (
              <p className="md:col-span-2 text-xs text-red-600 dark:text-red-400">
                {avatarError}
              </p>
            )}
          </div>
        </div>
      </form>

      {/* Server Auth Panel */}
      <section className={`${cardClassName} p-5 lg:p-6 space-y-4`}>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <ShieldCheck className="w-5 h-5 text-[#2CB33B]" />
            <div>
              <h3 className="font-display text-base font-semibold text-[#111827] dark:text-[#F1F5F2]">
                Sesión protegida del servidor
              </h3>
              <p className="text-xs text-[#6B7280] dark:text-[#9CA3AF]">
                Requerida para proteger la información de tu tienda y administrar el catálogo de forma segura.
              </p>
            </div>
          </div>
          {(authToken || authEmail) && (
            <button
              type="button"
              onClick={handleLogout}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-[#DCE2DE] dark:border-[#2A342E] text-xs font-medium hover:bg-[#F5F6F7] dark:hover:bg-[#1E2621]"
            >
              <LogOut className="w-3.5 h-3.5" />
              Cerrar sesión
            </button>
          )}
        </div>

        {authToken || authEmail ? (
          <div className="rounded-xl bg-[#F0FDF1] dark:bg-[#16291A] px-4 py-3 text-sm text-[#122915] dark:text-[#95F09B]">
            Sesión administrativa activa para <strong>{authEmail}</strong>. Tu contraseña está protegida y nunca se guarda en el navegador.
          </div>
        ) : (
          <form onSubmit={handleAuthSubmit} className="grid grid-cols-1 md:grid-cols-12 gap-3 items-end pt-1">
            <div className="md:col-span-4">
              <label htmlFor="auth-user" className={labelClassName}>
                Usuario administrador
              </label>
              <input
                id="auth-user"
                type="text"
                value={loginUser}
                onChange={(e) => setLoginUser(e.target.value)}
                placeholder="Ingresa tu usuario"
                className={inputClassName}
              />
            </div>
            <div className="md:col-span-5">
              <label htmlFor="auth-pass" className={labelClassName}>
                Contraseña de administrador
              </label>
              <input
                id="auth-pass"
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="••••••••"
                className={inputClassName}
              />
            </div>
            <div className="md:col-span-3">
              <button
                type="submit"
                disabled={authLoading}
                className="w-full inline-flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-xl bg-[#95F09B] hover:bg-[#7AE682] text-[#122915] text-sm font-semibold whitespace-nowrap"
              >
                <KeyRound className="w-4 h-4" />
                Iniciar sesión
              </button>
            </div>
            {authError && (
              <p className="md:col-span-12 text-xs text-red-600 dark:text-red-400">
                {authError}
              </p>
            )}
          </form>
        )}
      </section>
    </div>
  );
}
