import React from 'react';
import {
  LayoutGrid,
  ShoppingBag,
  FolderTree,
  Images,
  MessageSquare,
  ClipboardList,
  Users,
  Store,
  Settings,
  ShieldCheck,
  Sun,
  Moon,
  LogOut,
  X,
} from 'lucide-react';
import type { EnabledModules, NavSectionId } from '../../types/cms';

interface SidebarProps {
  activeSection: NavSectionId;
  onSelectSection: (section: NavSectionId) => void;
  enabledModules: EnabledModules;
  darkMode: boolean;
  onToggleDarkMode: () => void;
  onLogout?: () => void;
  pendingOrdersCount: number;
  openInquiriesCount: number;
  mobileOpen: boolean;
  onCloseMobile: () => void;
}

interface NavItemDef {
  id: NavSectionId;
  label: string;
  icon: React.ComponentType<{ className?: string; strokeWidth?: number }>;
  moduleKey?: keyof EnabledModules;
  count?: number;
}

export function Sidebar({
  activeSection,
  onSelectSection,
  enabledModules,
  darkMode,
  onToggleDarkMode,
  onLogout,
  pendingOrdersCount,
  openInquiriesCount,
  mobileOpen,
  onCloseMobile,
}: SidebarProps) {
  const groups: Array<{ title: string; items: NavItemDef[] }> = [
    {
      title: 'Principal',
      items: [
        { id: 'dashboard', label: 'Dashboard', icon: LayoutGrid },
        { id: 'products', label: 'Productos', icon: ShoppingBag, moduleKey: 'products' },
        { id: 'categories', label: 'Categorías', icon: FolderTree, moduleKey: 'categories' },
        { id: 'gallery', label: 'Galería', icon: Images, moduleKey: 'gallery' },
      ],
    },
    {
      title: 'Comercial',
      items: [
        {
          id: 'inquiries',
          label: 'Consultas',
          icon: MessageSquare,
          moduleKey: 'inquiries',
          count: openInquiriesCount,
        },
        {
          id: 'orders',
          label: 'Pedidos',
          icon: ClipboardList,
          moduleKey: 'orders',
          count: pendingOrdersCount,
        },
        { id: 'customers', label: 'Clientes', icon: Users, moduleKey: 'customers' },
      ],
    },
    {
      title: 'Configuración',
      items: [
        { id: 'store_info', label: 'Tienda', icon: Store },
        { id: 'settings', label: 'General', icon: Settings },
        { id: 'users', label: 'Usuarios y accesos', icon: ShieldCheck },
      ],
    },
  ];

  const handleNav = (id: NavSectionId) => {
    onSelectSection(id);
    onCloseMobile();
  };

  const sidebarContent = (
    <div className="flex flex-col h-full bg-white dark:bg-[#121614] border-r border-[#E8ECEA] dark:border-[#222A25]">
      {/* Brand mark matching SalesSync geometric aesthetic */}
      <div className="flex items-center justify-between px-5 h-[68px] shrink-0">
        <button
          type="button"
          onClick={() => handleNav('dashboard')}
          className="flex items-center gap-2.5 text-left whitespace-nowrap shrink-0"
        >
          <svg
            width="28"
            height="28"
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
          <span className="font-display text-[17px] font-bold tracking-tight text-[#111827] dark:text-[#F1F5F2]">
            DOGEK CMS
          </span>
        </button>

        <button
          type="button"
          onClick={onCloseMobile}
          aria-label="Cerrar menú"
          className="lg:hidden p-1.5 rounded-lg text-[#6B7280] hover:bg-[#F2F3F4] dark:hover:bg-[#1F2723]"
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      {/* Navigation groups */}
      <nav className="flex-1 overflow-y-auto px-3 py-3 space-y-5" aria-label="Menú principal">
        {groups.map((group) => {
          const visibleItems = group.items.filter(
            (item) => !item.moduleKey || enabledModules[item.moduleKey]
          );
          if (visibleItems.length === 0) return null;

          return (
            <div key={group.title}>
              <div className="px-3 mb-2 text-[11px] font-medium text-[#8A929A] dark:text-[#7F8C84]">
                {group.title}
              </div>
              <ul className="space-y-1">
                {visibleItems.map((item) => {
                  const Icon = item.icon;
                  const active = activeSection === item.id;
                  return (
                    <li key={item.id}>
                      <button
                        type="button"
                        onClick={() => handleNav(item.id)}
                        aria-current={active ? 'page' : undefined}
                        className={`w-full flex items-center justify-between gap-2.5 px-3 py-2.5 rounded-xl text-[13.5px] transition-colors whitespace-nowrap ${
                          active
                            ? 'bg-[#95F09B] text-[#122915] font-semibold'
                            : 'text-[#4B5563] dark:text-[#B6C0B9] hover:bg-[#F3F5F4] dark:hover:bg-[#1C231F] hover:text-[#111827] dark:hover:text-[#F1F5F2] font-medium'
                        }`}
                      >
                        <span className="flex items-center gap-2.5 min-w-0">
                          <Icon
                            className={`w-[18px] h-[18px] shrink-0 ${
                              active ? 'text-[#122915]' : 'text-[#6B7280] dark:text-[#8A968E]'
                            }`}
                            strokeWidth={active ? 2.2 : 1.75}
                          />
                          <span className="truncate">{item.label}</span>
                        </span>
                        {typeof item.count === 'number' && item.count > 0 && (
                          <span
                            className={`text-[11px] font-mono tabular-nums px-1.5 py-0.5 rounded-md ${
                              active
                                ? 'bg-[#122915]/12 text-[#122915]'
                                : 'text-[#6B7280] dark:text-[#9CA3AF]'
                            }`}
                          >
                            {item.count}
                          </span>
                        )}
                      </button>
                    </li>
                  );
                })}
              </ul>
            </div>
          );
        })}
      </nav>

      {/* Sidebar footer: Dark Mode + Logout */}
      <div className="px-4 py-4 border-t border-[#ECEFEF] dark:border-[#222A25] shrink-0 space-y-1.5">
        <button
          type="button"
          onClick={onToggleDarkMode}
          aria-pressed={darkMode}
          className="w-full flex items-center justify-between px-2.5 py-2 rounded-xl text-[13px] font-medium text-[#4B5563] dark:text-[#B6C0B9] hover:bg-[#F3F5F4] dark:hover:bg-[#1C231F] transition-colors"
        >
          <span className="flex items-center gap-2.5">
            {darkMode ? (
              <Moon className="w-[17px] h-[17px]" />
            ) : (
              <Sun className="w-[17px] h-[17px]" />
            )}
            <span>{darkMode ? 'Modo oscuro' : 'Modo claro'}</span>
          </span>
          <span
            className={`relative inline-flex h-5 w-9 items-center rounded-full transition-colors ${
              darkMode ? 'bg-[#4CD45A]' : 'bg-[#D6DCD8]'
            }`}
            aria-hidden="true"
          >
            <span
              className={`inline-block h-3.5 w-3.5 transform rounded-full bg-white shadow-xs transition-transform ${
                darkMode ? 'translate-x-4.5' : 'translate-x-1'
              }`}
            />
          </span>
        </button>

        {onLogout && (
          <button
            type="button"
            onClick={onLogout}
            className="w-full flex items-center gap-2.5 px-2.5 py-2 rounded-xl text-[13px] font-medium text-[#6B7280] dark:text-[#9CA3AF] hover:bg-red-50 hover:text-red-600 dark:hover:bg-red-950/30 dark:hover:text-red-400 transition-colors"
          >
            <LogOut className="w-[17px] h-[17px]" />
            <span>Cerrar sesión</span>
          </button>
        )}
      </div>
    </div>
  );

  return (
    <>
      {/* Desktop fixed sidebar */}
      <aside className="hidden lg:block w-[240px] shrink-0 h-screen sticky top-0 z-20">
        {sidebarContent}
      </aside>

      {/* Mobile slide-over drawer */}
      {mobileOpen && (
        <div className="lg:hidden fixed inset-0 z-40 flex">
          <div
            className="fixed inset-0 bg-black/40 backdrop-blur-[1px]"
            onClick={onCloseMobile}
            aria-hidden="true"
          />
          <aside className="relative w-[264px] max-w-[82vw] h-full z-50 shadow-2xl">
            {sidebarContent}
          </aside>
        </div>
      )}
    </>
  );
}
