import React from 'react';
import { Menu, Search } from 'lucide-react';
import type { AdminUser } from '../../types/cms';
import { SafeImage } from '../ui/Primitives';

interface TopbarProps {
  title: string;
  searchQuery: string;
  onSearchChange: (q: string) => void;
  showSearch?: boolean;
  searchPlaceholder?: string;
  currentUser: AdminUser;
  onOpenMobileMenu: () => void;
  onOpenUsers: () => void;
}

export function Topbar({
  title,
  searchQuery,
  onSearchChange,
  showSearch = true,
  searchPlaceholder = 'Buscar en esta sección...',
  currentUser,
  onOpenMobileMenu,
  onOpenUsers,
}: TopbarProps) {
  return (
    <header className="sticky top-0 z-10 h-[68px] bg-white/95 dark:bg-[#121614]/95 backdrop-blur-sm border-b border-[#E8ECEA] dark:border-[#222A25] px-4 lg:px-6 flex items-center justify-between gap-4">
      <div className="flex items-center gap-3 min-w-0">
        <button
          type="button"
          onClick={onOpenMobileMenu}
          aria-label="Abrir menú de navegación"
          className="lg:hidden p-2 rounded-xl text-[#374151] dark:text-[#D1D8D3] hover:bg-[#F2F3F4] dark:hover:bg-[#1C231F] shrink-0"
        >
          <Menu className="w-5 h-5" />
        </button>

        <h1 className="font-display text-lg lg:text-xl font-semibold text-[#111827] dark:text-[#F1F5F2] truncate whitespace-nowrap">
          {title}
        </h1>
      </div>

      {/* Contextual search shown only on tabs that support live filtering */}
      {showSearch && (
        <div className="hidden md:flex items-center flex-1 max-w-md mx-2">
          <label htmlFor="global-cms-search" className="sr-only">
            {searchPlaceholder}
          </label>
          <div className="relative w-full">
            <Search className="w-4 h-4 text-[#8A929A] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              id="global-cms-search"
              type="search"
              value={searchQuery}
              onChange={(e) => onSearchChange(e.target.value)}
              placeholder={searchPlaceholder}
              className="w-full rounded-xl bg-[#F4F5F6] dark:bg-[#1B221E] border border-[#E6EAE8] dark:border-[#2A332D] pl-10 pr-4 py-2 text-sm text-[#111827] dark:text-[#F1F5F2] placeholder:text-[#8A929A] focus:bg-white dark:focus:bg-[#151A17] focus:border-[#4CD45A] transition-colors"
            />
          </div>
        </div>
      )}

      {/* Right controls: Admin profile */}
      <div className="flex items-center gap-3 shrink-0">
        <button
          type="button"
          onClick={onOpenUsers}
          className="flex items-center gap-2.5 rounded-xl px-2 py-1.5 hover:bg-[#F4F5F6] dark:hover:bg-[#1C231F] transition-colors text-left"
          aria-label="Abrir perfil y accesos"
        >
          <SafeImage
            src={currentUser.avatarUrl}
            alt={currentUser.name}
            fallbackLabel={currentUser.name.slice(0, 2).toUpperCase()}
            className="w-9 h-9 rounded-full object-cover border border-[#E5E7EB] dark:border-[#2A332D] shrink-0"
          />
          <div className="hidden xl:block leading-tight">
            <div className="text-[13px] font-semibold text-[#111827] dark:text-[#F1F5F2] whitespace-nowrap">
              {currentUser.name}
            </div>
            <div className="text-[11px] text-[#6B7280] dark:text-[#9CA3AF] whitespace-nowrap">
              {currentUser.role}
            </div>
          </div>
        </button>
      </div>
    </header>
  );
}
