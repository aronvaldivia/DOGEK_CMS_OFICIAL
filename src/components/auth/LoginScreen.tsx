import React, { useState } from 'react';
import { Lock, LogIn } from 'lucide-react';
import { inputClassName, labelClassName } from '../ui/Primitives';

interface LoginScreenProps {
  storeName: string;
  onAuthenticated: (token: string | null, username: string) => void;
}

export function LoginScreen({
  storeName,
  onAuthenticated,
}: LoginScreenProps) {
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');

    const cleanUser = username.trim();
    if (!cleanUser || !password) {
      setError('Ingresa tu usuario y contraseña.');
      return;
    }

    setLoading(true);
    try {
      const res = await fetch('/api/auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'same-origin',
        body: JSON.stringify({ username: cleanUser, password }),
      });
      const data = await res.json().catch(() => ({ ok: false, error: 'Error del servidor.' }));
      if (!res.ok || !data?.ok) {
        setError(data?.error || 'Credenciales inválidas.');
        return;
      }
      setPassword('');
      onAuthenticated(data.token ?? null, data.username || cleanUser);
    } catch {
      setError('No se pudo conectar con el servidor de autenticación.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen flex items-center justify-center bg-[#F5F6F7] dark:bg-[#0E1110] px-4 py-10">
      <div className="w-full max-w-[410px] rounded-3xl bg-white dark:bg-[#151A17] border border-[#E6ECE8] dark:border-[#242C27] p-7 sm:p-8 shadow-sm">
        {/* Brand mark */}
        <div className="flex items-center gap-3 mb-7">
          <svg
            width="36"
            height="36"
            viewBox="0 0 28 28"
            fill="none"
            aria-hidden="true"
            className="shrink-0"
          >
            <rect width="28" height="28" rx="8" fill="#122915" />
            <path
              d="M8.5 9.5L14 6.5L19.5 9.5V14.5L14 17.5L8.5 14.5V9.5Z"
              stroke="#95F09B"
              strokeWidth="1.9"
              strokeLinejoin="round"
            />
            <path
              d="M8.5 18.2L14 21.3L19.5 18.2"
              stroke="#95F09B"
              strokeWidth="1.9"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          </svg>
          <div className="min-w-0">
            <div className="font-display text-lg font-bold tracking-tight text-[#111827] dark:text-[#F1F5F2] leading-tight">
              DOGEK CMS
            </div>
            <div className="text-xs text-[#6B7280] dark:text-[#9CA3AF] truncate">
              {storeName}
            </div>
          </div>
        </div>

        <div className="mb-6">
          <h1 className="font-display text-2xl font-bold text-[#111827] dark:text-[#F1F5F2] tracking-tight">
            Iniciar sesión
          </h1>
          <p className="text-sm text-[#6B7280] dark:text-[#9CA3AF] mt-1">
            Ingresa tus credenciales para administrar tu tienda.
          </p>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label htmlFor="login-username" className={labelClassName}>
              Usuario
            </label>
            <input
              id="login-username"
              type="text"
              autoComplete="username"
              value={username}
              onChange={(e) => setUsername(e.target.value)}
              placeholder="Ingresa tu usuario"
              className={inputClassName}
              required
            />
          </div>

          <div>
            <label htmlFor="login-password" className={labelClassName}>
              Contraseña
            </label>
            <input
              id="login-password"
              type="password"
              autoComplete="current-password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="••••••••"
              className={inputClassName}
              required
            />
          </div>

          {error && (
            <div
              role="alert"
              className="rounded-xl bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-900 px-3.5 py-2.5 text-xs text-red-700 dark:text-red-300"
            >
              {error}
            </div>
          )}

          <button
            type="submit"
            disabled={loading}
            className="w-full inline-flex items-center justify-center gap-2 rounded-xl bg-[#95F09B] hover:bg-[#7AE682] text-[#122915] font-semibold text-sm py-3 px-4 transition-colors disabled:opacity-60"
          >
            <LogIn className="w-4 h-4" />
            {loading ? 'Verificando...' : 'Entrar al panel'}
          </button>
        </form>

        <div className="mt-6 pt-4 border-t border-[#ECEFEF] dark:border-[#242C27] flex items-center gap-2 text-[11px] text-[#6B7280] dark:text-[#9CA3AF]">
          <Lock className="w-3.5 h-3.5 shrink-0" />
          <span>Validación protegida en servidor. Ninguna clave se expone en el navegador.</span>
        </div>
      </div>
    </div>
  );
}
