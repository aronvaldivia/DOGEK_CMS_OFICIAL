import React, { useState, useEffect } from 'react';
import { ImageOff, X, AlertTriangle, CheckCircle2, Info } from 'lucide-react';
import { isSafeAssetUrl } from '../../utils/cmsLogic';

interface SafeImageProps {
  src?: string;
  alt: string;
  className?: string;
  fallbackLabel?: string;
}

export function SafeImage({ src, alt, className = '', fallbackLabel }: SafeImageProps) {
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    setFailed(false);
  }, [src]);

  const validSrc = src && isSafeAssetUrl(src) ? src : '';

  if (!validSrc || failed) {
    return (
      <div
        className={`flex flex-col items-center justify-center gap-2 bg-[#ECEEED] dark:bg-[#1E2421] text-[#6B7280] dark:text-[#9CA3AF] p-4 text-center ${className}`}
        role="img"
        aria-label={alt || fallbackLabel || 'Sin imagen'}
      >
        <ImageOff className="w-6 h-6 opacity-60" strokeWidth={1.5} />
        <span className="text-xs font-medium line-clamp-2 max-w-[160px]">
          {fallbackLabel || alt || 'Sin imagen'}
        </span>
      </div>
    );
  }

  return (
    <img
      src={validSrc}
      alt={alt}
      referrerPolicy="no-referrer"
      onError={() => setFailed(true)}
      className={className}
    />
  );
}

interface ConfirmDialogProps {
  open: boolean;
  title: string;
  description: string;
  confirmLabel?: string;
  cancelLabel?: string;
  tone?: 'danger' | 'primary';
  onConfirm: () => void;
  onCancel: () => void;
  children?: React.ReactNode;
}

export function ConfirmDialog({
  open,
  title,
  description,
  confirmLabel = 'Confirmar',
  cancelLabel = 'Cancelar',
  tone = 'danger',
  onConfirm,
  onCancel,
  children,
}: ConfirmDialogProps) {
  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/40 backdrop-blur-[2px]"
      role="dialog"
      aria-modal="true"
      aria-labelledby="confirm-dialog-title"
    >
      <div className="w-full max-w-md rounded-2xl bg-white dark:bg-[#151A17] border border-[#E8ECEA] dark:border-[#242C27] p-6 shadow-xl">
        <div className="flex items-start justify-between gap-4">
          <div className="flex items-center gap-3">
            {tone === 'danger' ? (
              <div className="w-10 h-10 rounded-xl bg-red-50 dark:bg-red-950/50 text-red-600 dark:text-red-400 flex items-center justify-center shrink-0">
                <AlertTriangle className="w-5 h-5" />
              </div>
            ) : (
              <div className="w-10 h-10 rounded-xl bg-[#DCFCE0] dark:bg-[#1C3820] text-[#1D6B25] dark:text-[#95F09B] flex items-center justify-center shrink-0">
                <Info className="w-5 h-5" />
              </div>
            )}
            <h3
              id="confirm-dialog-title"
              className="font-display text-lg font-semibold text-[#111827] dark:text-[#F1F5F2]"
            >
              {title}
            </h3>
          </div>
          <button
            type="button"
            onClick={onCancel}
            aria-label="Cerrar diálogo"
            className="p-1.5 rounded-lg text-[#6B7280] hover:bg-[#F2F3F4] dark:hover:bg-[#1F2723]"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <p className="mt-3 text-sm leading-relaxed text-[#4B5563] dark:text-[#A3AFA6]">
          {description}
        </p>

        {children && <div className="mt-4">{children}</div>}

        <div className="mt-6 flex items-center justify-end gap-2.5">
          <button
            type="button"
            onClick={onCancel}
            className="px-4 py-2 rounded-xl text-sm font-medium border border-[#E0E4E2] dark:border-[#2B352F] text-[#374151] dark:text-[#D1D8D3] hover:bg-[#F5F6F7] dark:hover:bg-[#1F2723] transition-colors whitespace-nowrap"
          >
            {cancelLabel}
          </button>
          <button
            type="button"
            onClick={onConfirm}
            className={`px-4 py-2 rounded-xl text-sm font-medium transition-colors whitespace-nowrap ${
              tone === 'danger'
                ? 'bg-red-600 hover:bg-red-700 text-white'
                : 'bg-[#95F09B] hover:bg-[#7AE682] text-[#122915]'
            }`}
          >
            {confirmLabel}
          </button>
        </div>
      </div>
    </div>
  );
}

