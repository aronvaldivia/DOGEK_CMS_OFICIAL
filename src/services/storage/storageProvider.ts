import type { StoreDatabaseSnapshot } from '../../types/cms';
import { findOversizedInlineImages } from '../../utils/cmsLogic';
import { DEFAULT_ENABLED_MODULES, createSeedStoreSnapshot } from './seedData';

const DB_STORAGE_KEY = 'dogek_cms_store_db_v3';

/**
 * Provider-agnostic storage interface for a single independent business instance.
 * LocalStorage backs offline/initial preview; Google Sheets syncs via server-side /api/sheets/*.
 */
export interface StoreStorageAdapter {
  loadSnapshot(): StoreDatabaseSnapshot;
  saveSnapshot(snapshot: StoreDatabaseSnapshot): void;
  resetSnapshot(): StoreDatabaseSnapshot;
}

class LocalStoreAdapter implements StoreStorageAdapter {
  loadSnapshot(): StoreDatabaseSnapshot {
    try {
      const raw = window.localStorage.getItem(DB_STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as StoreDatabaseSnapshot;
        if (parsed && Array.isArray(parsed.products) && Array.isArray(parsed.categories)) {
          return {
            ...parsed,
            enabledModules: parsed.enabledModules ?? { ...DEFAULT_ENABLED_MODULES },
          };
        }
      }
    } catch {
      // Fallback to seed snapshot if localStorage is unavailable or corrupted
    }
    const fresh = createSeedStoreSnapshot();
    this.saveSnapshot(fresh);
    return fresh;
  }

  saveSnapshot(snapshot: StoreDatabaseSnapshot): void {
    try {
      window.localStorage.setItem(DB_STORAGE_KEY, JSON.stringify(snapshot));
    } catch (error) {
      console.error('No se pudo guardar localmente:', error);
    }
  }

  resetSnapshot(): StoreDatabaseSnapshot {
    const fresh = createSeedStoreSnapshot();
    this.saveSnapshot(fresh);
    return fresh;
  }
}

export const storageAdapter: StoreStorageAdapter = new LocalStoreAdapter();

/**
 * Calls our server-side Google Sheets proxy when configured in environment variables.
 * Never exposes Google Apps Script URL or shared secret in frontend code.
 */
export async function fetchRemoteSnapshotResult(
  authToken?: string | null
): Promise<{ ok: boolean; snapshot: StoreDatabaseSnapshot | null; error?: string }> {
  try {
    const headers: Record<string, string> = { 'Content-Type': 'application/json' };
    if (authToken) headers.Authorization = `Bearer ${authToken}`;
    const res = await fetch('/api/sheets/snapshot', {
      method: 'POST',
      credentials: 'same-origin',
      headers,
    });
    const data = await res.json().catch(() => null);
    if (!res.ok || !data?.ok || !data.snapshot) {
      return {
        ok: false,
        snapshot: null,
        error: data?.error || 'No se pudo obtener información del almacenamiento en la nube.',
      };
    }
    return {
      ok: true,
      snapshot: data.snapshot as StoreDatabaseSnapshot,
    };
  } catch {
    return {
      ok: false,
      snapshot: null,
      error: 'Error de conexión al consultar el almacenamiento en la nube.',
    };
  }
}

export async function fetchRemoteSnapshot(
  authToken?: string | null
): Promise<StoreDatabaseSnapshot | null> {
  const result = await fetchRemoteSnapshotResult(authToken);
  return result.ok ? result.snapshot : null;
}

export async function pushRemoteSnapshot(
  snapshot: StoreDatabaseSnapshot,
  authToken?: string | null
): Promise<{ ok: boolean; error?: string }> {
  const oversized = findOversizedInlineImages([
    ...(snapshot.productImages || []),
    ...(snapshot.settings?.adminProfileAvatarUrl
      ? [{ id: 'admin_avatar', alt: 'Foto de perfil', url: snapshot.settings.adminProfileAvatarUrl }]
      : []),
  ]);
  if (oversized.length > 0) {
    return {
      ok: false,
      error:
        'Hay imagen(es) subidas desde el equipo que superan el límite de almacenamiento en la nube. Usa una URL de imagen o activa el almacenamiento de imágenes para sincronizarlas.',
    };
  }

  try {
    const headers: Record<string, string> = { 'Content-Type': 'application/json' };
    if (authToken) headers.Authorization = `Bearer ${authToken}`;
    const res = await fetch('/api/sheets/sync', {
      method: 'POST',
      credentials: 'same-origin',
      headers,
      body: JSON.stringify({ action: 'save_snapshot', snapshot }),
    });
    const data = await res.json().catch(() => ({ ok: false, error: 'Respuesta inválida del servidor.' }));
    if (!res.ok || !data?.ok) {
      return {
        ok: false,
        error: data?.error || 'No se pudo sincronizar con el almacenamiento en la nube.',
      };
    }
    return { ok: true };
  } catch {
    return {
      ok: false,
      error: 'Error de conexión al guardar en el almacenamiento en la nube.',
    };
  }
}