export interface ToastMessage {
  id: string;
  text: string;
  tone: 'success' | 'error' | 'info';
}

export function ToastStack({
  toasts,
  onDismiss,
}: {
  toasts: ToastMessage[];
  onDismiss: (id: string) => void;
}) {
  if (toasts.length === 0) return null;

  return (
    <div
      className="fixed bottom-5 right-5 z-50 flex flex-col gap-2 max-w-sm w-full pointer-events-none px-4 sm:px-0"
      aria-live="polite"
    >
      {toasts.map((toast) => (
        <div
          key={toast.id}
          className="pointer-events-auto flex items-center gap-3 rounded-xl bg-white dark:bg-[#1A211D] border border-[#E2E8E4] dark:border-[#2A342E] px-4 py-3 shadow-lg"
        >
          {toast.tone === 'success' && (
            <CheckCircle2 className="w-4 h-4 text-[#2CB33B] shrink-0" />
          )}
          {toast.tone === 'error' && (
            <AlertTriangle className="w-4 h-4 text-red-500 shrink-0" />
          )}
          {toast.tone === 'info' && (
            <Info className="w-4 h-4 text-sky-600 shrink-0" />
          )}
          <span className="text-sm text-[#111827] dark:text-[#F1F5F2] flex-1">
            {toast.text}
          </span>
          <button
            type="button"
            onClick={() => onDismiss(toast.id)}
            aria-label="Cerrar notificación"
            className="p-1 rounded-md text-[#6B7280] hover:bg-[#F2F3F4] dark:hover:bg-[#252E29]"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      ))}
    </div>
  );
}

interface EmptyStateProps {
  icon: React.ReactNode;
  title: string;
  description: string;
  actionLabel?: string;
  onAction?: () => void;
}

export function EmptyState({ icon, title, description, actionLabel, onAction }: EmptyStateProps) {
  return (
    <div className="flex flex-col items-center justify-center rounded-2xl bg-white dark:bg-[#151A17] border border-[#E8ECEA] dark:border-[#242C27] px-6 py-14 text-center">
      <div className="w-12 h-12 rounded-2xl bg-[#F2F3F4] dark:bg-[#1E2521] text-[#6B7280] dark:text-[#9CA3AF] flex items-center justify-center mb-4">
        {icon}
      </div>
      <h3 className="font-display text-base font-semibold text-[#111827] dark:text-[#F1F5F2]">
        {title}
      </h3>
      <p className="mt-1.5 text-sm text-[#6B7280] dark:text-[#9CA3AF] max-w-md">
        {description}
      </p>
      {actionLabel && onAction && (
        <button
          type="button"
          onClick={onAction}
          className="mt-5 px-4 py-2 rounded-xl text-sm font-medium bg-[#95F09B] hover:bg-[#7AE682] text-[#122915] transition-colors whitespace-nowrap"
        >
          {actionLabel}
        </button>
      )}
    </div>
  );
}

export const inputClassName =
  'w-full rounded-xl bg-[#F2F3F4] dark:bg-[#1D2420] border border-transparent focus:border-[#4CD45A] focus:bg-white dark:focus:bg-[#161C18] px-3.5 py-2.5 text-sm text-[#111827] dark:text-[#F1F5F2] placeholder:text-[#8A929A] transition-colors pr-8';

export const labelClassName =
  'block text-xs font-medium text-[#374151] dark:text-[#C5CFC8] mb-1.5';

export const cardClassName =
  'rounded-2xl bg-white dark:bg-[#151A17] border border-[#EAEFED] dark:border-[#232B26]';
